import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from rest_framework.test import APIClient
from rest_framework_simplejwt.tokens import RefreshToken

from modules.identity.models import User
from modules.organization.models import Department, JobPosition
from modules.workforce.models import Applicant


def auth(api, email):
    user = User.objects.get(email=email)
    access = str(RefreshToken.for_user(user).access_token)
    api.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
    return api


@pytest.fixture
def api():
    return APIClient()


def pdf(name="cv.pdf", body=b"%PDF-1.4 sample cv"):
    return SimpleUploadedFile(name, body, content_type="application/pdf")


@pytest.mark.django_db
def test_factory_vacancies_from_the_notice_are_closed(api):
    roles = api.get("/api/v1/careers/roles/")
    assert roles.status_code == 200
    campaign = roles.json()["data"]["closed_campaigns"][0]
    assert campaign["closed"] is True
    assert campaign["closes_on"] == "2026-11-30"
    assert campaign["employer"] == "SRAJ NOVA Engineering Solutions"
    titles = [title for team in campaign["teams"] for title in team["titles"]]
    assert len(titles) == 27
    assert "Mechanical Foreman" in titles
    assert "Packing & Board Stacking Personnel" in titles
    assert "Mill & Calcination Attendants" in titles
    open_titles = {row["title"] for row in roles.json()["data"]["positions"]}
    assert "Mechanical Foreman" not in open_titles
    assert "Dryer Kiln Operators" not in open_titles


@pytest.mark.django_db
def test_a_deadline_can_be_activated_and_then_the_notice_can_be_closed_again(api):
    call_command("seed_demo")
    campaign = api.get("/api/v1/careers/roles/").json()["data"]["campaigns"][0]
    assert campaign["closed"] is True
    vacancy_id = campaign["teams"][0]["roles"][0]["id"]

    def payload():
        return {
            "first_name": "Kojo",
            "last_name": "Mensah",
            "email": "kojo@example.test",
            "phone": "0200000001",
            "vacancy_id": vacancy_id,
            "cv": pdf(),
        }

    assert api.post("/api/v1/careers/apply/", payload(), format="multipart").status_code == 400
    auth(api, "client.ashanti@sample.sraj.test")
    assert api.post(f"/api/v1/hr/campaigns/{campaign['id']}/", {"action": "activate", "closes_on": "2026-12-31"}, format="json").status_code == 403
    auth(api, "nova.owner@sample.sraj.test")
    past = api.post(f"/api/v1/hr/campaigns/{campaign['id']}/", {"action": "activate", "closes_on": "2026-11-30"}, format="json")
    assert past.status_code == 400
    opened = api.post(f"/api/v1/hr/campaigns/{campaign['id']}/", {"action": "activate", "closes_on": "2026-12-31"}, format="json")
    assert opened.status_code == 200
    assert opened.json()["data"]["campaigns"][0]["closed"] is False
    assert opened.json()["data"]["campaigns"][0]["closes_on"] == "2026-12-31"
    api.credentials()
    created = api.post("/api/v1/careers/apply/", payload(), format="multipart")
    assert created.status_code == 201
    auth(api, "nova.ops@sample.sraj.test")
    listed = api.get("/api/v1/hr/applicants/").json()["data"]
    row = next(item for item in listed if item["email"] == "kojo@example.test")
    assert row["position"] == campaign["teams"][0]["roles"][0]["title"]
    closed = api.post(f"/api/v1/hr/campaigns/{campaign['id']}/", {"action": "close"}, format="json")
    assert closed.status_code == 200
    assert closed.json()["data"]["campaigns"][0]["closed"] is True
    api.credentials()
    assert api.post("/api/v1/careers/apply/", payload(), format="multipart").status_code == 400


@pytest.mark.django_db
def test_public_registration_stores_a_cv_and_agency_can_screen_it(api):
    call_command("seed_demo")
    roles = api.get("/api/v1/careers/roles/")
    assert roles.status_code == 200
    site = next(row for row in roles.json()["data"]["sites"] if row["name"] == "Ashanti Grinding Plant")
    department = next(row for row in site["departments"] if row["name"] == "Packing")
    position = next(row for row in roles.json()["data"]["positions"] if row["title"] == "Packing operator" and row["client_id"] == site["client_id"])
    payload = {
        "first_name": "Akosua",
        "last_name": "Mensima",
        "email": "akosua@example.test",
        "phone": "0200000000",
        "site_id": site["id"],
        "department_id": department["id"],
        "position_id": position["id"],
        "note": "Available for the day shift.",
    }
    missing = api.post("/api/v1/careers/apply/", payload, format="multipart")
    assert missing.status_code == 400
    bad = api.post("/api/v1/careers/apply/", {**payload, "cv": SimpleUploadedFile("cv.pdf", b"not a pdf")}, format="multipart")
    assert bad.status_code == 400
    created = api.post("/api/v1/careers/apply/", {**payload, "cv": pdf()}, format="multipart")
    assert created.status_code == 201
    again = api.post("/api/v1/careers/apply/", {**payload, "cv": pdf()}, format="multipart")
    assert again.status_code == 400
    applicant = Applicant.objects.get(email="akosua@example.test")
    assert applicant.status == "applied"
    assert bytes(applicant.cv_file).startswith(b"%PDF")
    assert api.get(f"/api/v1/hr/applicants/{applicant.id}/cv/").status_code == 401
    auth(api, "client.ashanti@sample.sraj.test")
    assert api.get(f"/api/v1/hr/applicants/{applicant.id}/cv/").status_code == 403
    auth(api, "nova.ops@sample.sraj.test")
    download = api.get(f"/api/v1/hr/applicants/{applicant.id}/cv/")
    assert download.status_code == 200
    assert download.content.startswith(b"%PDF")
    assert "cv.pdf" in download["Content-Disposition"]
    listed = api.get("/api/v1/hr/applicants/").json()["data"]
    row = next(item for item in listed if item["email"] == "akosua@example.test")
    assert row["has_cv"] is True
    screened = api.post(f"/api/v1/hr/applicants/{applicant.id}/status/", {"status": "screening"}, format="json")
    assert screened.status_code == 200
    hired = api.post(f"/api/v1/hr/applicants/{applicant.id}/hire/", {"hourly_rate": "18.00"}, format="json")
    assert hired.status_code == 201
    assert hired.json()["data"]["agency_employee_number"].startswith("SN-")
