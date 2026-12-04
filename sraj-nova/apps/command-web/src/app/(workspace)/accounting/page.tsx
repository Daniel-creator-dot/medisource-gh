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

type Line = { code: string; name: string; balance: string };
type Position = {
  basis: string;
  assets: string;
  liabilities: string;
  equity: string;
  income: string;
  expenses: string;
  operating_profit_reason: string;
  sections: Record<string, Line[]>;
};

const buckets = ["current", "8 to 30 days", "over 30 days"] as const;

function cedis(rows: { outstanding: string }[]) {
  return rows.reduce((sum, row) => sum + Number(row.outstanding), 0).toFixed(2);
}

function naturalBalance(row: { account_type: string; debit: string; credit: string }) {
  const debit = Number(row.debit);
  const credit = Number(row.credit);
  const creditNormal = row.account_type === "liability" || row.account_type === "equity" || row.account_type === "income";
  return (creditNormal ? credit - debit : debit - credit).toFixed(2);
}

function Lines({ rows, totalLabel, total }: { rows: Line[]; totalLabel: string; total: string }) {
  return (
    <table>
      <tbody>
        {rows.length === 0 ? <tr><td>Nothing posted</td><td className="num">0.00</td></tr> : rows.map((row) => (
          <tr key={row.code}><td className="pl-4">{row.name}</td><td className="num">{row.balance}</td></tr>
        ))}
        <tr><td className="font-semibold">{totalLabel}</td><td className="num font-semibold">{total}</td></tr>
      </tbody>
    </table>
  );
}

