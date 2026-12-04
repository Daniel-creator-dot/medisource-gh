from decimal import Decimal

from django.db.models import Count, Q
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from common.api import error_response, ok
from common.read_cache import cached_read
from modules.identity.models import AGENCY_ROLES, AgencyRole
from modules.operations.services import command_center, scoped_clients
from modules.organization.companies import CompanyError, add_client, add_site, update_client
from modules.organization.models import Agency, Client


class AgencyView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.role not in AGENCY_ROLES:
            raise PermissionDenied()

        def build():
            agency = Agency.objects.first()
            if agency is None:
                raise NotFound()
            return _agency_row(agency)

        return ok(cached_read(request, "agency", build))

    def post(self, request):
        if request.user.role not in AGENCY_ROLES:
            raise PermissionDenied()
        agency = Agency.objects.order_by("created_at").first()
        if agency is None:
            raise NotFound()
        try:
            from modules.organization.companies import clean_text

            agency.legal_name = clean_text(request.data.get("legal_name"), "legal name")
            agency.trading_name = clean_text(request.data.get("trading_name"), "trading name")
        except CompanyError as exc:
            return error_response(exc.code, exc.message, 400)
        agency.save(update_fields=["legal_name", "trading_name", "updated_at"])
        return ok(_agency_row(agency))


class ClientListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.role == AgencyRole.EMPLOYEE:
            raise PermissionDenied()
        return ok(cached_read(request, "clients", lambda: [_client_row(client) for client in _client_list(request.user)]))

    def post(self, request):
        if request.user.role not in AGENCY_ROLES:
            raise PermissionDenied()
        try:
            client = add_client(
                legal_name=request.data.get("legal_name"),
                sector=request.data.get("sector"),
                site_name=request.data.get("site_name"),
                city=request.data.get("city"),
                region=request.data.get("region"),
                fee_percent=request.data.get("fee_percent"),
            )
        except CompanyError as exc:
            return error_response(exc.code, exc.message, 400)
        return ok(_client_row(client), status=201)


class ClientDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, slug):
        def build():
            client = scoped_clients(request.user).filter(slug=slug).prefetch_related("contracts").first()
            if client is None:
                raise NotFound()
            return _client_detail(client)

        return ok(cached_read(request, "client", build))

    def post(self, request, slug):
        if request.user.role not in AGENCY_ROLES:
            raise PermissionDenied()
        client = Client.objects.filter(slug=slug).first()
        if client is None:
            raise NotFound()
        try:
            update_client(
                client,
                legal_name=request.data.get("legal_name"),
                sector=request.data.get("sector"),
                status=request.data.get("status") or client.status,
            )
        except CompanyError as exc:
            return error_response(exc.code, exc.message, 400)
        return ok(_client_detail(client))


class ClientSiteCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, slug):
        if request.user.role not in AGENCY_ROLES:
            raise PermissionDenied()
        client = Client.objects.filter(slug=slug).first()
        if client is None:
            raise NotFound()
        try:
            site = add_site(
                client,
                name=request.data.get("name"),
                city=request.data.get("city"),
                region=request.data.get("region"),
            )
        except CompanyError as exc:
            return error_response(exc.code, exc.message, 400)
        return ok({"id": str(site.id), "name": site.name, "city": site.city, "region": site.region}, status=201)


class CommandCenterView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.role == AgencyRole.EMPLOYEE:
            raise PermissionDenied()
        return ok(cached_read(request, "command", lambda: command_center(request.user)))


def _agency_row(agency: Agency) -> dict:
    return {
        "id": str(agency.id),
        "legal_name": agency.legal_name,
        "trading_name": agency.trading_name,
        "country": agency.country,
        "currency": agency.currency,
        "timezone": agency.timezone,
        "role": "Workforce outsourcing agency. Client factories are separate companies.",
    }


def _client_list(user):
    return (
        scoped_clients(user)
        .annotate(
            site_count_n=Count("sites", distinct=True),
            deployed_n=Count("deployments", filter=Q(deployments__is_current=True), distinct=True),
        )
        .prefetch_related("contracts")
    )


def _fee_percent(client: Client):
    prefetched = getattr(client, "_prefetched_objects_cache", None)
    if prefetched is not None and "contracts" in prefetched:
        contracts = list(client.contracts.all())
        contract = max(contracts, key=lambda item: item.ends_on) if contracts else None
    else:
        contract = client.contracts.order_by("-ends_on").first()
    if contract is None:
        return None
    return format((contract.management_fee_rate * Decimal("100")).quantize(Decimal("0.01")), "f")


def _client_row(client: Client) -> dict:
    site_count = client.site_count_n if hasattr(client, "site_count_n") else client.sites.count()
    deployed = client.deployed_n if hasattr(client, "deployed_n") else client.deployments.filter(is_current=True).count()
    return {
        "id": str(client.id),
        "legal_name": client.legal_name,
        "slug": client.slug,
        "sector": client.sector,
        "status": client.status,
        "is_demo": client.is_demo,
        "demo_label": client.demo_label,
        "site_count": site_count,
        "deployed_workers": deployed,
        "fee_percent": _fee_percent(client),
    }


def _client_detail(client: Client) -> dict:
    row = _client_row(client)
    row["sites"] = [
        {
            "id": str(site.id),
            "name": site.name,
            "city": site.city,
            "region": site.region,
            "departments": [department.name for department in site.departments.all()],
        }
        for site in client.sites.prefetch_related("departments")
    ]
    return row
