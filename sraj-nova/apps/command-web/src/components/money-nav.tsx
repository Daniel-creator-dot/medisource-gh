import Link from "next/link";

export function MoneyNav({ current, books }: { current: "week" | "books"; books: boolean }) {
  return (
    <nav className="section-nav" aria-label="Money">
      <Link href="/finance" data-active={current === "week" ? "true" : "false"}>This week</Link>
      {books ? <Link href="/accounting" data-active={current === "books" ? "true" : "false"}>Books</Link> : null}
    </nav>
  );
}
