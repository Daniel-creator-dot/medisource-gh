import { MoneyNav } from "@/components/money-nav";
import { RebuildWorksheet } from "@/components/rebuild-worksheet";
import { apiGet } from "@/lib/api";

type Finance = {
  week_start: string;
  currency: string;
  weekly_gross_payroll: string;
  agency_fee: string;
  outstanding_invoices: string;
  estimated_net_payroll: string | null;
  statutory_liabilities: string | null;
  basis: string;
  cash_available?: string;
  cash_after_payroll?: string;
  cash_note?: string;
  invoices: { client_name: string; employment_cost: string; agency_fee: string; total: string; outstanding: string; status: string; is_demo: boolean }[];
  sites?: { client_name: string; site_name: string; city: string; hours: string; labor_cost: string; filled_shifts: number }[];
};

type Me = { role: string };

export default async function FinancePage() {
  const [result, me] = await Promise.all([apiGet<Finance>("/finance/"), apiGet<Me>("/auth/me/")]);
  const data = result.data;
  const agency = me.data?.role === "agency_owner" || me.data?.role === "agency_operations" || me.data?.role === "agency_finance";
  return (
    <>
      <p className="text-sm font-semibold tracking-[0.16em] text-[var(--muted)]">MONEY</p>
      <h1 className="display mt-1 text-4xl font-bold">This week</h1>
      {result.status === 403 || !data ? (
        <p className="mt-3">{result.message || "This account cannot open money."}</p>
      ) : (
        <>
          <MoneyNav current="week" books={agency} />
          <p className="mt-4 max-w-3xl text-sm text-[var(--muted)]">Week starting {data.week_start}. Clients are billed the stored wage cost plus the agency fee. Net pay, PAYE, and pension are not in this figure.</p>
          <section className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <article className="metric alert"><p className="text-sm text-[var(--muted)]">Clients owe</p><strong>{data.currency} {data.outstanding_invoices}</strong><p className="mt-2 text-sm text-[var(--muted)]">Invoices not yet received in the books.</p></article>
            <article className="metric"><p className="text-sm text-[var(--muted)]">Gross wages</p><strong>{data.currency} {data.weekly_gross_payroll}</strong><p className="mt-2 text-sm text-[var(--muted)]">Scheduled hours times each stored rate.</p></article>
            <article className="metric"><p className="text-sm text-[var(--muted)]">Agency fee</p><strong>{data.currency} {data.agency_fee}</strong><p className="mt-2 text-sm text-[var(--muted)]">The contract fee on that wage cost. This is not profit.</p></article>
            {data.cash_available ? <article className="metric"><p className="text-sm text-[var(--muted)]">Cash in the books</p><strong>{data.currency} {data.cash_available}</strong><p className="mt-2 text-sm text-[var(--muted)]">Ledger balance. No bank feed.</p></article> : null}
            {data.cash_after_payroll ? <article className="metric"><p className="text-sm text-[var(--muted)]">Cash if gross wages were paid</p><strong>{data.currency} {data.cash_after_payroll}</strong><p className="mt-2 text-sm text-[var(--muted)]">A comparison only. Wages have not been paid out.</p></article> : null}
            <article className="panel p-4"><p className="text-sm text-[var(--muted)]">Take-home pay</p><p className="mt-2 text-sm">Not calculated. PAYE, SSNIT, and tier 2 are not stored, so there is no net pay.</p></article>
          </section>
          {data.cash_note ? <p className="mt-4 text-sm">{data.cash_note}</p> : null}
          <h2 className="mt-6 text-lg font-semibold">Invoices this week</h2>
          <div className="sheet mt-3">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-[var(--line)] text-[var(--muted)]">
                <tr>
                  <th className="px-3 py-2 font-medium">Client</th>
                  <th className="px-3 py-2 font-medium">Employment cost</th>
                  <th className="px-3 py-2 font-medium">Agency fee</th>
                  <th className="px-3 py-2 font-medium">Invoice total</th>
                  <th className="px-3 py-2 font-medium">Still outstanding</th>
                </tr>
              </thead>
              <tbody>
                {data.invoices.map((invoice) => (
                  <tr key={invoice.client_name} className="border-b border-[var(--line)]">
                    <td className="px-3 py-2">{invoice.client_name}{invoice.is_demo ? " · sample" : ""}</td>
                    <td className="px-3 py-2">{invoice.employment_cost}</td>
                    <td className="px-3 py-2">{invoice.agency_fee}</td>
                    <td className="px-3 py-2">{invoice.total}</td>
                    <td className="px-3 py-2">{invoice.outstanding}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <section className="panel mt-4 p-4">
            <h2 className="text-lg font-semibold">Wage cost by plant</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">The same gross wages, split by site. This is the cost inside the client invoice.</p>
            <div className="mt-4 space-y-3">
              {(data.sites ?? []).map((site) => {
                const peak = Math.max(...(data.sites ?? []).map((item) => Number(item.labor_cost)), 1);
                return (
                  <article key={`${site.client_name}-${site.site_name}`}>
                    <div className="flex flex-wrap items-end justify-between gap-2 text-sm">
                      <p><span className="font-semibold">{site.site_name}</span> · {site.city}<br /><span className="text-[var(--muted)]">{site.client_name} · {site.filled_shifts} filled shifts · {site.hours} h</span></p>
                      <p className="display text-3xl font-bold">{data.currency} {site.labor_cost}</p>
                    </div>
                    <div className="bar mt-2" aria-hidden="true"><i style={{ width: `${(Number(site.labor_cost) / peak) * 100}%` }} /></div>
                  </article>
                );
              })}
            </div>
          </section>
          {agency ? <RebuildWorksheet /> : null}
        </>
      )}
    </>
  );
}
