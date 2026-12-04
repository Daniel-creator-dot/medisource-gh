import Link from "next/link";

import { ApplyForm } from "@/components/apply-form";
import { CampaignApply } from "@/components/campaign-apply";
import { Mark } from "@/components/mark";

type Department = { id: string; name: string };
type Site = { id: string; client_id: string; client_name: string; name: string; city: string; departments: Department[] };
type Position = { id: string; client_id: string; title: string; skill: string };
type ClosedTeam = { team: string; shift: string; titles: string[]; roles?: { id: string; title: string }[] };
type Campaign = {
  id?: string;
  name: string;
  employer: string;
  unit: string;
  location: string;
  requirements: string;
  closes_on: string;
  closed: boolean;
  teams: ClosedTeam[];
};

type Roles = { sites: Site[]; positions: Position[]; campaigns?: Campaign[]; closed_campaigns?: Campaign[] };

async function roles(): Promise<Roles> {
  const api = process.env.API_URL || "http://127.0.0.1:8010";
  try {
    const response = await fetch(`${api}/api/v1/careers/roles/`, { cache: "no-store" });
    if (!response.ok) return { sites: [], positions: [], campaigns: [] };
    const body = (await response.json()) as { data?: Roles };
    return body.data ?? { sites: [], positions: [], campaigns: [] };
  } catch {
    return { sites: [], positions: [], campaigns: [] };
  }
}

function deadline(iso: string) {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${iso}T00:00:00Z`),
  );
}

export default async function ApplyPage() {
  const open = await roles();
  const campaigns = open.campaigns ?? open.closed_campaigns ?? [];
  const accepting = campaigns.some((campaign) => !campaign.closed);
  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <Mark />
      <p className="mt-8 text-sm font-semibold tracking-[0.14em] text-[var(--muted)]">CAREERS</p>
      <h1 className="display mt-2 text-4xl font-bold">{accepting ? "Register for work" : "Factory recruitment is closed"}</h1>
      {campaigns.map((campaign) => (
        <section key={campaign.id ?? campaign.name} className="panel mt-6 p-5">
          <p className={`text-sm font-semibold ${campaign.closed ? "text-red-700" : "text-green-700"}`}>
            {campaign.closed ? "Closed. Applications are not accepted." : `Open until ${deadline(campaign.closes_on)}.`}
          </p>
          <h2 className="mt-1 text-2xl font-bold">{campaign.employer}{campaign.unit ? ` · ${campaign.unit}` : ""}</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            {campaign.name}. Deadline {deadline(campaign.closes_on)}. The notice named {campaign.location}.
          </p>
          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            {campaign.teams.map((team) => (
              <div key={`${team.team}-${team.shift}`}>
                <h3 className="text-sm font-semibold">{team.team}{team.shift ? ` · ${team.shift}` : ""}</h3>
                <ul className="mt-2 space-y-1 text-sm">
                  {team.titles.map((title) => <li key={title}>{title}</li>)}
                </ul>
              </div>
            ))}
          </div>
          {campaign.requirements ? (
            <ul className="mt-4 space-y-1 text-sm text-[var(--muted)]">
              {campaign.requirements.split("\n").filter(Boolean).map((line) => <li key={line}>{line}</li>)}
            </ul>
          ) : null}
          {campaign.closed ? null : (
            <CampaignApply
              roles={campaign.teams.flatMap((team) => (team.roles ?? []).map((role) => ({
                id: role.id,
                title: role.title,
                label: `${role.title} · ${team.team}${team.shift ? ` · ${team.shift}` : ""}`,
              })))}
            />
          )}
        </section>
      ))}
      <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_1fr] lg:items-start">
        <section>
          <h2 className="text-2xl font-bold">Other plants</h2>
          <p className="mt-3 max-w-md text-sm text-[var(--muted)]">
            A CV can still be sent for a plant that is listed here. The agency screens it and hires onto a department only if there is a place. This form does not create a sign-in.
          </p>
          <p className="mt-6 text-sm"><Link className="font-semibold text-[var(--blue)]" href="/">Already on staff? Sign in</Link></p>
        </section>
        <section className="panel p-5">
          <ApplyForm sites={open.sites} positions={open.positions} />
        </section>
      </div>
    </main>
  );
}
