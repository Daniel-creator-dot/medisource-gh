import { JournalActions, PeriodControl } from "@/components/journal-actions";
import { ManualJournal } from "@/components/manual-journal";
import { MoneyNav } from "@/components/money-nav";
import { PostWeek } from "@/components/post-week";
import { RecordReceipt } from "@/components/record-receipt";
import { apiGet } from "@/lib/api";

type Books = {
  note: string;
  accounts: { code: string; name: string; account_type: string; group: string | null }[];
  periods: { id: string; name: string; starts_on: string; ends_on: string; status: string }[];
  journals: { id: string; entry_date: string; memo: string; status: string; reversal: boolean; reversed: boolean; lines: { code: string; name: string; debit: string; credit: string }[] }[];
  trial_balance: { rows: { code: string; name: string; account_type: string; debit: string; credit: string }[]; total_debit: string; total_credit: string; balanced: boolean };
  aging: { invoice_id: string; client_name: string; week_start: string; outstanding: string; bucket: string }[];
  open_invoices: { id: string; client_name: string; outstanding: string; posted: boolean }[];
  receipts: { reference: string; client_name: string; amount: string; received_on: string }[];
};

type Position = {
  basis: string;
  assets: string;
  liabilities: string;
  equity: string;
  recognized_fee_revenue: string;
  expenses: string;
  operating_profit: null;
  operating_profit_reason: string;
  sections: Record<string, { code: string; name: string; balance: string }[]>;
};

const buckets = ["current", "8 to 30 days", "over 30 days"] as const;
const bucketLabel: Record<(typeof buckets)[number], string> = {
  current: "This week",
  "8 to 30 days": "8 to 30 days",
  "over 30 days": "Over 30 days",
};

const accountOrder = ["asset", "liability", "equity", "income", "expense"] as const;
const accountLabel: Record<string, string> = {
  asset: "Assets",
  liability: "Liabilities",
  equity: "Equity",
  income: "Income",
  expense: "Expenses",
};

function cedis(rows: { outstanding: string }[]) {
  const total = rows.reduce((sum, row) => sum + Number(row.outstanding), 0);
  return total.toFixed(2);
}

