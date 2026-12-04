from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from common.api import error_response, ok
from common.read_cache import cached_read
from modules.finance.payroll import PayrollError, payroll_view, roll_payroll
from modules.identity.models import AGENCY_ROLES, AgencyRole
from modules.operations.services import scoped_clients


def _reader(user):
    if user.role == AgencyRole.EMPLOYEE:
        raise PermissionDenied()
    return scoped_clients(user)


class PayrollView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        clients = _reader(request.user)
        week = request.query_params.get("week")
        try:
            payload = cached_read(request, "payroll", lambda: payroll_view(request.user, week, clients))
        except PayrollError as exc:
            return error_response(exc.code, exc.message, 400)
        return ok(payload)


class PayrollRollView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        if request.user.role not in AGENCY_ROLES:
            raise PermissionDenied()
        try:
            payload = roll_payroll(request.data.get("week_start"), scoped_clients(request.user))
        except PayrollError as exc:
            status = 409 if exc.code == "already_rolled" else 400
            return error_response(exc.code, exc.message, status)
        return ok(payload, status=201)
