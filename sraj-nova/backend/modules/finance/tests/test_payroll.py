import pytest
from django.core.management import call_command
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from modules.identity.models import User


def auth(api, email):
    user = User.objects.get(email=email)
    access = str(RefreshToken.for_user(user).access_token)
    api.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
    return api


@pytest.fixture
def api():
    return APIClient()


@pytest.mark.django_db
def test_rolling_payroll_freezes_each_worker_and_does_not_invent_net_pay(api):
    call_command("seed_demo")
    auth(api, "nova.finance@sample.sraj.test")
    preview = api.get("/api/v1/payroll/")
    assert preview.status_code == 200
    before = preview.json()["data"]
    assert before["status"] == "preview"
    assert before["gross"] == "606.00"
    assert before["net_pay"] is None
    assert before["statutory"] is None
    assert before["tied_to_invoices"] is True
    assert before["employees"] == 4
    numbers = {row["employee_number"] for row in before["lines"]}
    assert numbers == {"SN-1001", "SN-1002", "SN-1003", "SN-2001"}
    absent = next(row for row in before["lines"] if row["employee_number"] == "SN-1003")
    assert absent["absent"] >= 1
    assert absent["gross"] != "0.00"
    assert absent["days"]
    idle = {row["employee_number"] for row in before["not_scheduled"]}
    assert "SN-1004" in idle
    assert any(row["name"].startswith("client ·") for row in before["by_employer"])
    rolled = api.post("/api/v1/payroll/roll/", {"week_start": before["week_start"]}, format="json")
    assert rolled.status_code == 201
    assert rolled.json()["data"]["status"] == "rolled"
    assert rolled.json()["data"]["gross"] == "606.00"
    again = api.post("/api/v1/payroll/roll/", {"week_start": before["week_start"]}, format="json")
    assert again.status_code == 409
    stored = api.get("/api/v1/payroll/").json()["data"]
    assert stored["status"] == "rolled"
    assert stored["gross"] == "606.00"
    auth(api, "client.ashanti@sample.sraj.test")
    assert api.post("/api/v1/payroll/roll/", {"week_start": before["week_start"]}, format="json").status_code == 403
    own = api.get("/api/v1/payroll/").json()["data"]
    own_numbers = {row["employee_number"] for row in own["lines"]}
    assert "SN-2001" not in own_numbers
    assert "SN-1001" in own_numbers
    assert own["net_pay"] is None
