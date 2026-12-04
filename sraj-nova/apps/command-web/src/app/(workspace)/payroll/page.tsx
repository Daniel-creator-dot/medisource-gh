import { MoneyNav } from "@/components/money-nav";
import { RollPayroll } from "@/components/roll-payroll";
import { apiGet } from "@/lib/api";

type Day = { date: string; hours: string; state: string; gross: string };
type Line = {
  employee_number: string;
  employee_name: string;
  client_name: string;
  site_name: string;
  department: string;
  position: string;
  legal_employer: string;
  hourly_rate: string;
  hours: string;
  gross: string;
  share: string;
  shifts: number;
  on_duty: number;
  present: number;
  late: number;
  absent: number;
  absent_hours: string;
  absent_gross: string;
  days: Day[];
};
type Bucket = { name: string; people: number; hours: string; gross: string; share: string };
type Idle = { employee_number: string; employee_name: string; client_name: string; department: string };
type Payroll = {
  week_start: string;
  week_end: string;
  status: string;
  currency: string;
  employees: number;
  hours: string;
  gross: string;
  net_pay: null;
  statutory: null;
  invoice_employment_cost: string;
  tied_to_invoices: boolean;
  absent_hours: string;
  absent_gross: string;
  lines: Line[];
  by_plant: Bucket[];
  by_department: Bucket[];
  by_employer: Bucket[];
  not_scheduled: Idle[];
  missing_rate: { employee_number: string; employee_name: string }[];
  basis: string;
};

function Share({ value }: { value: string }) {
  const width = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div className="mt-1 h-1.5 w-24 rounded bg-[#e6e9ee]">
      <div className="h-1.5 rounded bg-[#2ca01c]" style={{ width: `${width}%` }} />
    </div>
  );
}

