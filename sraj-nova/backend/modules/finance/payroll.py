"""Gross payroll from stored shifts and hourly rates. Net pay is not calculated."""

from datetime import timedelta
from decimal import Decimal

from django.db import transaction
from django.utils import timezone
from django.utils.dateparse import parse_date

from modules.finance.models import ClientInvoice, PayrollLine, PayrollRun
from modules.identity.models import AGENCY_ROLES
from modules.finance.services import money, money_str, shift_hours, week_start
from modules.operations.models import ShiftAssignment
from modules.operations.services import _events_by_worker_day, _state_from
from modules.workforce.models import Deployment, EmploymentContract, PayProfile

BASIS = (
    "Gross pay is scheduled shift hours multiplied by the worker's stored hourly rate. "
    "An absent or late shift is still paid on those scheduled hours, and that amount is shown separately. "
    "PAYE, pension, and net pay are not calculated. Rolling the week stores this register. "
    "It does not pay anyone, and it does not post a second wages journal."
)


class PayrollError(Exception):
    def __init__(self, code: str, message: str):
        self.code = code
        self.message = message


def resolve_week(value):
    if not value:
        return week_start()
    day = parse_date(str(value))
    if day is None:
        raise PayrollError("date_invalid", "Enter the week as YYYY-MM-DD.")
    return week_start(day)


def _employer(contract) -> str:
    if contract is None:
        return "not recorded"
    if contract.legal_employer_kind == "client" and contract.legal_employer_client_id:
        return f"client · {contract.legal_employer_client.legal_name}"
    return "agency"


def _share(part, whole) -> str:
    if whole <= 0:
        return "0.00"
    return money_str(money(part / whole * Decimal("100")))


def _collect(start, clients):
    end = start + timedelta(days=6)
    shifts = list(
        ShiftAssignment.objects.filter(work_date__gte=start, work_date__lte=end, employee__isnull=False, client__in=clients)
        .select_related("employee", "employee__pay_profile", "client", "site", "department", "position")
        .order_by("work_date", "starts_at")
    )
    events = _events_by_worker_day((shift.employee_id for shift in shifts), start, end)
    contracts = {
        row.employee_id: row
        for row in EmploymentContract.objects.filter(is_current=True, employee_id__in={shift.employee_id for shift in shifts}).select_related(
            "legal_employer_client"
        )
    }
    grouped: dict = {}
    missing = []
    seen_missing = set()
    for shift in shifts:
        try:
            rate = shift.employee.pay_profile.hourly_rate
        except PayProfile.DoesNotExist:
            if shift.employee_id not in seen_missing:
                seen_missing.add(shift.employee_id)
                missing.append(
                    {
                        "employee_number": shift.employee.agency_employee_number,
                        "employee_name": f"{shift.employee.first_name} {shift.employee.last_name}",
                    }
                )
            continue
        state = _state_from(events.get((shift.employee_id, shift.work_date), []), shift.work_date, shift.starts_at)
        hours = shift_hours(shift)
        gross = money(hours * rate)
        key = (shift.employee_id, shift.client_id, shift.site_id, shift.department_id, shift.position_id, money_str(rate))
        bucket = grouped.setdefault(
            key,
            {
                "employee_id": shift.employee_id,
                "employee_number": shift.employee.agency_employee_number,
                "employee_name": f"{shift.employee.first_name} {shift.employee.last_name}",
                "client_name": shift.client.legal_name,
                "site_name": shift.site.name,
                "department_name": shift.department.name,
                "position_title": shift.position.title,
                "legal_employer": _employer(contracts.get(shift.employee_id)),
                "hourly_rate": money(rate),
                "hours": Decimal("0.00"),
                "gross": Decimal("0.00"),
                "shifts": 0,
                "on_duty": 0,
                "present": 0,
                "late": 0,
                "absent": 0,
                "absent_hours": Decimal("0.00"),
                "absent_gross": Decimal("0.00"),
                "days": [],
            },
        )
        bucket["hours"] = money(bucket["hours"] + hours)
        bucket["gross"] = money(bucket["gross"] + gross)
        bucket["shifts"] += 1
        if state in {"on_duty", "present", "late", "absent"}:
            bucket[state] += 1
        if state == "absent":
            bucket["absent_hours"] = money(bucket["absent_hours"] + hours)
            bucket["absent_gross"] = money(bucket["absent_gross"] + gross)
        bucket["days"].append({"date": shift.work_date.isoformat(), "hours": money_str(hours), "state": state, "gross": money_str(gross)})
    scheduled_ids = {row["employee_id"] for row in grouped.values()}
    not_scheduled = []
    seen_idle = set()
    deployments = Deployment.objects.filter(is_current=True, client__in=clients).select_related("employee", "client", "department")
    for deployment in deployments:
        if deployment.employee_id in scheduled_ids or deployment.employee_id in seen_idle:
            continue
        seen_idle.add(deployment.employee_id)
        not_scheduled.append(
            {
                "employee_number": deployment.employee.agency_employee_number,
                "employee_name": f"{deployment.employee.first_name} {deployment.employee.last_name}",
                "client_name": deployment.client.legal_name,
                "department": deployment.department.name,
            }
        )
    from django.db.models import Sum

    invoice_cost = ClientInvoice.objects.filter(week_start=start, client__in=clients).aggregate(total=Sum("employment_cost"))["total"] or Decimal("0.00")
    return list(grouped.values()), missing, not_scheduled, money(invoice_cost), end


