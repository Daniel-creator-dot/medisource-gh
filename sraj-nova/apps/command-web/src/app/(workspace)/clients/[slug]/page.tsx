import Link from "next/link";

import { AddPlantForm, EditCompanyForm } from "@/components/company-forms";
import { apiGet } from "@/lib/api";

type ClientDetail = {
  legal_name: string;
  slug: string;
  sector: string;
  status: string;
  is_demo: boolean;
  demo_label: string;
  fee_percent: string | null;
  sites: { id: string; name: string; city: string; region: string; departments: string[] }[];
};

export default async function ClientPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [result, me] = await Promise.all([
    apiGet<ClientDetail>(`/clients/${slug}/`),
    apiGet<{ role: string }>("/auth/me/"),
  ]);
  const company = result.data;
  const agency = me.data?.role === "agency_owner" || me.data?.role === "agency_operations" || me.data?.role === "agency_finance";
  if (result.status === 404 || !company) {
    return (
      <>
        <h1 className="display text-4xl font-bold">Company not available</h1>
        <p className="mt-3 text-sm">{result.message}</p>
      </>
    );
  }
  return (
    <>
      <p className="text-sm font-semibold"><Link className="text-[var(--blue)]" href="/clients">Companies</Link></p>
      <h1 className="display mt-1 text-4xl font-bold">{company.legal_name}</h1>
      <p className="mt-1 text-sm text-[var(--muted)]">
        {company.sector} · {company.status}
        {company.fee_percent ? ` · fee ${company.fee_percent}%` : " · no billing fee stored"}
        {company.is_demo ? " · sample company" : ""}
      </p>
      {company.demo_label ? <p className="mt-2 max-w-3xl text-sm text-[var(--muted)]">{company.demo_label}</p> : null}
      {agency ? (
        <section className="panel mt-5 p-4">
          <h2 className="text-lg font-semibold">Company record</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">The address used in the system stays the same, so people and invoices already filed under this company stay attached.</p>
          <div className="mt-4">
            <EditCompanyForm slug={slug} legalName={company.legal_name} sector={company.sector} status={company.status} />
          </div>
        </section>
      ) : null}
      <section className="mt-5 space-y-3">
        <h2 className="text-lg font-semibold">Plants</h2>
        {company.sites.map((site) => (
          <article key={site.id} className="panel p-4">
            <p className="font-semibold">{site.name}</p>
            <p className="text-sm text-[var(--muted)]">{site.city}, {site.region}</p>
            <p className="mt-2 text-sm">Departments: {site.departments.join(", ") || "None yet"}</p>
          </article>
        ))}
      </section>
      {agency ? (
        <section className="panel mt-4 p-4">
          <h2 className="text-lg font-semibold">Add a plant</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">A new plant gets the same six departments. It does not create shifts or an invoice.</p>
          <div className="mt-4">
            <AddPlantForm slug={slug} />
          </div>
        </section>
      ) : null}
    </>
  );
}
