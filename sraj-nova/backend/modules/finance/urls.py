from django.urls import path

from modules.finance.payroll_views import PayrollRollView, PayrollView
from modules.finance.procurement_views import (
    AccountLedgerView,
    ProcurementView,
    PurchaseOrderCreateView,
    PurchaseOrderStatusView,
    SupplierBillView,
    SupplierCreateView,
    SupplierPaymentView,
)
from modules.finance.views import (
    BooksView,
    FinanceView,
    LedgerPositionView,
    ManualJournalView,
    PeriodStatusView,
    PostDraftView,
    PostWeekView,
    ReceiptView,
    RebuildInvoicesView,
    TaxSettingsView,
    ReverseJournalView,
)

urlpatterns = [
    path("finance/", FinanceView.as_view(), name="finance"),
    path("settings/tax/", TaxSettingsView.as_view(), name="tax-settings"),
    path("finance/worksheets/rebuild/", RebuildInvoicesView.as_view(), name="finance-rebuild"),
    path("payroll/", PayrollView.as_view(), name="payroll"),
    path("payroll/roll/", PayrollRollView.as_view(), name="payroll-roll"),
    path("accounting/ledgers/", AccountLedgerView.as_view(), name="account-ledgers"),
    path("procurement/", ProcurementView.as_view(), name="procurement"),
    path("procurement/suppliers/", SupplierCreateView.as_view(), name="procurement-supplier"),
    path("procurement/orders/", PurchaseOrderCreateView.as_view(), name="procurement-order"),
    path("procurement/orders/<uuid:order_id>/", PurchaseOrderStatusView.as_view(), name="procurement-order-status"),
    path("procurement/bills/", SupplierBillView.as_view(), name="procurement-bill"),
    path("procurement/bills/<uuid:bill_id>/pay/", SupplierPaymentView.as_view(), name="procurement-pay"),
    path("accounting/", BooksView.as_view(), name="books"),
    path("accounting/position/", LedgerPositionView.as_view(), name="ledger-position"),
    path("accounting/post-week/", PostWeekView.as_view(), name="post-week"),
    path("accounting/receipts/", ReceiptView.as_view(), name="receipts"),
    path("accounting/journals/", ManualJournalView.as_view(), name="manual-journal"),
    path("accounting/journals/<uuid:entry_id>/post/", PostDraftView.as_view(), name="post-draft"),
    path("accounting/journals/<uuid:entry_id>/reverse/", ReverseJournalView.as_view(), name="reverse-journal"),
    path("accounting/periods/<uuid:period_id>/", PeriodStatusView.as_view(), name="period-status"),
]