export default async function AccountingPage() {
  const [result, positionResult] = await Promise.all([
    apiGet<Books>("/accounting/"),
    apiGet<Position>("/accounting/position/"),
  ]);
  const books = result.data;
  const position = positionResult.data;
  if (result.status === 403 || !books || !position) {
    return (
      <div className="intuit">
        <h1>Reports</h1>
        <p className="mt-3">{result.message || positionResult.message || "The books are limited to agency staff."}</p>
      </div>
    );
  }
  const customers = [...new Set(books.aging.map((row) => row.client_name))];
  const balanceFor = Object.fromEntries(books.trial_balance.rows.map((row) => [row.code, naturalBalance(row)]));
  return (
    <div className="intuit">
      <header className="intuit-top">
        <div>
          <p className="intuit-kicker">Accounting</p>
          <h1 className="mt-1">Reports</h1>
          <p className="mt-1 max-w-3xl text-sm text-[var(--intuit-muted)]">{books.note} {position.basis}</p>
        </div>
        <MoneyNav current="reports" books />
      </header>
      <div className="intuit-reports">
        <nav className="intuit-index" aria-label="Reports">
          <a href="/accounting/ledger">Account ledgers</a>
          <a href="/procurement">Procurement</a>
          <a href="#profit-and-loss">Profit and loss</a>
          <a href="#balance-sheet">Balance sheet</a>
          <a href="#aging">Accounts receivable aging</a>
          <a href="#trial-balance">Trial balance</a>
          <a href="#accounts">Chart of accounts</a>
          <a href="#receive-payment">Receive payment</a>
          <a href="#accountant">Accountant tools</a>
        </nav>
        <div className="space-y-4">
          <section id="profit-and-loss" className="intuit-card">
            <h2>Profit and loss</h2>
            <p className="mt-1 text-sm text-[var(--intuit-muted)]">Posted journals only. Accrual basis. Wage cost is not in expenses.</p>
            <h3 className="mt-4 text-sm font-semibold">Income</h3>
            <Lines rows={position.sections.income ?? []} totalLabel="Total income" total={position.income} />
            <h3 className="mt-4 text-sm font-semibold">Expenses</h3>
            <Lines rows={position.sections.expense ?? []} totalLabel="Total expenses" total={position.expenses} />
            <div className="mt-3 flex justify-between gap-3 border-t border-[#eceef1] pt-3 text-sm font-semibold">
              <span>Net income</span>
              <span>Not calculated</span>
            </div>
            <p className="mt-2 text-sm text-[var(--intuit-muted)]">{position.operating_profit_reason}</p>
          </section>

          <section id="balance-sheet" className="intuit-card">
            <h2>Balance sheet</h2>
            <p className="mt-1 text-sm text-[var(--intuit-muted)]">Posted journals only.</p>
            <h3 className="mt-4 text-sm font-semibold">Assets</h3>
            <Lines rows={position.sections.asset ?? []} totalLabel="Total assets" total={position.assets} />
            <h3 className="mt-4 text-sm font-semibold">Liabilities</h3>
            <Lines rows={position.sections.liability ?? []} totalLabel="Total liabilities" total={position.liabilities} />
            <h3 className="mt-4 text-sm font-semibold">Equity</h3>
            <Lines rows={position.sections.equity ?? []} totalLabel="Total equity" total={position.equity} />
          </section>

          <section id="aging" className="intuit-card">
            <h2>Accounts receivable aging</h2>
            <p className="mt-1 text-sm text-[var(--intuit-muted)]">Open balances counted from the week the invoice covers.</p>
            <table className="mt-3">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th className="num">Current</th>
                  <th className="num">8–30</th>
                  <th className="num">Over 30</th>
                  <th className="num">Total</th>
                </tr>
              </thead>
              <tbody>
                {customers.length === 0 ? (
                  <tr><td colSpan={5}>No customer owes a balance.</td></tr>
                ) : customers.map((name) => {
                  const rows = books.aging.filter((row) => row.client_name === name);
                  return (
                    <tr key={name}>
                      <td>{name}</td>
                      {buckets.map((bucket) => <td key={bucket} className="num">{cedis(rows.filter((row) => row.bucket === bucket))}</td>)}
                      <td className="num">{cedis(rows)}</td>
                    </tr>
                  );
                })}
                <tr>
                  <td className="font-semibold">Total</td>
                  {buckets.map((bucket) => <td key={bucket} className="num font-semibold">{cedis(books.aging.filter((row) => row.bucket === bucket))}</td>)}
                  <td className="num font-semibold">{cedis(books.aging)}</td>
                </tr>
              </tbody>
            </table>
          </section>

          <section id="trial-balance" className="intuit-card">
            <h2>Trial balance</h2>
            <p className="mt-1 text-sm">{books.trial_balance.balanced ? "Debits equal credits." : "The trial balance is out of balance."} Draft journals are left out.</p>
            <table className="mt-3">
              <thead><tr><th>Account</th><th className="num">Debit</th><th className="num">Credit</th></tr></thead>
              <tbody>
                {books.trial_balance.rows.map((row) => (
                  <tr key={row.code}><td>{row.name}</td><td className="num">{row.debit}</td><td className="num">{row.credit}</td></tr>
                ))}
                <tr>
                  <td className="font-semibold">Total</td>
                  <td className="num font-semibold">{books.trial_balance.total_debit}</td>
                  <td className="num font-semibold">{books.trial_balance.total_credit}</td>
                </tr>
              </tbody>
            </table>
          </section>

          <section id="accounts" className="intuit-card">
            <h2>Chart of accounts</h2>
            <p className="mt-1 text-sm text-[var(--intuit-muted)]">Balance is the posted amount on the normal side of the account.</p>
            <table className="mt-3">
              <thead><tr><th>Name</th><th>Type</th><th className="num">Balance</th></tr></thead>
              <tbody>
                {books.accounts.map((account) => (
                  <tr key={account.code}>
                    <td><a href={`/accounting/ledger#${account.code}`}>{account.code} {account.name}</a></td>
                    <td className="capitalize">{account.account_type}</td>
                    <td className="num">{balanceFor[account.code] ?? "0.00"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section id="receive-payment" className="intuit-card">
            <h2>Receive payment</h2>
            <p className="mt-1 text-sm text-[var(--intuit-muted)]">Apply book cash to an open invoice. This does not confirm a bank deposit.</p>
            <div className="intuit-action mt-3"><RecordReceipt invoices={books.open_invoices} /></div>
            <ul className="mt-4 space-y-1 text-sm">
              {books.receipts.length === 0 ? <li className="text-[var(--intuit-muted)]">No payment is stored.</li> : books.receipts.map((receipt) => (
                <li key={receipt.reference}>{receipt.received_on} · {receipt.client_name} · {receipt.reference} · GHS {receipt.amount}</li>
              ))}
            </ul>
          </section>

          <section id="accountant" className="intuit-card">
            <h2>Accountant tools</h2>
            <p className="mt-1 text-sm text-[var(--intuit-muted)]">Post this week’s invoices, write a balanced journal, or close the period. A posted entry is reversed by a new entry, not edited.</p>
            <div className="intuit-action mt-3"><PostWeek /></div>
            <ManualJournal accounts={books.accounts} />
            <ul className="mt-4 space-y-3 text-sm">
              {books.journals.map((entry) => (
                <li key={entry.id} className="rounded-md bg-[#f4f5f8] px-3 py-2">
                  <p className="font-medium">{entry.entry_date} · {entry.memo} · {entry.status}{entry.reversal ? " · reversal" : ""}{entry.reversed ? " · reversed" : ""}</p>
                  <ul>{entry.lines.map((line) => <li key={`${entry.id}-${line.code}-${line.debit}-${line.credit}`}>{line.name}: debit {line.debit}, credit {line.credit}</li>)}</ul>
                  <JournalActions entry={entry} />
                </li>
              ))}
            </ul>
            <h3 className="mt-5 text-sm font-semibold">Close the books</h3>
            <p className="mt-1 text-sm text-[var(--intuit-muted)]">Closing stops new posts. Posted lines stay as they are.</p>
            <ul className="mt-3 space-y-2">{books.periods.map((period) => <PeriodControl key={period.id} period={period} />)}</ul>
          </section>
        </div>
      </div>
    </div>
  );
}
