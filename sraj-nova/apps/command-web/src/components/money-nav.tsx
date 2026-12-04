import Link from "next/link";

export function MoneyNav({ current, books }: { current: "home" | "ledger" | "payroll" | "procurement" | "reports"; books: boolean }) {
  return (
    <nav className="intuit-nav" aria-label="Accounting">
      <Link href="/finance" data-active={current === "home" ? "true" : "false"}>Business at a glance</Link>
      {books ? <Link href="/accounting/ledger" data-active={current === "ledger" ? "true" : "false"}>Ledgers</Link> : null}
      {books ? <Link href="/payroll" data-active={current === "payroll" ? "true" : "false"}>Payroll</Link> : null}
      {books ? <Link href="/procurement" data-active={current === "procurement" ? "true" : "false"}>Procurement</Link> : null}
      {books ? <Link href="/accounting" data-active={current === "reports" ? "true" : "false"}>Reports</Link> : null}
    </nav>
  );
}
