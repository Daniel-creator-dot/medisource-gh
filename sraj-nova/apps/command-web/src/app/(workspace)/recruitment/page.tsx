import { CampaignDeadline } from "@/components/campaign-deadline";
import { RecruitmentDesk } from "@/components/placement-form";
import { apiGet } from "@/lib/api";

type ClosedTeam = { team: string; shift: string; titles: string[] };
type Campaign = {
  id: string;
  name: string;
  employer: string;
  unit: string;
  location: string;
  closes_on: string;
  closed: boolean;
  teams: ClosedTeam[];
};
type Roles = { campaigns?: Campaign[] };

type Applicant = {
  id: string;
  first_name: string;
  last_name: string;
  phone: string;
  email: string;
  skill: string;
  has_cv: boolean;
  cv_filename: string;
  status: string;
  note: string;
  is_demo: boolean;
  site_name: string;
  department: string;
  position: string;
  employee_number: string | null;
};

export default async function RecruitmentPage() {
  const [result, roles] = await Promise.all([apiGet<Applicant[]>("/hr/applicants/"), apiGet<Roles>("/careers/roles/")]);
  const campaigns = roles.data?.campaigns ?? [];
  return (
    <>
      <p className="text-sm font-semibold tracking-[0.14em] text-[var(--muted)]">RECRUITMENT</p>
      <h1 className="display mt-1 text-4xl font-bold">Recruitment portal</h1>
      <p className="mt-2 max-w-3xl text-sm text-[var(--muted)]">Set a deadline to open a notice through that date. Close it to stop applications immediately. A past date cannot be turned back on; pick a new date to reactivate. Hiring asks for the hourly rate. It does not calculate tax or create a sign-in.</p>
      <p className="mt-2 text-sm"><a className="font-semibold text-[var(--blue)]" href="/apply">Open the public registration portal</a></p>
      {campaigns.map((campaign) => (
        <section key={campaign.id} className="panel mt-5 p-5">
          <p className={`text-sm font-semibold ${campaign.closed ? "text-red-700" : "text-green-700"}`}>
            {campaign.closed ? `Closed. Deadline on record: ${campaign.closes_on}.` : `Open through ${campaign.closes_on}.`}
          </p>
          <h2 className="mt-1 text-xl font-bold">{campaign.employer}{campaign.unit ? ` · ${campaign.unit}` : ""}</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">{campaign.name}. {campaign.location}.</p>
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
          <CampaignDeadline campaignId={campaign.id} closed={campaign.closed} />
        </section>
      ))}
      {result.status === 403 ? <p className="mt-3">{result.message}</p> : <div className="mt-5"><RecruitmentDesk applicants={result.data ?? []} /></div>}
    </>
  );
}
