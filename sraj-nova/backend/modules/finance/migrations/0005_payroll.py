import uuid
from decimal import Decimal

import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("finance", "0004_procurement"),
        ("workforce", "0001_initial"),
    ]

    operations = [
        migrations.CreateModel(
            name="PayrollRun",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("week_start", models.DateField(unique=True)),
                ("hours", models.DecimalField(decimal_places=2, default=Decimal("0.00"), max_digits=12)),
                ("gross", models.DecimalField(decimal_places=2, default=Decimal("0.00"), max_digits=12)),
                ("employee_count", models.PositiveIntegerField(default=0)),
            ],
            options={"abstract": False},
        ),
        migrations.CreateModel(
            name="PayrollLine",
            fields=[
                ("id", models.UUIDField(default=uuid.uuid4, editable=False, primary_key=True, serialize=False)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                ("employee_number", models.CharField(max_length=40)),
                ("employee_name", models.CharField(max_length=160)),
                ("client_name", models.CharField(max_length=200)),
                ("site_name", models.CharField(max_length=160)),
                ("department_name", models.CharField(max_length=160)),
                ("position_title", models.CharField(max_length=160)),
                ("legal_employer", models.CharField(max_length=200)),
                ("hourly_rate", models.DecimalField(decimal_places=2, max_digits=8)),
                ("hours", models.DecimalField(decimal_places=2, max_digits=8)),
                ("gross", models.DecimalField(decimal_places=2, max_digits=12)),
                ("shifts", models.PositiveIntegerField(default=0)),
                ("on_duty", models.PositiveIntegerField(default=0)),
                ("present", models.PositiveIntegerField(default=0)),
                ("late", models.PositiveIntegerField(default=0)),
                ("absent", models.PositiveIntegerField(default=0)),
                ("absent_hours", models.DecimalField(decimal_places=2, default=Decimal("0.00"), max_digits=8)),
                ("absent_gross", models.DecimalField(decimal_places=2, default=Decimal("0.00"), max_digits=12)),
                ("days", models.JSONField(default=list)),
                ("employee", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name="payroll_lines", to="workforce.employee")),
                ("run", models.ForeignKey(on_delete=django.db.models.deletion.CASCADE, related_name="lines", to="finance.payrollrun")),
            ],
            options={"abstract": False},
        ),
    ]
