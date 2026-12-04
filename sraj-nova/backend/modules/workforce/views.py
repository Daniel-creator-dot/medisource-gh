from django.db.models import Prefetch
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from common.api import ok
from common.read_cache import cached_read
from modules.identity.models import AgencyRole
from modules.operations.services import scoped_employees
from modules.workforce.models import Deployment, Employee, EmploymentContract


def _current(employee: Employee, relation: str):
    manager = getattr(employee, relation)
    prefetched = getattr(employee, "_prefetched_objects_cache", None)
    if prefetched is not None and relation in prefetched:
        return next((item for item in manager.all() if item.is_current), None)
    if relation == "contracts":
        return manager.filter(is_current=True).select_related("legal_employer_client").first()
    return manager.filter(is_current=True).select_related("client", "site", "department", "position").first()


def _employee_payload(employee: Employee, *, include_employer: bool) -> dict:
    contract = _current(employee, "contracts")
    deployment = _current(employee, "deployments")
    payload = {
        "id": str(employee.id),
        "agency_employee_number": employee.agency_employee_number,
        "first_name": employee.first_name,
        "last_name": employee.last_name,
        "status": employee.status,
        "is_demo": employee.is_demo,
        "deployment": None
        if deployment is None
        else {
            "client_name": deployment.client.legal_name,
            "site_name": deployment.site.name,
            "department": deployment.department.name,
            "position": deployment.position.title,
        },
    }
    if include_employer and contract is not None:
        payload["legal_employer"] = {
            "kind": contract.legal_employer_kind,
            "client_name": None if contract.legal_employer_client is None else contract.legal_employer_client.legal_name,
        }
    return payload


class EmployeeListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.role == AgencyRole.CLIENT_USER:
            include_employer = False
        elif request.user.role == AgencyRole.EMPLOYEE:
            include_employer = True
        else:
            include_employer = True
        def build():
            employees = scoped_employees(request.user).exclude(status__in=["terminated", "resigned"]).prefetch_related(
                Prefetch(
                    "contracts",
                    queryset=EmploymentContract.objects.filter(is_current=True).select_related("legal_employer_client"),
                ),
                Prefetch(
                    "deployments",
                    queryset=Deployment.objects.filter(is_current=True).select_related("client", "site", "department", "position"),
                ),
            )
            return [_employee_payload(employee, include_employer=include_employer) for employee in employees]

        return ok(cached_read(request, "employees", build))


class MyEmploymentView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.employee_id is None:
            raise PermissionDenied()
        employee = Employee.objects.filter(pk=request.user.employee_id).first()
        if employee is None:
            raise NotFound()
        return ok(_employee_payload(employee, include_employer=True))
