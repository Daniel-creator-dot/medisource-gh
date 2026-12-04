import Link from "next/link";

import { apiGet } from "@/lib/api";

type Person = {
  id: string;
  agency_employee_number: string;
  first_name: string;
  last_name: string;
  status: string;
  is_demo: boolean;
  deployment: { client_name: string; position: string } | null;
};

export default async function EmployeesPage() {
  const [result, me] = await Promise.all([
    apiGet<Person[]>("/employees/"),
    apiGet<{ role: string }>("/auth/me/"),
  ]);
  const agency = me.data?.role === "agency_owner" || me.data?.role === "agency_operations" || me.data?.role === "agency_finance";
  return (
    <>
      <p className="text-sm font-semibold tracking-[0.16em] text-[var(--muted)]">PEOPLE</p>
      <h1 className="display mt-1 text-4xl font-bold">People</h1>
      <p className="mt-1 max-w-2xl text-sm text-[var(--muted)]">Open a person to see their plant, job, and pay rate. Pay stays with the agency and the worker.</p>
      {agency ? (
        <p className="mt-3 flex flex-wrap gap-3 text-sm font-semibold">
          <Link className="text-[var(--blue)]" href="/hr">Add a person</Link>
          <Link className="text-[var(--blue)]" href="/recruitment">Review applications</Link>
        </p>
      ) : null}
      {result.status === 403 ? <p className="mt-3">{result.message}</p> : null}
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {(result.data ?? []).map((person) => (
          <Link key={person.id} href={`/employees/${person.id}`} className="panel block p-4">
            <p className="text-xs font-semibold tracking-[0.14em] text-[var(--orange)]">{person.agency_employee_number}</p>
            <h2 className="display mt-1 text-3xl font-bold">{person.first_name} {person.last_name}</h2>
            <p className="mt-2 text-sm capitalize text-[var(--muted)]">{person.status}{person.is_demo ? " · sample record" : ""}</p>
            <p className="mt-3 text-sm">{person.deployment ? `${person.deployment.position} · ${person.deployment.client_name}` : "No current factory deployment"}</p>
          </Link>
        ))}
      </div>
    </>
  );
}
