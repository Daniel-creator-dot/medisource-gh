import Link from "next/link";

import { ApplyForm } from "@/components/apply-form";
import { Mark } from "@/components/mark";

type Department = { id: string; name: string };
type Site = { id: string; client_id: string; client_name: string; name: string; city: string; departments: Department[] };
type Position = { id: string; client_id: string; title: string; skill: string };

async function roles(): Promise<{ sites: Site[]; positions: Position[] }> {
  const api = process.env.API_URL || "http://127.0.0.1:8010";
  try {
    const response = await fetch(`${api}/api/v1/careers/roles/`, { cache: "no-store" });
    if (!response.ok) return { sites: [], positions: [] };
    const body = (await response.json()) as { data?: { sites: Site[]; positions: Position[] } };
    return body.data ?? { sites: [], positions: [] };
  } catch {
    return { sites: [], positions: [] };
  }
}

export default async function ApplyPage() {
  const open = await roles();
  return (
    <main className="mx-auto grid min-h-screen max-w-5xl gap-8 px-6 py-10 lg:grid-cols-[1fr_1fr] lg:items-start">
      <section>
        <Mark />
        <p className="mt-8 text-sm font-semibold tracking-[0.14em] text-[var(--muted)]">CAREERS</p>
        <h1 className="display mt-2 text-4xl font-bold">Register for work</h1>
        <p className="mt-3 max-w-md text-sm text-[var(--muted)]">
          Send your name and a CV. The agency screens the application, then hires you onto a department if there is a place. You do not get a sign-in until someone on the agency staff hires you.
        </p>
        <p className="mt-6 text-sm"><Link className="font-semibold text-[var(--blue)]" href="/">Already on staff? Sign in</Link></p>
      </section>
      <section className="panel p-5">
        <ApplyForm sites={open.sites} positions={open.positions} />
      </section>
    </main>
  );
}
