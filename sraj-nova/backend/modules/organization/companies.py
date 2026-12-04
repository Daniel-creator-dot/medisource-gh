from datetime import timedelta
from decimal import Decimal, ROUND_HALF_UP

from django.db import transaction
from django.utils import timezone
from django.utils.text import slugify

from modules.organization.models import Client, ClientSite, ClientStatus, Department, JobPosition, ServiceContract

PLANT_SETUP = (
    ("Production", "Mill operator", "milling"),
    ("Packing", "Packing operator", "packing"),
    ("Quality", "Laboratory assistant", "quality"),
    ("Mechanical", "Fitter", "mechanical"),
    ("Electrical", "Electrician", "electrical"),
    ("Health and safety", "Safety officer", "safety"),
)


class CompanyError(Exception):
    def __init__(self, code: str, message: str):
        self.code = code
        self.message = message


def clean_text(value, label: str, limit: int = 200) -> str:
    text = " ".join(str(value or "").split())
    if not text:
        raise CompanyError("invalid_name", f"Enter the {label}.")
    if len(text) > limit:
        raise CompanyError("invalid_name", f"The {label} is too long.")
    return text


def fee_rate(value):
    if value is None or str(value).strip() == "":
        return None
    try:
        percent = Decimal(str(value).strip())
    except Exception as exc:
        raise CompanyError("invalid_fee", "Enter the management fee as a percent, such as 12.") from exc
    if percent < 0 or percent > 100:
        raise CompanyError("invalid_fee", "The management fee has to be between 0 and 100 percent.")
    return (percent / Decimal("100")).quantize(Decimal("0.0001"), rounding=ROUND_HALF_UP)


def unique_slug(name: str) -> str:
    base = (slugify(name) or "company")[:70]
    slug = base
    number = 2
    while Client.objects.filter(slug=slug).exists():
        suffix = f"-{number}"
        slug = f"{base[: 80 - len(suffix)]}{suffix}"
        number += 1
    return slug


def open_departments(site: ClientSite) -> None:
    for name, _title, _skill in PLANT_SETUP:
        Department.objects.get_or_create(site=site, name=name)


def open_positions(client: Client) -> None:
    for _name, title, skill in PLANT_SETUP:
        JobPosition.objects.get_or_create(client=client, title=title, defaults={"required_skill": skill})


@transaction.atomic
def add_client(*, legal_name, sector, site_name, city, region, fee_percent) -> Client:
    name = clean_text(legal_name, "company name")
    client = Client.objects.create(
        legal_name=name,
        slug=unique_slug(name),
        sector=clean_text(sector, "sector", 80),
        status=ClientStatus.ACTIVE,
        is_demo=False,
        demo_label="",
    )
    site = ClientSite.objects.create(
        client=client,
        name=clean_text(site_name, "plant name", 160),
        city=clean_text(city, "city", 80),
        region=clean_text(region, "region", 80),
        is_demo=False,
    )
    open_departments(site)
    open_positions(client)
    rate = fee_rate(fee_percent)
    if rate is not None:
        today = timezone.localdate()
        ServiceContract.objects.create(
            client=client,
            title="Workforce supply",
            billing_model="cost_plus",
            management_fee_rate=rate,
            starts_on=today,
            ends_on=today + timedelta(days=365),
            is_demo=False,
        )
    return client


def update_client(client: Client, *, legal_name, sector, status) -> Client:
    if status not in {ClientStatus.ACTIVE, ClientStatus.INACTIVE}:
        raise CompanyError("invalid_status", "Choose active or inactive.")
    client.legal_name = clean_text(legal_name, "company name")
    client.sector = clean_text(sector, "sector", 80)
    client.status = status
    client.save(update_fields=["legal_name", "sector", "status", "updated_at"])
    return client


@transaction.atomic
def add_site(client: Client, *, name, city, region) -> ClientSite:
    site = ClientSite.objects.create(
        client=client,
        name=clean_text(name, "plant name", 160),
        city=clean_text(city, "city", 80),
        region=clean_text(region, "region", 80),
        is_demo=False,
    )
    open_departments(site)
    open_positions(client)
    return site
