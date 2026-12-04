"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { readJson } from "@/lib/read-json";

type Supplier = { id: string; name: string; note: string };
type Bill = {
  id: string;
  reference: string;
  bill_date: string;
  amount: string;
  outstanding: string;
  payments: { reference: string; paid_on: string; amount: string }[];
};
type Order = {
  id: string;
  reference: string;
  supplier_name: string;
  ordered_on: string;
  status: string;
  note: string;
  total: string;
  lines: { description: string; quantity: string; unit_price: string; amount: string }[];
  bill: Bill | null;
};

const control = "mt-1 w-full rounded-md border border-[#d4d7dd] bg-white px-3 py-2 text-sm";

async function postJson(path: string, body: unknown) {
  const csrf = await fetch("/api/v1/auth/csrf/", { credentials: "include", cache: "reload" });
  const csrfBody = await readJson<{ data?: { csrf_token?: string } }>(csrf);
  const response = await fetch(path, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json", "X-CSRFToken": csrfBody?.data?.csrf_token ?? "" },
    body: JSON.stringify(body),
  });
  const payload = await readJson<{ error?: { message: string } }>(response);
  if (!payload) return "The server returned a page instead of data.";
  if (!response.ok) return payload.error?.message || "That was not saved.";
  return null;
}

export function ProcurementDesk({ suppliers, orders }: { suppliers: Supplier[]; orders: Order[] }) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const today = new Date().toISOString().slice(0, 10);

  async function run(path: string, body: unknown) {
    setPending(true);
    setMessage(null);
    const error = await postJson(path, body);
    setPending(false);
    setMessage(error);
    if (!error) router.refresh();
    return !error;
  }

  return (
    <div className="space-y-4">
      {message ? <p className="text-sm text-red-700">{message}</p> : null}
      <section className="intuit-card">
        <h2>Suppliers</h2>
        <ul className="mt-3 space-y-1 text-sm">
          {suppliers.length === 0 ? <li className="text-[var(--intuit-muted)]">No supplier is stored.</li> : suppliers.map((supplier) => (
            <li key={supplier.id}>{supplier.name}{supplier.note ? ` · ${supplier.note}` : ""}</li>
          ))}
        </ul>
        <form className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end" onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const data = new FormData(form);
          void run("/api/v1/procurement/suppliers/", { name: data.get("name"), note: data.get("note") }).then((saved) => {
            if (saved) form.reset();
          });
        }}>
          <label className="text-sm font-medium">Name<input className={control} name="name" required /></label>
          <label className="text-sm font-medium">Note<input className={control} name="note" /></label>
          <button type="submit" disabled={pending} className="rounded-full bg-[#2ca01c] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">Add supplier</button>
        </form>
      </section>

      <section className="intuit-card">
        <h2>New purchase order</h2>
        <p className="mt-1 text-sm text-[var(--intuit-muted)]">The order stays a draft until you mark it ordered, then received. Only a received order can be billed.</p>
        <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          void run("/api/v1/procurement/orders/", {
            supplier_id: form.get("supplier_id"),
            reference: form.get("reference"),
            ordered_on: form.get("ordered_on"),
            note: form.get("note"),
            lines: [{ description: form.get("description"), quantity: form.get("quantity"), unit_price: form.get("unit_price") }],
          });
        }}>
          <label className="text-sm font-medium">Supplier
            <select className={control} name="supplier_id" required defaultValue={suppliers[0]?.id ?? ""}>
              {suppliers.length === 0 ? <option value="">Add a supplier first</option> : suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.name}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium">Order reference<input className={control} name="reference" required /></label>
          <label className="text-sm font-medium">Order date<input className={control} name="ordered_on" type="date" defaultValue={today} required /></label>
          <label className="text-sm font-medium">Note<input className={control} name="note" /></label>
          <label className="text-sm font-medium sm:col-span-2">Line description<input className={control} name="description" required /></label>
          <label className="text-sm font-medium">Quantity<input className={control} name="quantity" inputMode="decimal" required /></label>
          <label className="text-sm font-medium">Unit price (GHS)<input className={control} name="unit_price" inputMode="decimal" required /></label>
          <button type="submit" disabled={pending || suppliers.length === 0} className="rounded-full bg-[#2ca01c] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60 sm:col-span-2">Save draft order</button>
        </form>
      </section>

      <section className="space-y-3">
        {orders.length === 0 ? <p className="intuit-card text-sm text-[var(--intuit-muted)]">No purchase order is stored.</p> : null}
        {orders.map((order) => (
          <article key={order.id} className="intuit-card">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2>{order.reference} · {order.supplier_name}</h2>
              <p className="text-sm capitalize">{order.status} · GHS {order.total}</p>
            </div>
            <p className="mt-1 text-sm text-[var(--intuit-muted)]">{order.ordered_on}{order.note ? ` · ${order.note}` : ""}</p>
            <table className="mt-3">
              <thead><tr><th>Description</th><th className="num">Qty</th><th className="num">Price</th><th className="num">Amount</th></tr></thead>
              <tbody>
                {order.lines.map((line) => (
                  <tr key={`${order.id}-${line.description}`}>
                    <td>{line.description}</td>
                    <td className="num">{line.quantity}</td>
                    <td className="num">{line.unit_price}</td>
                    <td className="num">{line.amount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-3 flex flex-wrap gap-2">
              {order.status === "draft" ? <button type="button" className="rounded-full border border-[#d4d7dd] px-3 py-1 text-sm" disabled={pending} onClick={() => void run(`/api/v1/procurement/orders/${order.id}/`, { status: "ordered" })}>Mark ordered</button> : null}
              {order.status === "ordered" ? <button type="button" className="rounded-full border border-[#d4d7dd] px-3 py-1 text-sm" disabled={pending} onClick={() => void run(`/api/v1/procurement/orders/${order.id}/`, { status: "received" })}>Mark received</button> : null}
              {order.status === "draft" || order.status === "ordered" ? <button type="button" className="rounded-full border border-[#d4d7dd] px-3 py-1 text-sm" disabled={pending} onClick={() => void run(`/api/v1/procurement/orders/${order.id}/`, { status: "cancelled" })}>Cancel</button> : null}
            </div>
            {order.status === "received" && !order.bill ? (
              <form className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end" onSubmit={(event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                void run("/api/v1/procurement/bills/", { order_id: order.id, reference: form.get("reference"), bill_date: form.get("bill_date") });
              }}>
                <label className="text-sm font-medium">Bill reference<input className={control} name="reference" required /></label>
                <label className="text-sm font-medium">Bill date<input className={control} name="bill_date" type="date" defaultValue={today} required /></label>
                <button type="submit" disabled={pending} className="rounded-full bg-[#2ca01c] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">Post bill</button>
              </form>
            ) : null}
            {order.bill ? (
              <div className="mt-3 text-sm">
                <p>Bill {order.bill.reference} on {order.bill.bill_date}. Open balance GHS {order.bill.outstanding}.</p>
                <ul className="mt-1">{order.bill.payments.map((payment) => <li key={payment.reference}>{payment.paid_on} · {payment.reference} · GHS {payment.amount}</li>)}</ul>
                {Number(order.bill.outstanding) > 0 ? (
                  <form className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end" onSubmit={(event) => {
                    event.preventDefault();
                    const form = new FormData(event.currentTarget);
                    void run(`/api/v1/procurement/bills/${order.bill?.id}/pay/`, { amount: form.get("amount"), paid_on: form.get("paid_on"), reference: form.get("reference") });
                  }}>
                    <label className="text-sm font-medium">Amount<input className={control} name="amount" inputMode="decimal" required /></label>
                    <label className="text-sm font-medium">Date<input className={control} name="paid_on" type="date" defaultValue={today} required /></label>
                    <label className="text-sm font-medium">Payment reference<input className={control} name="reference" required /></label>
                    <button type="submit" disabled={pending} className="rounded-full bg-[#2ca01c] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">Pay from book cash</button>
                  </form>
                ) : null}
              </div>
            ) : null}
          </article>
        ))}
      </section>
    </div>
  );
}
