from rest_framework.exceptions import NotFound
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from common.api import error_response, ok
from common.read_cache import cached_read
from modules.finance.ledger import BooksError, account_ledgers
from modules.finance.models import PurchaseOrder, SupplierBill
from modules.finance.procurement import add_order, add_supplier, bill_order, pay_bill, procurement_snapshot, set_order_status
from modules.identity.models import AGENCY_ROLES


def _agency(user):
    if user.role not in AGENCY_ROLES:
        from rest_framework.exceptions import PermissionDenied

        raise PermissionDenied()


class AccountLedgerView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        _agency(request.user)
        return ok(cached_read(request, "ledgers", account_ledgers))


class ProcurementView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        _agency(request.user)
        return ok(cached_read(request, "procurement", procurement_snapshot))


class SupplierCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        _agency(request.user)
        try:
            add_supplier(name=request.data.get("name"), note=request.data.get("note") or "")
        except BooksError as exc:
            return error_response(exc.code, exc.message, 400)
        return ok(procurement_snapshot(), status=201)


class PurchaseOrderCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        _agency(request.user)
        try:
            add_order(
                supplier_id=request.data.get("supplier_id"),
                reference=request.data.get("reference"),
                ordered_on=request.data.get("ordered_on"),
                note=request.data.get("note") or "",
                lines=request.data.get("lines"),
            )
        except BooksError as exc:
            return error_response(exc.code, exc.message, 400)
        return ok(procurement_snapshot(), status=201)


class PurchaseOrderStatusView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, order_id):
        _agency(request.user)
        order = PurchaseOrder.objects.filter(pk=order_id).first()
        if order is None:
            raise NotFound()
        try:
            set_order_status(order, request.data.get("status"))
        except BooksError as exc:
            return error_response(exc.code, exc.message, 400)
        return ok(procurement_snapshot())


class SupplierBillView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        _agency(request.user)
        order = PurchaseOrder.objects.filter(pk=request.data.get("order_id")).first()
        if order is None:
            raise NotFound()
        try:
            bill_order(order=order, reference=request.data.get("reference"), bill_date=request.data.get("bill_date"))
        except BooksError as exc:
            return error_response(exc.code, exc.message, 400)
        return ok(procurement_snapshot(), status=201)


class SupplierPaymentView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, bill_id):
        _agency(request.user)
        bill = SupplierBill.objects.filter(pk=bill_id).first()
        if bill is None:
            raise NotFound()
        try:
            pay_bill(
                bill=bill,
                amount=request.data.get("amount"),
                paid_on=request.data.get("paid_on"),
                reference=request.data.get("reference"),
            )
        except BooksError as exc:
            return error_response(exc.code, exc.message, 400)
        return ok(procurement_snapshot())
