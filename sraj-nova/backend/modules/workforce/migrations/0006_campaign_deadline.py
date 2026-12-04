import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("workforce", "0005_closed_factory_vacancies"),
    ]

    operations = [
        migrations.AddField(
            model_name="applicant",
            name="vacancy",
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT, related_name="applicants", to="workforce.vacancy"),
        ),
        migrations.AlterField(
            model_name="applicant",
            name="site",
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT, related_name="applicants", to="organization.clientsite"),
        ),
        migrations.AlterField(
            model_name="applicant",
            name="department",
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT, related_name="applicants", to="organization.department"),
        ),
        migrations.AlterField(
            model_name="applicant",
            name="position",
            field=models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.PROTECT, related_name="applicants", to="organization.jobposition"),
        ),
    ]
