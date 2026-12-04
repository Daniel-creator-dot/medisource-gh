"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

const pages = [
  ["today", "/command"],
  ["task", "/work"],
  ["shift", "/floor"],
  ["plant", "/departments"],
  ["department", "/departments"],
  ["post", "/deployment"],
  ["people", "/employees"],
  ["hire", "/recruitment"],
  ["money", "/finance"],
  ["account", "/accounting/ledger"],
  ["ledger", "/accounting/ledger"],
  ["payroll", "/payroll"],
  ["wage", "/payroll"],
  ["procurement", "/procurement"],
  ["purchase", "/procurement"],
  ["supplier", "/procurement"],
  ["report", "/accounting"],
  ["invoice", "/finance"],
  ["book", "/accounting"],
  ["client", "/clients"],
  ["company", "/clients"],
  ["setting", "/settings"],
  ["role", "/access"],
  ["tax", "/settings/tax"],
] as const;

export function WorkspaceSearch() {
  const router = useRouter();
  const [query, setQuery] = useState("");

  return (
    <form
      className="search"
      onSubmit={(event) => {
        event.preventDefault();
        const needle = query.trim().toLowerCase();
        const match = pages.find(([label]) => label.includes(needle) || needle.includes(label));
        if (match) router.push(match[1]);
      }}
    >
      <Search aria-hidden="true" size={16} />
      <label className="sr-only" htmlFor="workspace-search">Search pages</label>
      <input id="workspace-search" placeholder="Today, plants, people, money" value={query} onChange={(event) => setQuery(event.target.value)} />
    </form>
  );
}
