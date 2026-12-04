import { MoneyNav } from "@/components/money-nav";
import { apiGet } from "@/lib/api";

type LedgerLine = { date: string; memo: string; debit: string; credit: string; balance: string };
type LedgerAccount = { code: string; name: string; account_type: string; balance: string; lines: LedgerLine[] };
type Ledgers = { basis: string; accounts: LedgerAccount[] };

export default async function LedgerPage() {
  const result = await apiGet<Ledgers>("/accounting/ledgers/");
  const books = result.data;
  if (result.status === 403 || !books) {
    return (
      <div className="intuit">
        <h1>Account ledgers</h1>
        <p className="mt-3">{result.message || "The ledgers are limited to agency staff."}</p>
      </div>
    );
  }
  return (
    <div className="intuit">
      <header className="intuit-top">
        <div>
          <p className="intuit-kicker">Accounting</p>
          <h1 className="mt-1">Account ledgers</h1>
          <p className="mt-1 max-w-3xl text-sm text-[var(--intuit-muted)]">{books.basis} Open an account to see every posted debit and credit, not only the closing balance.</p>
        </div>
        <MoneyNav current="ledger" books />
      </header>
      <div className="space-y-4">
        {books.accounts.map((account) => (
          <section key={account.code} id={account.code} className="intuit-card">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <h2>{account.code} {account.name}</h2>
              <p className="text-sm capitalize text-[var(--intuit-muted)]">{account.account_type} · balance {account.balance}</p>
            </div>
            <table className="mt-3">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Memo</th>
                  <th className="num">Debit</th>
                  <th className="num">Credit</th>
                  <th className="num">Balance</th>
                </tr>
              </thead>
              <tbody>
                {account.lines.length === 0 ? (
                  <tr><td colSpan={5}>No posted line is stored on this account.</td></tr>
                ) : account.lines.map((line, index) => (
                  <tr key={`${account.code}-${line.date}-${index}`}>
                    <td>{line.date}</td>
                    <td>{line.memo}</td>
                    <td className="num">{line.debit}</td>
                    <td className="num">{line.credit}</td>
                    <td className="num">{line.balance}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ))}
      </div>
    </div>
  );
}
