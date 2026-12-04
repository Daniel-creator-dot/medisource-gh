"""A campaign is open only while its deadline is active and still ahead."""

from django.utils import timezone
from django.utils.dateparse import parse_date

from modules.workforce.hiring import HiringError
from modules.workforce.models import RecruitmentCampaign, Vacancy


def campaign_is_closed(campaign: RecruitmentCampaign, today=None) -> bool:
    today = today or timezone.localdate()
    return campaign.status == "closed" or campaign.closes_on < today


def activate_deadline(campaign: RecruitmentCampaign, closes_on) -> RecruitmentCampaign:
    day = parse_date(str(closes_on or ""))
    if day is None:
        raise HiringError("deadline_invalid", "Enter the deadline as YYYY-MM-DD.")
    if day < timezone.localdate():
        raise HiringError("deadline_past", "A deadline has to be today or a later date. Pick a new date to reactivate.")
    campaign.closes_on = day
    campaign.status = "open"
    campaign.save(update_fields=["closes_on", "status", "updated_at"])
    return campaign


def close_campaign(campaign: RecruitmentCampaign) -> RecruitmentCampaign:
    campaign.status = "closed"
    campaign.save(update_fields=["status", "updated_at"])
    return campaign


def campaign_rows() -> list[dict]:
    today = timezone.localdate()
    payload = []
    for campaign in RecruitmentCampaign.objects.prefetch_related("vacancies"):
        groups = []
        index = {}
        for vacancy in campaign.vacancies.all():
            key = (vacancy.team, vacancy.shift)
            if key not in index:
                index[key] = {"team": vacancy.team, "shift": vacancy.shift, "titles": [], "roles": []}
                groups.append(index[key])
            index[key]["titles"].append(vacancy.title)
            index[key]["roles"].append({"id": str(vacancy.id), "title": vacancy.title})
        payload.append(
            {
                "id": str(campaign.id),
                "name": campaign.name,
                "employer": campaign.employer,
                "unit": campaign.unit,
                "location": campaign.location,
                "requirements": campaign.requirements,
                "closes_on": campaign.closes_on.isoformat(),
                "status": campaign.status,
                "closed": campaign_is_closed(campaign, today),
                "teams": groups,
            }
        )
    return payload


def open_vacancy(vacancy_id) -> Vacancy:
    vacancy = Vacancy.objects.select_related("campaign").filter(pk=vacancy_id).first()
    if vacancy is None:
        raise HiringError("vacancy_missing", "Choose a job from the open notice.")
    if campaign_is_closed(vacancy.campaign):
        raise HiringError("campaign_closed", "That deadline has passed or the notice is closed. Applications are not accepted.")
    return vacancy
