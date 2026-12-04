"""Supplier orders and bills. A bill is a journal. It is not a bank payment."""

from decimal import Decimal

from django.db import transaction
from django.utils.dateparse import parse_date

from modules.finance.ledger import BooksError, _save_entry
from modules.finance.models import PurchaseLine, PurchaseOrder, Supplier, SupplierBill, SupplierPayment
from modules.finance.services import money, money_str

NEXT_STATUS = {
    "draft": {"ordered", "cancelled"},
    "ordered": {"received", "cancelled"},
    "received": set(),
    "cancelled": set(),
}


def _clean(value, label: str, limit: int) -> str:
    text = str(value or "").strip()
    if not text:
        raise BooksError("required", f"Enter a {label}.")
    if len(text) > limit:
        raise BooksError("too_long", f"The {label} is too long.")
    return text


def _day(value, label: str):
    day = parse_date(str(value or ""))
    if day is None:
        raise BooksError("date_invalid", f"Enter a {label} as YYYY-MM-DD.")
    return day


def _line_amount(line) -> Decimal:
    return money(line.quantity * line.unit_price)


def _order_total(order) -> Decimal:
    return money(sum((_line_amount(line) for line in order.lines.all()), Decimal("0.00")))


def _outstanding(bill) -> Decimal:
    paid = sum((payment.amount for payment in bill.payments.all()), Decimal("0.00"))
    return money(bill.amount - paid)


def _order_row(order) -> dict:
    bill = getattr(order, "bill", None)
    return {
        "id": str(order.id),
        "reference": order.reference,
        "supplier_id": str(order.supplier_id),
        "supplier_name": order.supplier.name,
        "ordered_on": order.ordered_on.isoformat(),
        "status": order.status,
        "note": order.note,
        "total": money_str(_order_total(order)),
        "lines": [
            {
                "description": line.description,
                "quantity": money_str(line.quantity),
                "unit_price": money_str(line.unit_price),
                "amount": money_str(_line_amount(line)),
            }
            for line in order.lines.all()
        ],
        "bill": None
        if bill is None
        else {
            "id": str(bill.id),
            "reference": bill.reference,
            "bill_date": bill.bill_date.isoformat(),
            "amount": money_str(bill.amount),
            "outstanding": money_str(_outstanding(bill)),
            "payments": [
                {"reference": payment.reference, "paid_on": payment.paid_on.isoformat(), "amount": money_str(payment.amount)}
                for payment in bill.payments.all()
            ],
        },
    }


def procurement_snapshot() -> dict:
    orders = PurchaseOrder.objects.select_related("supplier", "bill").prefetch_related("lines", "bill__payments").order_by("-ordered_on", "reference")
    return {
        "suppliers": [{"id": str(row.id), "name": row.name, "note": row.note} for row in Supplier.objects.order_by("name")],
        "orders": [_order_row(order) for order in orders],
        "note": (
            "A received order can be billed. The bill debits Purchases and credits Accounts payable. "
            "A payment debits Accounts payable and credits Cash. Neither one is a bank or mobile-money settlement."
        ),
    }


@transaction.atomic
def add_supplier(*, name, note="") -> Supplier:
    cleaned = _clean(name, "supplier name", 160)
    if Supplier.objects.filter(name=cleaned).exists():
        raise BooksError("duplicate_supplier", "That supplier is already on the list.")
    return Supplier.objects.create(name=cleaned, note=_clean(note, "note", 240) if str(note or "").strip() else "")


@transaction.atomic
def add_order(*, supplier_id, reference, ordered_on, note, lines) -> PurchaseOrder:
    supplier = Supplier.objects.filter(pk=supplier_id).first()
    if supplier is None:
        raise BooksError("supplier_missing", "Choose a supplier.")
    cleaned_reference = _clean(reference, "order reference", 80)
    if PurchaseOrder.objects.filter(reference=cleaned_reference).exists():
        raise BooksError("duplicate_reference", "That order reference is already used.")
    if not isinstance(lines, list) or not lines:
        raise BooksError("lines_required", "Add at least one purchase line.")
    order = PurchaseOrder.objects.create(
        supplier=supplier,
        reference=cleaned_reference,
        ordered_on=_day(ordered_on, "order date"),
        status="draft",
        note=_clean(note, "note", 240) if str(note or "").strip() else "",
    )
    for row in lines:
        description = _clean(row.get("description") if isinstance(row, dict) else "", "line description", 160)
        try:
            quantity = money(row.get("quantity"))
            price = money(row.get("unit_price"))
        except Exception as exc:
            raise BooksError("amount_invalid", "Enter a quantity and a unit price.") from exc
        if quantity <= 0 or price < 0:
            raise BooksError("amount_invalid", "Quantity must be above zero. Unit price cannot be negative.")
        PurchaseLine.objects.create(order=order, description=description, quantity=quantity, unit_price=price)
    return order


@transaction.atomic
def set_order_status(order: PurchaseOrder, status: str) -> PurchaseOrder:
    status = str(status or "").strip()
    if status not in NEXT_STATUS.get(order.status, set()):
        raise BooksError("status_invalid", "That order cannot move to that status.")
    if status == "cancelled" and hasattr(order, "bill"):
        raise BooksError("already_billed", "A billed order stays on the books.")
    order.status = status
    order.save(update_fields=["status", "updated_at"])
    return order


@transaction.atomic
def bill_order(*, order: PurchaseOrder, reference, bill_date) -> SupplierBill:
    if order.status != "received":
        raise BooksError("not_received", "Receive the order before recording a bill.")
    if SupplierBill.objects.filter(order=order).exists():
        raise BooksError("already_billed", "That order already has a bill.")
    cleaned = _clean(reference, "bill reference", 80)
    if SupplierBill.objects.filter(reference=cleaned).exists():
        raise BooksError("duplicate_reference", "That bill reference is already used.")
    total = _order_total(order)
    if total <= 0:
        raise BooksError("amount_invalid", "The order total must be above zero.")
    day = _day(bill_date, "bill date")
    entry = _save_entry(
        entry_date=day,
        memo=f"Supplier bill {cleaned}",
        is_demo=False,
        lines=[
            {"code": "5000", "debit": total, "credit": 0},
            {"code": "2100", "debit": 0, "credit": total},
        ],
    )
    return SupplierBill.objects.create(
        supplier=order.supplier,
        order=order,
        reference=cleaned,
        bill_date=day,
        amount=total,
        journal=entry,
    )


@transaction.atomic
def pay_bill(*, bill: SupplierBill, amount, paid_on, reference) -> SupplierPayment:
    cleaned = _clean(reference, "payment reference", 80)
    if SupplierPayment.objects.filter(reference=cleaned).exists():
        raise BooksError("duplicate_reference", "That payment reference is already used.")
    try:
        paid = money(amount)
    except Exception as exc:
        raise BooksError("amount_invalid", "Enter a payment amount.") from exc
    outstanding = _outstanding(bill)
    if paid <= 0 or paid > outstanding:
        raise BooksError("amount_invalid", "The payment must be greater than zero and no more than the open bill.")
    day = _day(paid_on, "payment date")
    entry = _save_entry(
        entry_date=day,
        memo=f"Supplier payment {cleaned}",
        is_demo=False,
        lines=[
            {"code": "2100", "debit": paid, "credit": 0},
            {"code": "1000", "debit": 0, "credit": paid},
        ],
    )
    return SupplierPayment.objects.create(bill=bill, journal=entry, paid_on=day, amount=paid, reference=cleaned)