export default async function AccountingPage() {
  const [result, positionResult] = await Promise.all([
    apiGet<Books>("/accounting/"),
    apiGet<Position>("/accounting/position/"),
  ]);
  const books = result.data;
  const position = positionResult.data;
  if (result.status === 403 || !books) {
    return (
      <>
        <h1 className="display text-4xl font-bold">Books</h1>
        <p className="mt-3">{result.message || "The books are limited to agency staff."}</p>
      </>
    );
  }
  return (
    <>
      <p className="text-sm font-semibold tracking-[0.14em] text-[var(--muted)]">MONEY</p>
      <h1 className="display mt-1 text-4xl font-bold">Books</h1>
      <MoneyNav current="books" books />
      <p className="mt-4 max-w-3xl text-sm text-[var(--muted)]">{books.note} Fee revenue is posted. Wage cost is held as wages payable, not as an expense, so these books do not show a profit.</p>

      <section className="mt-4 grid gap-3 lg:grid-cols-3">
        <article className="panel p-4">
          <h2 className="font-semibold">1. Bill the client</h2>
          <p className="mt-2 text-sm text-[var(--muted)]">Debit accounts receivable for the invoice total. Credit wages payable for the wage cost. Credit agency fee revenue for the fee.</p>
        </article>
        <article className="panel p-4">
          <h2 className="font-semibold">2. Record a receipt</h2>
          <p className="mt-2 text-sm text-[var(--muted)]">Debit cash and credit accounts receivable. This updates the book balance. It does not move money at a bank.</p>
        </article>
        <article className="panel p-4">
          <h2 className="font-semibold">3. Read the reports</h2>
          <p className="mt-2 text-sm text-[var(--muted)]">Who owes you, then the trial balance. Profit, PAYE, and pension stay blank until those entries exist.</p>
        </article>
      </section>

      {position ? (
        <section className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <article className="metric"><p className="text-sm text-[var(--muted)]">Assets</p><strong>GHS {position.assets}</strong></article>
          <article className="metric"><p className="text-sm text-[var(--muted)]">Liabilities</p><strong>GHS {position.liabilities}</strong><p className="mt-2 text-sm text-[var(--muted)]">Includes wages payable. Wages have not been paid out.</p></article>
          <article className="metric"><p className="text-sm text-[var(--muted)]">Equity</p><strong>GHS {position.equity}</strong></article>
          <article className="metric"><p className="text-sm text-[var(--muted)]">Fee revenue posted</p><strong>GHS {position.recognized_fee_revenue}</strong></article>
          <article className="metric"><p className="text-sm text-[var(--muted)]">Expenses posted</p><strong>GHS {position.expenses}</strong></article>
          <article className="panel p-4"><p className="text-sm text-[var(--muted)]">Operating profit</p><p className="mt-2 text-sm">{position.operating_profit_reason}</p></article>
        </section>
      ) : null}

      <section className="panel mt-6 p-4">
        <h2 className="text-lg font-semibold">Who owes you</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">Open invoices by age, counted from the week the invoice covers.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {buckets.map((bucket) => {
            const rows = books.aging.filter((row) => row.bucket === bucket);
            return (
              <article key={bucket} className="rounded-2xl bg-[var(--canvas)] px-3 py-3">
                <p className="text-sm text-[var(--muted)]">{bucketLabel[bucket]}</p>
                <p className="display text-2xl font-bold">GHS {cedis(rows)}</p>
                <p className="text-sm text-[var(--muted)]">{rows.length} invoice{rows.length === 1 ? "" : "s"}</p>
              </article>
            );
          })}
        </div>
        <div className="sheet mt-4">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-[var(--line)] text-[var(--muted)]">
              <tr><th className="px-3 py-2">Client</th><th className="px-3 py-2">Week</th><th className="px-3 py-2">Age</th><th className="px-3 py-2">Outstanding</th></tr>
            </thead>
            <tbody>
              {books.aging.length === 0 ? (
                <tr><td className="px-3 py-3" colSpan={4}>No client owes a balance on a stored invoice.</td></tr>
              ) : books.aging.map((row) => (
                <tr key={row.invoice_id} className="border-b border-[var(--line)]">
                  <td className="px-3 py-2">{row.client_name}</td>
                  <td className="px-3 py-2">{row.week_start}</td>
                  <td className="px-3 py-2">{bucketLabel[row.bucket as (typeof buckets)[number]] ?? row.bucket}</td>
                  <td className="px-3 py-2">GHS {row.outstanding}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel mt-6 p-4">
        <h2 className="text-lg font-semibold">Record a receipt</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">Apply cash already in the books against an open invoice. The receipt does not confirm a bank or mobile-money payment.</p>
        <div className="mt-3"><RecordReceipt invoices={books.open_invoices} /></div>
        <ul className="mt-4 space-y-2 text-sm">
          {books.receipts.length === 0 ? <li className="text-[var(--muted)]">No receipt is stored.</li> : books.receipts.map((receipt) => (
            <li key={receipt.reference}>{receipt.received_on} · {receipt.reference} · {receipt.client_name} · GHS {receipt.amount}</li>
          ))}
        </ul>
      </section>

      <section className="panel mt-6 p-4">
        <h2 className="text-lg font-semibold">Trial balance</h2>
        <p className="mt-1 text-sm">{books.trial_balance.balanced ? "Debits equal credits. The ledger is in balance." : "The trial balance is out of balance."} Posted journals only. Draft lines are left out.</p>
        <div className="sheet mt-3">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-[var(--line)] text-[var(--muted)]"><tr><th className="px-3 py-2">Account</th><th className="px-3 py-2">Debit</th><th className="px-3 py-2">Credit</th></tr></thead>
            <tbody>
              {books.trial_balance.rows.map((row) => (
                <tr key={row.code} className="border-b border-[var(--line)]"><td className="px-3 py-2">{row.code} {row.name}</td><td className="px-3 py-2">{row.debit}</td><td className="px-3 py-2">{row.credit}</td></tr>
              ))}
              <tr><td className="px-3 py-2 font-semibold">Total</td><td className="px-3 py-2 font-semibold">{books.trial_balance.total_debit}</td><td className="px-3 py-2 font-semibold">{books.trial_balance.total_credit}</td></tr>
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel mt-6 p-4">
        <h2 className="text-lg font-semibold">Chart of accounts</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">Five accounts. There is no expense account and no tax account, because those amounts are not stored.</p>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {accountOrder.map((type) => {
            const accounts = books.accounts.filter((account) => account.account_type === type);
            if (accounts.length === 0) return null;
            return (
              <article key={type}>
                <h3 className="text-sm font-semibold text-[var(--muted)]">{accountLabel[type]}</h3>
                <ul className="mt-2 space-y-2 text-sm">
                  {accounts.map((account) => (
                    <li key={account.code} className="flex justify-between gap-3 rounded-xl bg-[var(--canvas)] px-3 py-2">
                      <span>{account.name}</span>
                      <span className="text-[var(--muted)]">{account.code}</span>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      </section>

      <section className="panel mt-6 p-4">
        <h2 className="text-lg font-semibold">Ledger entries</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">Post this week&apos;s invoices into the ledger, or write a balanced journal. A posted entry is not edited. Reversal writes a new entry.</p>
        <div className="mt-3"><PostWeek /></div>
        <ManualJournal accounts={books.accounts} />
        <ul className="mt-4 space-y-3 text-sm">
          {books.journals.map((entry) => (
            <li key={entry.id} className="rounded-xl bg-[var(--canvas)] px-3 py-2">
              <p className="font-medium">{entry.entry_date} · {entry.memo} · {entry.status}{entry.reversal ? " · reversal" : ""}{entry.reversed ? " · reversed" : ""}</p>
              <ul>{entry.lines.map((line) => <li key={`${entry.id}-${line.code}-${line.debit}-${line.credit}`}>{line.code} {line.name}: debit {line.debit}, credit {line.credit}</li>)}</ul>
              <JournalActions entry={entry} />
            </li>
          ))}
        </ul>
      </section>

      <section className="panel mt-6 p-4">
        <h2 className="text-lg font-semibold">Close the period</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">Closing stops new posts. It does not change posted lines.</p>
        <ul className="mt-3 space-y-2">{books.periods.map((period) => <PeriodControl key={period.id} period={period} />)}</ul>
      </section>
    </>
  );
}
