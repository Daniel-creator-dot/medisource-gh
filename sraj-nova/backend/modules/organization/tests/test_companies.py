from datetime import timedelta

import pytest
from django.core.management import call_command
from django.utils import timezone
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from modules.identity.models import User
from modules.organization.models import Agency, Client, Department


def auth(api, email):
    user = User.objects.get(email=email)
    access = str(RefreshToken.for_user(user).access_token)
    api.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
    return api


@pytest.fixture
def api():
    return APIClient()


@pytest.mark.django_db
def test_agency_name_can_be_edited_and_is_kept(api):
    call_command("seed_demo")
    auth(api, "client.ashanti@sample.sraj.test")
    assert api.post("/api/v1/agency/", {"legal_name": "Other Ltd", "trading_name": "Other"}, format="json").status_code == 403
    auth(api, "nova.owner@sample.sraj.test")
    saved = api.post("/api/v1/agency/", {"legal_name": "SRAJ NOVA Holdings Ltd", "trading_name": "SRAJ NOVA"}, format="json")
    assert saved.status_code == 200
    assert saved.json()["data"]["legal_name"] == "SRAJ NOVA Holdings Ltd"
    assert saved.json()["data"]["currency"] == "GHS"
    agency = Agency.objects.order_by("created_at").first()
    agency.seeded_on = timezone.localdate() - timedelta(days=1)
    agency.save(update_fields=["seeded_on", "updated_at"])
    call_command("seed_demo")
    assert Agency.objects.count() == 1
    assert Agency.objects.get().legal_name == "SRAJ NOVA Holdings Ltd"


@pytest.mark.django_db
def test_agency_can_add_and_correct_a_customer_company(api):
    call_command("seed_demo")
    auth(api, "client.ashanti@sample.sraj.test")
    payload = {
        "legal_name": "Sample Cape Coast Cement Works",
        "sector": "Cement",
        "site_name": "Cape Coast Grinding Plant",
        "city": "Cape Coast",
        "region": "Central",
        "fee_percent": "10",
    }
    assert api.post("/api/v1/clients/", payload, format="json").status_code == 403
    auth(api, "nova.ops@sample.sraj.test")
    assert api.post("/api/v1/clients/", {**payload, "legal_name": ""}, format="json").status_code == 400
    assert api.post("/api/v1/clients/", {**payload, "fee_percent": "150"}, format="json").status_code == 400
    created = api.post("/api/v1/clients/", payload, format="json")
    assert created.status_code == 201
    body = created.json()["data"]
    assert body["slug"] == "sample-cape-coast-cement-works"
    assert body["fee_percent"] == "10.00"
    assert body["is_demo"] is False
    client = Client.objects.get(slug=body["slug"])
    assert client.sites.get().departments.filter(name="Production").exists()
    assert Department.objects.filter(site__client=client).count() == 6
    renamed = api.post(f"/api/v1/clients/{client.slug}/", {"legal_name": "Sample Cape Coast Mills", "sector": "Cement", "status": "active"}, format="json")
    assert renamed.status_code == 200
    client.refresh_from_db()
    assert client.legal_name == "Sample Cape Coast Mills"
    assert client.slug == "sample-cape-coast-cement-works"
    plant = api.post(
        f"/api/v1/clients/{client.slug}/sites/",
        {"name": "Cape Coast Packing Hall", "city": "Cape Coast", "region": "Central"},
        format="json",
    )
    assert plant.status_code == 201
    assert client.sites.count() == 2
    assert str(client.contracts.get().management_fee_rate) == "0.1000"
