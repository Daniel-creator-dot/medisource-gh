import Link from "next/link";

import { MoneyNav } from "@/components/money-nav";
import { RebuildWorksheet } from "@/components/rebuild-worksheet";
import { apiGet } from "@/lib/api";

type Finance = {
  week_start: string;
  currency: string;
  weekly_gross_payroll: string;
  agency_fee: string;
  outstanding_invoices: string;
  cash_available?: string;
  cash_note?: string;
  invoices: { client_name: string; employment_cost: string; agency_fee: string; total: string; outstanding: string; status: string; is_demo: boolean }[];
};

type Position = {
  income: string;
  expenses: string;
  recognized_fee_revenue: string;
  operating_profit_reason: string;
};

type Me = { role: string };

export default async function FinancePage() {
  const [result, me, positionResult] = await Promise.all([
    apiGet<Finance>("/finance/"),
    apiGet<Me>("/auth/me/"),
    apiGet<Position>("/accounting/position/"),
  ]);
  const data = result.data;
  const agency = me.data?.role === "agency_owner" || me.data?.role === "agency_operations" || me.data?.role === "agency_finance";
  const position = positionResult.data;
  if (result.status === 403 || !data) {
    return (
      <div className="intuit">
        <h1>Accounting</h1>
        <p className="mt-3">{result.message || "This account cannot open accounting."}</p>
      </div>
    );
  }
  const open = data.invoices.filter((invoice) => Number(invoice.outstanding) > 0);
  return (
    <div className="intuit">
      <header className="intuit-top">
        <div>
          <p className="intuit-kicker">Accounting</p>
          <h1 className="mt-1">Business at a glance</h1>
          <p className="mt-1 text-sm text-[var(--intuit-muted)]">Week starting {data.week_start}. Figures come from stored invoices and posted journals.</p>
        </div>
        <MoneyNav current="home" books={agency} />
      </header>
      {agency ? (
        <div className="intuit-create">
          <span className="intuit-action"><RebuildWorksheet /></span>
          <Link href="/payroll">Roll payroll</Link>
          <Link href="/accounting/ledger">Account ledgers</Link>
          <Link href="/procurement">Procurement</Link>
          <Link href="/accounting#receive-payment">Receive payment</Link>
          <Link href="/accounting#profit-and-loss">Profit and loss</Link>
          <Link href="/accounting#accounts">Chart of accounts</Link>
        </div>
      ) : null}
      <div className="intuit-grid">
        <div className="space-y-4">
          <section className="intuit-card">
            <h2>Get paid</h2>
            <p className="intuit-amount">{data.currency} {data.outstanding_invoices}</p>
            <p className="mt-1 text-sm text-[var(--intuit-muted)]">{open.length} open invoice{open.length === 1 ? "" : "s"} this week. A zero balance is paid in the books.</p>
            <table className="mt-3">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Status</th>
                  <th className="num">Total</th>
                  <th className="num">Balance</th>
                </tr>
              </thead>
              <tbody>
                {data.invoices.length === 0 ? (
                  <tr><td colSpan={4}>No invoice is stored for this week.</td></tr>
                ) : data.invoices.map((invoice) => {
                  const paid = Number(invoice.outstanding) <= 0;
                  return (
                    <tr key={invoice.client_name}>
                      <td>{invoice.client_name}{invoice.is_demo ? " · sample" : ""}</td>
                      <td><span className={paid ? "chip paid" : "chip open"}>{paid ? "Paid" : "Open"}</span></td>
                      <td className="num">{invoice.total}</td>
                      <td className="num">{invoice.outstanding}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>
          <section className="intuit-card">
            <h2>Needs attention</h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li className="rounded-md bg-[#f4f5f8] px-3 py-2">{open.length} customer{open.length === 1 ? "" : "s"} still {open.length === 1 ? "owes" : "owe"} a balance.</li>
              <li className="rounded-md bg-[#f4f5f8] px-3 py-2">Take-home pay is not calculated. PAYE, SSNIT, and tier 2 are not stored.</li>
              <li className="rounded-md bg-[#f4f5f8] px-3 py-2">Gross wages this week are {data.currency} {data.weekly_gross_payroll}. They are not an expense until a wage payment is posted.</li>
            </ul>
          </section>
        </div>
        <div className="space-y-4">
          <section className="intuit-card">
            <h2>Cash</h2>
            <p className="intuit-amount">{data.cash_available ? `${data.currency} ${data.cash_available}` : "Not in this sign-in"}</p>
            <p className="mt-2 text-sm text-[var(--intuit-muted)]">Manual book balance. No bank or card is connected, so this is not a downloaded bank balance.</p>
            {data.cash_note ? <p className="mt-2 text-sm">{data.cash_note}</p> : null}
          </section>
          <section className="intuit-card">
            <h2>Profit and loss</h2>
            {position ? (
              <>
                <dl className="mt-3 space-y-2 text-sm">
                  <div className="flex justify-between gap-3"><dt>Income</dt><dd className="num">{data.currency} {position.income}</dd></div>
                  <div className="flex justify-between gap-3 text-[var(--intuit-muted)]"><dt>Fee revenue</dt><dd className="num">{position.recognized_fee_revenue}</dd></div>
                  <div className="flex justify-between gap-3"><dt>Expenses</dt><dd className="num">{data.currency} {position.expenses}</dd></div>
                  <div className="flex justify-between gap-3 border-t border-[#eceef1] pt-2 font-semibold"><dt>Net income</dt><dd>Not calculated</dd></div>
                </dl>
                <p className="mt-2 text-sm text-[var(--intuit-muted)]">{position.operating_profit_reason}</p>
                <Link className="mt-3 inline-flex text-sm font-semibold text-[#0e7a12]" href="/accounting#profit-and-loss">View the full report</Link>
              </>
            ) : (
              <>
                <p className="mt-3 text-sm">Fee billed this week {data.currency} {data.agency_fee}. The posted profit and loss stays with the agency books.</p>
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
