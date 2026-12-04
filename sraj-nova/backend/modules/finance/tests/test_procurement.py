from decimal import Decimal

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
def test_account_ledgers_show_posted_lines_and_a_purchase_posts_to_them(api):
    call_command("seed_demo")
    auth(api, "nova.owner@sample.sraj.test")
    ledgers = api.get("/api/v1/accounting/ledgers/")
    assert ledgers.status_code == 200
    accounts = {row["code"]: row for row in ledgers.json()["data"]["accounts"]}
    assert accounts["1000"]["lines"]
    assert Decimal(accounts["1000"]["balance"]) > 0
    assert accounts["2100"]["lines"] == []
    assert accounts["5000"]["balance"] == "0.00"
    auth(api, "client.ashanti@sample.sraj.test")
    assert api.get("/api/v1/accounting/ledgers/").status_code == 403
    assert api.get("/api/v1/procurement/").status_code == 403
    auth(api, "nova.finance@sample.sraj.test")
    supplier = api.post("/api/v1/procurement/suppliers/", {"name": "Sample Gloves Ltd", "note": "PPE"}, format="json")
    assert supplier.status_code == 201
    supplier_id = next(row["id"] for row in supplier.json()["data"]["suppliers"] if row["name"] == "Sample Gloves Ltd")
    order = api.post(
        "/api/v1/procurement/orders/",
        {
            "supplier_id": supplier_id,
            "reference": "PO-1",
            "ordered_on": "2026-12-04",
            "lines": [{"description": "Gloves", "quantity": "10", "unit_price": "4.50"}],
        },
        format="json",
    )
    assert order.status_code == 201
    row = next(item for item in order.json()["data"]["orders"] if item["reference"] == "PO-1")
    assert row["total"] == "45.00"
    assert row["status"] == "draft"
    too_soon = api.post("/api/v1/procurement/bills/", {"order_id": row["id"], "reference": "BILL-1", "bill_date": "2026-12-04"}, format="json")
    assert too_soon.status_code == 400
    assert api.post(f"/api/v1/procurement/orders/{row['id']}/", {"status": "ordered"}, format="json").status_code == 200
    received = api.post(f"/api/v1/procurement/orders/{row['id']}/", {"status": "received"}, format="json")
    assert received.status_code == 200
    billed = api.post("/api/v1/procurement/bills/", {"order_id": row["id"], "reference": "BILL-1", "bill_date": "2026-12-04"}, format="json")
    assert billed.status_code == 201
    billed_row = next(item for item in billed.json()["data"]["orders"] if item["reference"] == "PO-1")
    assert billed_row["bill"]["outstanding"] == "45.00"
    books = api.get("/api/v1/accounting/ledgers/").json()["data"]["accounts"]
    by_code = {item["code"]: item for item in books}
    assert by_code["5000"]["balance"] == "45.00"
    assert by_code["2100"]["balance"] == "45.00"
    assert by_code["5000"]["lines"][0]["memo"] == "Supplier bill BILL-1"
    paid = api.post(
        f"/api/v1/procurement/bills/{billed_row['bill']['id']}/pay/",
        {"amount": "45.00", "paid_on": "2026-12-04", "reference": "PAY-1"},
        format="json",
    )
    assert paid.status_code == 200
    closed = next(item for item in paid.json()["data"]["orders"] if item["reference"] == "PO-1")
    assert closed["bill"]["outstanding"] == "0.00"
    again = api.post(
        f"/api/v1/procurement/bills/{billed_row['bill']['id']}/pay/",
        {"amount": "1.00", "paid_on": "2026-12-04", "reference": "PAY-2"},
        format="json",
    )
    assert again.status_code == 400
    trial = api.get("/api/v1/accounting/").json()["data"]["trial_balance"]
    assert trial["balanced"] is True
