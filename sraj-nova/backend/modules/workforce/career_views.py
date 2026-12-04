import re
from pathlib import Path

from django.http import HttpResponse
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.views import APIView

from django.utils import timezone

from common.api import error_response, ok
from common.read_cache import cached_read
from modules.identity.models import AGENCY_ROLES
from modules.organization.models import Client, ClientStatus, JobPosition
from modules.workforce.hiring import HiringError, add_applicant, applicant_row
from modules.workforce.models import Applicant, RecruitmentCampaign

CV_MAX_BYTES = 5 * 1024 * 1024
CV_TYPES = {
    "pdf": "application/pdf",
    "docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "doc": "application/msword",
}


def read_cv(upload):
    if upload is None:
        raise HiringError("cv_required", "Upload a CV as a PDF or Word file.")
    raw_name = Path(str(getattr(upload, "name", "") or "cv")).name
    suffix = raw_name.rsplit(".", 1)[-1].lower() if "." in raw_name else ""
    if suffix not in CV_TYPES:
        raise HiringError("cv_type", "Upload a PDF or Word file.")
    data = upload.read()
    if not data:
        raise HiringError("cv_required", "That CV file is empty.")
    if len(data) > CV_MAX_BYTES:
        raise HiringError("cv_size", "The CV has to be 5 MB or smaller.")
    if suffix == "pdf" and not data.startswith(b"%PDF"):
        raise HiringError("cv_type", "That file is not a PDF.")
    if suffix == "docx" and not data.startswith(b"PK"):
        raise HiringError("cv_type", "That file is not a Word document.")
    if suffix == "doc" and not data.startswith(b"\xd0\xcf\x11\xe0"):
        raise HiringError("cv_type", "That file is not a Word document.")
    filename = re.sub(r"[^A-Za-z0-9._-]", "_", raw_name)[:180]
    return filename, CV_TYPES[suffix], data


class CareerRolesView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def get(self, request):
        return ok(cached_read(request, "careers", _career_roles))


def _career_roles():
    sites = []
    for site in Client.objects.filter(status=ClientStatus.ACTIVE).prefetch_related("sites__departments"):
        for plant in site.sites.all():
            sites.append(
                {
                    "id": str(plant.id),
                    "client_id": str(site.id),
                    "client_name": site.legal_name,
                    "name": plant.name,
                    "city": plant.city,
                    "departments": [{"id": str(department.id), "name": department.name} for department in plant.departments.all()],
                }
            )
    positions = [
        {"id": str(position.id), "client_id": str(position.client_id), "title": position.title, "skill": position.required_skill}
        for position in JobPosition.objects.order_by("title")
    ]
    return {"sites": sites, "positions": positions, "closed_campaigns": _closed_campaigns()}


def _closed_campaigns():
    today = timezone.localdate()
    payload = []
    campaigns = RecruitmentCampaign.objects.prefetch_related("vacancies")
    for campaign in campaigns:
        closed = campaign.status == "closed" or campaign.closes_on < today
        groups = []
        index = {}
        for vacancy in campaign.vacancies.all():
            key = (vacancy.team, vacancy.shift)
            if key not in index:
                index[key] = {"team": vacancy.team, "shift": vacancy.shift, "titles": []}
                groups.append(index[key])
            index[key]["titles"].append(vacancy.title)
        payload.append(
            {
                "name": campaign.name,
                "employer": campaign.employer,
                "unit": campaign.unit,
                "location": campaign.location,
                "requirements": campaign.requirements,
                "closes_on": campaign.closes_on.isoformat(),
                "closed": closed,
                "teams": groups,
            }
        )
    return payload


class CareerApplyView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        try:
            cv = read_cv(request.FILES.get("cv"))
            applicant = add_applicant(
                first_name=request.data.get("first_name"),
                last_name=request.data.get("last_name"),
                phone=request.data.get("phone") or "",
                email=request.data.get("email") or "",
                skill=request.data.get("skill") or "",
                site_id=request.data.get("site_id"),
                department_id=request.data.get("department_id"),
                position_id=request.data.get("position_id"),
                note=request.data.get("note") or "",
                cv=cv,
            )
        except HiringError as exc:
            return error_response(exc.code, exc.message, 400)
        return ok({"id": str(applicant.id), "status": applicant.status}, status=201)


class ApplicantCvView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, applicant_id):
        if request.user.role not in AGENCY_ROLES:
            raise PermissionDenied()
        applicant = Applicant.objects.filter(pk=applicant_id).first()
        if applicant is None or not applicant.cv_file:
            raise NotFound()
        filename = applicant.cv_filename or "cv"
        response = HttpResponse(bytes(applicant.cv_file), content_type=applicant.cv_content_type or "application/octet-stream")
        response["Content-Disposition"] = f'attachment; filename="{filename}"'
        return response
