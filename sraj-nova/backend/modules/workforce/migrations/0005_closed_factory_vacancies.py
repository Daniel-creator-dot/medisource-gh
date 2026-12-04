from datetime import date

from django.db import migrations, models
import django.db.models.deletion
import uuid


REQUIREMENTS = (
    "Relevant technical skills, qualifications or practical experience for the position applied for.\n"
    "Ability to work effectively in a factory environment.\n"
    "Commitment to safety, teamwork and productivity.\n"
    "Willingness to work shifts where required."
)

# Titles as published on the factory notice. The deadline was 30 November 2026.
ROLES = [
    ("Engineering and maintenance", "", "Mechanical Foreman"),
    ("Engineering and maintenance", "", "Fitters"),
    ("Engineering and maintenance", "", "Welders"),
    ("Engineering and maintenance", "", "General Helpers"),
    ("Engineering and maintenance", "", "Electricians"),
    ("Engineering and maintenance", "", "Instrumentation Technicians"),
    ("Engineering and maintenance", "", "Control Room Operators"),
    ("Production team", "24-hour operations", "Shift Foremen"),
    ("Production team", "24-hour operations", "Material Feeding Attendants"),
    ("Production team", "24-hour operations", "Mill & Calcination Attendants"),
    ("Production team", "24-hour operations", "Mixing System Attendants"),
    ("Production team", "24-hour operations", "Packer Operators"),
    ("Production team", "24-hour operations", "Bag Loading & Stacking (General Labour)"),
    ("Production team", "24-hour operations", "Forklift Drivers"),
    ("Production team", "24-hour operations", "Quality Inspectors"),
    ("Production team", "24-hour operations", "Stove Operators / Bio-fuel Feeders"),
    ("Production team", "12-hour operations", "Shift Foremen"),
    ("Production team", "12-hour operations", "Material Proportioning Operators"),
    ("Production team", "12-hour operations", "Paper Supply Attendants"),
    ("Production team", "12-hour operations", "Mixing and Shaping Operators"),
    ("Production team", "12-hour operations", "No. 1 Cross Conveyor Operators"),
    ("Production team", "12-hour operations", "Dryer Kiln Operators"),
    ("Production team", "12-hour operations", "No. 2 Cross Conveyor Operators"),
    ("Production team", "12-hour operations", "Forklift Drivers"),
    ("Production team", "12-hour operations", "Stove Operators / Bio-fuel Feeders"),
    ("Production team", "12-hour operations", "Quality Inspectors"),
    ("Production team", "12-hour operations", "Packing & Board Stacking Personnel"),
]


def load_closed_vacancies(apps, schema_editor):
    Campaign = apps.get_model("workforce", "RecruitmentCampaign")
    Vacancy = apps.get_model("workforce", "Vacancy")
    campaign, _created = Campaign.objects.get_or_create(
        name="New factory recruitment",
        defaults={
            "employer": "SRAJ NOVA Engineering Solutions",
            "unit": "SMPP / E&I",
            "location": "Miotso, Prampram, Dawhenya and surrounding communities",
            "requirements": REQUIREMENTS,
            "closes_on": date(2026, 11, 30),
            "status": "closed",
        },
    )
    campaign.status = "closed"
    campaign.closes_on = date(2026, 11, 30)
    campaign.save(update_fields=["status", "closes_on"])
    for sort, (team, shift, title) in enumerate(ROLES, start=1):
        Vacancy.objects.get_or_create(
            campaign=campaign,
            team=team,
            shift=shift,
            title=title,
            defaults={"sort": sort},
        )


def remove_closed_vacancies(apps, schema_editor):
    Campaign = apps.get_model("workforce", "RecruitmentCampaign")
    Campaign.objects.filter(name="New factory recruitment").delete()


class Migration(migrations.Migration):

    dependencies = [
        ("workforce", "0004_applicant_cv"),
    ]

    operations = [
        migrations.CreateModel(
            name="RecruitmentCampaign",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("name", models.CharField(max_length=160)),
                ("employer", models.CharField(max_length=160)),
                ("unit", models.CharField(blank=True, max_length=80)),
                ("location", models.CharField(max_length=240)),
                ("requirements", models.TextField(blank=True)),
                ("closes_on", models.DateField()),
                ("status", models.CharField(default="closed", max_length=16)),
            ],
            options={"ordering": ["closes_on", "name"]},
        ),
        migrations.CreateModel(
            name="Vacancy",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("team", models.CharField(max_length=80)),
                ("shift", models.CharField(blank=True, max_length=80)),
                ("title", models.CharField(max_length=160)),
                ("sort", models.PositiveSmallIntegerField(default=0)),
                (
                    "campaign",
                    models.ForeignKey(
                        on_delete=django.db.models.deletion.CASCADE,
                        related_name="vacancies",
                        to="workforce.recruitmentcampaign",
                    ),
                ),
            ],
            options={"ordering": ["sort", "title"]},
        ),
        migrations.AddConstraint(
            model_name="vacancy",
            constraint=models.UniqueConstraint(fields=("campaign", "team", "shift", "title"), name="vacancy_role_once"),
        ),
        migrations.RunPython(load_closed_vacancies, remove_closed_vacancies),
    ]
