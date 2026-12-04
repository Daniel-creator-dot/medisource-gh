import Link from "next/link";

export function MoneyNav({ current, books }: { current: "home" | "reports"; books: boolean }) {
  return (
    <nav className="intuit-nav" aria-label="Accounting">
      <Link href="/finance" data-active={current === "home" ? "true" : "false"}>Business at a glance</Link>
      {books ? <Link href="/accounting" data-active={current === "reports" ? "true" : "false"}>Reports</Link> : null}
    </nav>
  );
}