function Breakdown({ title, rows }: { title: string; rows: Bucket[] }) {
  return (
    <section className="intuit-card">
      <h2>{title}</h2>
      <table className="mt-3">
        <thead><tr><th>Name</th><th className="num">People</th><th className="num">Hours</th><th className="num">Gross</th><th className="num">Share</th></tr></thead>
        <tbody>
          {rows.length === 0 ? <tr><td colSpan={5}>Nothing is stored for this week.</td></tr> : rows.map((row) => (
            <tr key={row.name}>
              <td>{row.name}<Share value={row.share} /></td>
              <td className="num">{row.people}</td>
              <td className="num">{row.hours}</td>
              <td className="num">{row.gross}</td>
              <td className="num">{row.share}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

export default async function PayrollPage() {
  const [result, me] = await Promise.all([
    apiGet<Payroll>("/payroll/"),
    apiGet<{ role: string }>("/auth/me/"),
  ]);
  const data = result.data;
  const agency = me.data?.role === "agency_owner" || me.data?.role === "agency_operations" || me.data?.role === "agency_finance";
  if (result.status === 403 || !data) {
    return (
      <div className="intuit">
        <h1>Payroll</h1>
        <p className="mt-3">{result.message || "Payroll is not available for this sign-in."}</p>
      </div>
    );
  }
  return (
    <div className="intuit">
      <header className="intuit-top">
        <div>
          <p className="intuit-kicker">Accounting</p>
          <h1 className="mt-1">Payroll</h1>
          <p className="mt-1 max-w-3xl text-sm text-[var(--intuit-muted)]">
            Week {data.week_start} to {data.week_end}. {data.status === "rolled" ? "This register is stored." : "This is a preview. Rolling stores it."}
          </p>
        </div>
        <MoneyNav current="payroll" books={agency} />
      </header>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-3xl text-sm text-[var(--intuit-muted)]">{data.basis}</p>
        {agency ? <RollPayroll week={data.week_start} rolled={data.status === "rolled"} /> : null}
      </div>
      <div className="grid gap-3 sm:grid-cols-4">
        <section className="intuit-card"><h2>People</h2><p className="intuit-amount">{data.employees}</p></section>
        <section className="intuit-card"><h2>Hours</h2><p className="intuit-amount">{data.hours}</p></section>
        <section className="intuit-card"><h2>Gross</h2><p className="intuit-amount">{data.currency} {data.gross}</p></section>
        <section className="intuit-card"><h2>Net pay</h2><p className="intuit-amount">Not calculated</p><p className="mt-1 text-sm text-[var(--intuit-muted)]">No PAYE or pension figure is stored.</p></section>
      </div>
      <section className="intuit-card mt-4">
        <h2>Tied to the invoices</h2>
        <p className="mt-2 text-sm">
          Employee gross {data.currency} {data.gross}. Invoice employment cost {data.currency} {data.invoice_employment_cost}.
          {data.tied_to_invoices ? " They match." : " They do not match. The invoice may have been posted before a shift changed, or this sign-in does not see every company."}
        </p>
        <p className="mt-2 text-sm">Scheduled hours marked absent still sit in the gross: {data.absent_hours} hours, {data.currency} {data.absent_gross}. Attendance does not reduce the rate.</p>
      </section>
      <section className="intuit-card mt-4">
        <h2>Each worker</h2>
        <div className="mt-3 overflow-x-auto">
          <table>
            <thead>
              <tr>
                <th>Worker</th>
                <th>Place</th>
                <th>Employer</th>
                <th className="num">Rate</th>
                <th className="num">Hours</th>
                <th className="num">Gross</th>
                <th>Attendance</th>
              </tr>
            </thead>
            <tbody>
              {data.lines.length === 0 ? <tr><td colSpan={7}>No paid shift is stored this week.</td></tr> : data.lines.map((line) => (
                <tr key={`${line.employee_number}-${line.site_name}-${line.position}`}>
                  <td>
                    <p className="font-medium">{line.employee_name}</p>
                    <p className="text-sm text-[var(--intuit-muted)]">{line.employee_number} · {line.share}% of the week</p>
                    <Share value={line.share} />
                  </td>
                  <td>
                    <p>{line.client_name}</p>
                    <p className="text-sm text-[var(--intuit-muted)]">{line.site_name} · {line.department} · {line.position}</p>
                    <ul className="mt-1 text-sm text-[var(--intuit-muted)]">
                      {line.days.map((day) => <li key={`${line.employee_number}-${day.date}`}>{day.date} · {day.state} · {day.hours} h · {day.gross}</li>)}
                    </ul>
                  </td>
                  <td>{line.legal_employer}</td>
                  <td className="num">{line.hourly_rate}</td>
                  <td className="num">{line.hours}</td>
                  <td className="num">{line.gross}</td>
                  <td className="text-sm">{line.on_duty} on duty · {line.present} present · {line.late} late · {line.absent} absent</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <Breakdown title="By plant" rows={data.by_plant} />
        <Breakdown title="By department" rows={data.by_department} />
        <Breakdown title="By legal employer" rows={data.by_employer} />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="intuit-card">
          <h2>Deployed, not on this roll</h2>
          <ul className="mt-3 space-y-1 text-sm">
            {data.not_scheduled.length === 0 ? <li className="text-[var(--intuit-muted)]">Everyone currently deployed has a paid shift this week.</li> : data.not_scheduled.map((person) => (
              <li key={person.employee_number}>{person.employee_number} {person.employee_name} · {person.department} · {person.client_name}</li>
            ))}
          </ul>
        </section>
        <section className="intuit-card">
          <h2>On a shift with no rate</h2>
          <ul className="mt-3 space-y-1 text-sm">
            {data.missing_rate.length === 0 ? <li className="text-[var(--intuit-muted)]">Every scheduled worker has an hourly rate.</li> : data.missing_rate.map((person) => (
              <li key={person.employee_number}>{person.employee_number} {person.employee_name}</li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
