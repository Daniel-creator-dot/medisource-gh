from django.db import migrations


def retire_doubled_people(apps, schema_editor):
    """A second current deployment of the same name and job is a double save. Keep the earlier staff number."""
    Deployment = apps.get_model("workforce", "Deployment")
    groups = {}
    current = Deployment.objects.filter(is_current=True).select_related("employee")
    for deployment in current:
        employee = deployment.employee
        if employee.status != "active":
            continue
        key = (
            deployment.department_id,
            deployment.position_id,
            (employee.first_name or "").strip().lower(),
            (employee.last_name or "").strip().lower(),
        )
        groups.setdefault(key, []).append(deployment)
    for deployments in groups.values():
        if len(deployments) < 2:
            continue
        deployments.sort(key=lambda row: row.employee.agency_employee_number)
        for deployment in deployments[1:]:
            deployment.is_current = False
            deployment.save(update_fields=["is_current"])
            employee = deployment.employee
            if Deployment.objects.filter(employee_id=employee.id, is_current=True).exists():
                continue
            employee.status = "terminated"
            employee.save(update_fields=["status"])


def restore_doubled_people(apps, schema_editor):
    return None


class Migration(migrations.Migration):

    dependencies = [
        ("workforce", "0006_campaign_deadline"),
    ]

    operations = [
        migrations.RunPython(retire_doubled_people, restore_doubled_people),
    ]