def _buckets(lines, field):
    grouped: dict = {}
    for line in lines:
        name = line[field]
        bucket = grouped.setdefault(name, {"name": name, "hours": Decimal("0.00"), "gross": Decimal("0.00"), "people": set()})
        bucket["hours"] = money(bucket["hours"] + line["hours"])
        bucket["gross"] = money(bucket["gross"] + line["gross"])
        bucket["people"].add(line["employee_id"])
    whole = money(sum((line["gross"] for line in lines), Decimal("0.00")))
    rows = []
    for bucket in grouped.values():
        rows.append(
            {
                "name": bucket["name"],
                "people": len(bucket["people"]),
                "hours": money_str(bucket["hours"]),
                "gross": money_str(bucket["gross"]),
                "share": _share(bucket["gross"], whole),
            }
        )
    rows.sort(key=lambda row: Decimal(row["gross"]), reverse=True)
    return rows


def _payload(start, end, lines, missing, not_scheduled, invoice_cost, status, rolled_at):
    gross = money(sum((line["gross"] for line in lines), Decimal("0.00")))
    hours = money(sum((line["hours"] for line in lines), Decimal("0.00")))
    absent_hours = money(sum((line["absent_hours"] for line in lines), Decimal("0.00")))
    absent_gross = money(sum((line["absent_gross"] for line in lines), Decimal("0.00")))
    packed = []
    for line in sorted(lines, key=lambda row: (-row["gross"], row["employee_name"])):
        packed.append(
            {
                "employee_id": str(line["employee_id"]),
                "employee_number": line["employee_number"],
                "employee_name": line["employee_name"],
                "client_name": line["client_name"],
                "site_name": line["site_name"],
                "department": line["department_name"],
                "position": line["position_title"],
                "legal_employer": line["legal_employer"],
                "hourly_rate": money_str(line["hourly_rate"]),
                "hours": money_str(line["hours"]),
                "gross": money_str(line["gross"]),
                "share": _share(line["gross"], gross),
                "shifts": line["shifts"],
                "on_duty": line["on_duty"],
                "present": line["present"],
                "late": line["late"],
                "absent": line["absent"],
                "absent_hours": money_str(line["absent_hours"]),
                "absent_gross": money_str(line["absent_gross"]),
                "days": line["days"],
            }
        )
    return {
        "week_start": start.isoformat(),
        "week_end": end.isoformat(),
        "status": status,
        "rolled_at": None if rolled_at is None else rolled_at.isoformat(),
        "currency": "GHS",
        "employees": len({line["employee_id"] for line in lines}),
        "hours": money_str(hours),
        "gross": money_str(gross),
        "net_pay": None,
        "statutory": None,
        "invoice_employment_cost": money_str(invoice_cost),
        "tied_to_invoices": gross == invoice_cost,
        "absent_hours": money_str(absent_hours),
        "absent_gross": money_str(absent_gross),
        "lines": packed,
        "by_plant": _buckets(lines, "site_name"),
        "by_department": _buckets(lines, "department_name"),
        "by_employer": _buckets(lines, "legal_employer"),
        "not_scheduled": sorted(not_scheduled, key=lambda row: row["employee_number"]),
        "missing_rate": missing,
        "basis": BASIS,
    }


