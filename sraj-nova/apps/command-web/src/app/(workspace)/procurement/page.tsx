import { MoneyNav } from "@/components/money-nav";
import { ProcurementDesk } from "@/components/procurement-desk";
import { apiGet } from "@/lib/api";

type Supplier = { id: string; name: string; note: string };
type Order = {
  id: string;
  reference: string;
  supplier_name: string;
  ordered_on: string;
  status: string;
  note: string;
  total: string;
  lines: { description: string; quantity: string; unit_price: string; amount: string }[];
  bill: {
    id: string;
    reference: string;
    bill_date: string;
    amount: string;
    outstanding: string;
    payments: { reference: string; paid_on: string; amount: string }[];
  } | null;
};
type Procurement = { note: string; suppliers: Supplier[]; orders: Order[] };

export default async function ProcurementPage() {
  const result = await apiGet<Procurement>("/procurement/");
  const data = result.data;
  if (result.status === 403 || !data) {
    return (
      <div className="intuit">
        <h1>Procurement</h1>
        <p className="mt-3">{result.message || "Procurement is limited to agency staff."}</p>
      </div>
    );
  }
  return (
    <div className="intuit">
      <header className="intuit-top">
        <div>
          <p className="intuit-kicker">Accounting</p>
          <h1 className="mt-1">Procurement</h1>
          <p className="mt-1 max-w-3xl text-sm text-[var(--intuit-muted)]">{data.note}</p>
        </div>
        <MoneyNav current="procurement" books />
      </header>
      <ProcurementDesk suppliers={data.suppliers} orders={data.orders} />
    </div>
  );
}
