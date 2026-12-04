from decimal import Decimal

from django.db import models

from common.models import UUIDModel


class CashMovement(UUIDModel):
    occurred_on = models.DateField()
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    description = models.CharField(max_length=240, unique=True)
    is_demo = models.BooleanField(default=False)


class ClientInvoice(UUIDModel):
    client = models.ForeignKey("organization.Client", on_delete=models.PROTECT, related_name="invoices")
    week_start = models.DateField()
    employment_cost = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    agency_fee = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    currency = models.CharField(max_length=3, default="GHS")
    status = models.CharField(max_length=16, default="issued")
    is_demo = models.BooleanField(default=False)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["client", "week_start"], name="one_invoice_per_client_week")]

    @property
    def total(self) -> Decimal:
        return self.employment_cost + self.agency_fee


class AccountGroup(UUIDModel):
    code = models.CharField(max_length=8, unique=True)
    name = models.CharField(max_length=120)
    account_type = models.CharField(max_length=16)


class Account(UUIDModel):
    code = models.CharField(max_length=8, unique=True)
    name = models.CharField(max_length=120)
    account_type = models.CharField(max_length=16)
    group = models.ForeignKey(AccountGroup, null=True, blank=True, on_delete=models.PROTECT, related_name="accounts")
    is_demo = models.BooleanField(default=True)


class FiscalYear(UUIDModel):
    label = models.CharField(max_length=16)
    starts_on = models.DateField(unique=True)
    ends_on = models.DateField()
    status = models.CharField(max_length=16, default="open")


class AccountingPeriod(UUIDModel):
    fiscal_year = models.ForeignKey(FiscalYear, on_delete=models.PROTECT, related_name="periods")
    name = models.CharField(max_length=32)
    starts_on = models.DateField()
    ends_on = models.DateField()
    status = models.CharField(max_length=16, default="open")

    class Meta:
        constraints = [models.UniqueConstraint(fields=["fiscal_year", "starts_on"], name="one_period_start_per_year")]


class JournalStatus(models.TextChoices):
    DRAFT = "draft", "Draft"
    POSTED = "posted", "Posted"


class JournalEntry(UUIDModel):
    entry_date = models.DateField()
    memo = models.CharField(max_length=240)
    invoice = models.ForeignKey(ClientInvoice, null=True, blank=True, on_delete=models.PROTECT, related_name="journals")
    reverses = models.ForeignKey("self", null=True, blank=True, on_delete=models.PROTECT, related_name="reversals")
    period = models.ForeignKey(AccountingPeriod, null=True, blank=True, on_delete=models.PROTECT, related_name="journals")
    status = models.CharField(max_length=16, choices=JournalStatus.choices, default=JournalStatus.POSTED)
    is_demo = models.BooleanField(default=False)


class JournalLine(UUIDModel):
    entry = models.ForeignKey(JournalEntry, on_delete=models.PROTECT, related_name="lines")
    account = models.ForeignKey(Account, on_delete=models.PROTECT, related_name="lines")
    debit = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    credit = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=models.Q(debit__gte=0) & models.Q(credit__gte=0),
                name="journal_line_non_negative",
            ),
            models.CheckConstraint(
                condition=models.Q(debit__gt=0, credit=0) | models.Q(credit__gt=0, debit=0),
                name="journal_line_one_sided",
            ),
        ]


class Supplier(UUIDModel):
    name = models.CharField(max_length=160, unique=True)
    note = models.CharField(max_length=240, blank=True)


class PurchaseOrder(UUIDModel):
    supplier = models.ForeignKey(Supplier, on_delete=models.PROTECT, related_name="orders")
    reference = models.CharField(max_length=80, unique=True)
    ordered_on = models.DateField()
    status = models.CharField(max_length=16, default="draft")
    note = models.CharField(max_length=240, blank=True)


class PurchaseLine(UUIDModel):
    order = models.ForeignKey(PurchaseOrder, on_delete=models.CASCADE, related_name="lines")
    description = models.CharField(max_length=160)
    quantity = models.DecimalField(max_digits=12, decimal_places=2)
    unit_price = models.DecimalField(max_digits=12, decimal_places=2)


class SupplierBill(UUIDModel):
    supplier = models.ForeignKey(Supplier, on_delete=models.PROTECT, related_name="bills")
    order = models.OneToOneField(PurchaseOrder, on_delete=models.PROTECT, related_name="bill")
    reference = models.CharField(max_length=80, unique=True)
    bill_date = models.DateField()
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    journal = models.OneToOneField(JournalEntry, on_delete=models.PROTECT, related_name="supplier_bill")


class PayrollRun(UUIDModel):
    """A frozen week of gross pay. Net pay is not stored."""

    week_start = models.DateField(unique=True)
    hours = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    gross = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    employee_count = models.PositiveIntegerField(default=0)


class PayrollLine(UUIDModel):
    run = models.ForeignKey(PayrollRun, on_delete=models.CASCADE, related_name="lines")
    employee = models.ForeignKey("workforce.Employee", on_delete=models.PROTECT, related_name="payroll_lines")
    employee_number = models.CharField(max_length=40)
    employee_name = models.CharField(max_length=160)
    client_name = models.CharField(max_length=200)
    site_name = models.CharField(max_length=160)
    department_name = models.CharField(max_length=160)
    position_title = models.CharField(max_length=160)
    legal_employer = models.CharField(max_length=200)
    hourly_rate = models.DecimalField(max_digits=8, decimal_places=2)
    hours = models.DecimalField(max_digits=8, decimal_places=2)
    gross = models.DecimalField(max_digits=12, decimal_places=2)
    shifts = models.PositiveIntegerField(default=0)
    on_duty = models.PositiveIntegerField(default=0)
    present = models.PositiveIntegerField(default=0)
    late = models.PositiveIntegerField(default=0)
    absent = models.PositiveIntegerField(default=0)
    absent_hours = models.DecimalField(max_digits=8, decimal_places=2, default=Decimal("0.00"))
    absent_gross = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    days = models.JSONField(default=list)


class SupplierPayment(UUIDModel):
    bill = models.ForeignKey(SupplierBill, on_delete=models.PROTECT, related_name="payments")
    journal = models.OneToOneField(JournalEntry, on_delete=models.PROTECT, related_name="supplier_payment")
    paid_on = models.DateField()
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    reference = models.CharField(max_length=80, unique=True)


class ClientReceipt(UUIDModel):
    client = models.ForeignKey("organization.Client", on_delete=models.PROTECT, related_name="receipts")
    invoice = models.ForeignKey(ClientInvoice, on_delete=models.PROTECT, related_name="receipts")
    journal = models.OneToOneField(JournalEntry, on_delete=models.PROTECT, related_name="receipt")
    received_on = models.DateField()
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    reference = models.CharField(max_length=80, unique=True)
    is_demo = models.BooleanField(default=False)