def _from_models(run: PayrollRun, names: set[str] | None):
    rows = []
    for line in run.lines.all():
        if names is not None and line.client_name not in names:
            continue
        rows.append(
            {
                "employee_id": line.employee_id,
                "employee_number": line.employee_number,
                "employee_name": line.employee_name,
                "client_name": line.client_name,
                "site_name": line.site_name,
                "department_name": line.department_name,
                "position_title": line.position_title,
                "legal_employer": line.legal_employer,
                "hourly_rate": line.hourly_rate,
                "hours": line.hours,
                "gross": line.gross,
                "shifts": line.shifts,
                "on_duty": line.on_duty,
                "present": line.present,
                "late": line.late,
                "absent": line.absent,
                "absent_hours": line.absent_hours,
                "absent_gross": line.absent_gross,
                "days": line.days,
            }
        )
    return rows


def payroll_view(user, week_value, clients):
    start = resolve_week(week_value)
    end = start + timedelta(days=6)
    names = None if user.role in AGENCY_ROLES else {client.legal_name for client in clients}
    run = PayrollRun.objects.filter(week_start=start).first()
    if run is not None:
        from django.db.models import Sum

        invoice_cost = ClientInvoice.objects.filter(week_start=start, client__in=clients).aggregate(total=Sum("employment_cost"))["total"] or Decimal("0.00")
        lines = _from_models(run, names)
        return _payload(start, end, lines, [], _idle(start, clients, lines), money(invoice_cost), "rolled", run.created_at)
    lines, missing, not_scheduled, invoice_cost, end = _collect(start, clients)
    if names is not None:
        lines = [line for line in lines if line["client_name"] in names]
    return _payload(start, end, lines, missing, not_scheduled, invoice_cost, "preview", None)


def _idle(start, clients, lines):
    scheduled = {line["employee_id"] for line in lines}
    rows = []
    seen = set()
    for deployment in Deployment.objects.filter(is_current=True, client__in=clients).select_related("employee", "client", "department"):
        if deployment.employee_id in scheduled or deployment.employee_id in seen:
            continue
        seen.add(deployment.employee_id)
        rows.append(
            {
                "employee_number": deployment.employee.agency_employee_number,
                "employee_name": f"{deployment.employee.first_name} {deployment.employee.last_name}",
                "client_name": deployment.client.legal_name,
                "department": deployment.department.name,
            }
        )
    return rows


@transaction.atomic
def roll_payroll(week_value, clients) -> dict:
    start = resolve_week(week_value)
    existing = PayrollRun.objects.filter(week_start=start).first()
    if existing is not None:
        raise PayrollError("already_rolled", "This week is already rolled. The register stays as it was stored.")
    lines, _missing, _idle_rows, _invoice, end = _collect(start, clients)
    gross = money(sum((line["gross"] for line in lines), Decimal("0.00")))
    hours = money(sum((line["hours"] for line in lines), Decimal("0.00")))
    run = PayrollRun.objects.create(
        week_start=start,
        hours=hours,
        gross=gross,
        employee_count=len({line["employee_id"] for line in lines}),
    )
    PayrollLine.objects.bulk_create(
        [
            PayrollLine(
                run=run,
                employee_id=line["employee_id"],
                employee_number=line["employee_number"],
                employee_name=line["employee_name"],
                client_name=line["client_name"],
                site_name=line["site_name"],
                department_name=line["department_name"],
                position_title=line["position_title"],
                legal_employer=line["legal_employer"],
                hourly_rate=line["hourly_rate"],
                hours=line["hours"],
                gross=line["gross"],
                shifts=line["shifts"],
                on_duty=line["on_duty"],
                present=line["present"],
                late=line["late"],
                absent=line["absent"],
                absent_hours=line["absent_hours"],
                absent_gross=line["absent_gross"],
                days=line["days"],
            )
            for line in lines
        ]
    )
    from django.db.models import Sum

    invoice_cost = ClientInvoice.objects.filter(week_start=start, client__in=clients).aggregate(total=Sum("employment_cost"))["total"] or Decimal("0.00")
    return _payload(start, end, lines, [], _idle(start, clients, lines), money(invoice_cost), "rolled", timezone.now())
