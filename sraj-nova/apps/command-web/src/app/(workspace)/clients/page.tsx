import Link from "next/link";

import { AddCompanyForm, AgencyForm } from "@/components/company-forms";
import { apiGet } from "@/lib/api";

type ClientRow = {
  id: string;
  legal_name: string;
  slug: string;
  sector: string;
  status: string;
  site_count: number;
  deployed_workers: number;
  is_demo: boolean;
  fee_percent: string | null;
};

type Agency = {
  legal_name: string;
  trading_name: string;
};

type Me = { role: string };

export default async function ClientsPage() {
  const [result, agency, me] = await Promise.all([
    apiGet<ClientRow[]>("/clients/"),
    apiGet<Agency>("/agency/"),
    apiGet<Me>("/auth/me/"),
  ]);
  const agencyRole = me.data?.role === "agency_owner" || me.data?.role === "agency_operations" || me.data?.role === "agency_finance";
  return (
    <>
      <p className="text-sm font-semibold tracking-[0.14em] text-[var(--muted)]">COMPANIES</p>
      <h1 className="display mt-1 text-4xl font-bold">Companies</h1>
      <p className="mt-2 max-w-3xl text-sm text-[var(--muted)]">
        Your company is the agency. Each customer is a separate company with its own plants. Open a company to correct it, or add one below.
      </p>
      {result.status === 403 ? <p className="mt-3">{result.message}</p> : null}
      {agencyRole && agency.data ? (
        <section className="panel mt-5 p-4">
          <h2 className="text-lg font-semibold">Your company</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">The legal name is what the books use. Country, currency, and timezone stay Ghana, cedis, and Accra.</p>
          <div className="mt-4">
            <AgencyForm legalName={agency.data.legal_name} tradingName={agency.data.trading_name} />
          </div>
        </section>
      ) : null}
      {agencyRole ? (
        <section className="panel mt-4 p-4">
          <h2 className="text-lg font-semibold">Add a customer company</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">
            The first plant is created with production, packing, quality, mechanical, electrical, and health and safety. Leave the fee blank if this company is not billed yet. No invoice is created here.
          </p>
          <div className="mt-4">
            <AddCompanyForm />
          </div>
        </section>
      ) : null}
      <section className="mt-5">
        <h2 className="text-lg font-semibold">Customer companies</h2>
        <div className="sheet mt-3">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-[var(--line)] text-[var(--muted)]">
              <tr>
                <th className="px-3 py-2 font-medium">Company</th>
                <th className="px-3 py-2 font-medium">Sector</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 font-medium">Plants</th>
                <th className="px-3 py-2 font-medium">People</th>
                <th className="px-3 py-2 font-medium">Fee</th>
              </tr>
            </thead>
            <tbody>
              {(result.data ?? []).length === 0 ? (
                <tr><td className="px-3 py-3" colSpan={6}>No customer company is stored for this sign-in.</td></tr>
              ) : (result.data ?? []).map((client) => (
                <tr key={client.id} className="border-b border-[var(--line)]">
                  <td className="px-3 py-2">
                    <Link href={`/clients/${client.slug}`} className="font-semibold text-[var(--blue)]">{client.legal_name}</Link>
                    {client.is_demo ? <p className="text-xs text-[var(--muted)]">Sample company</p> : null}
                  </td>
                  <td className="px-3 py-2">{client.sector}</td>
                  <td className="px-3 py-2 capitalize">{client.status}</td>
                  <td className="px-3 py-2">{client.site_count}</td>
                  <td className="px-3 py-2">{client.deployed_workers}</td>
                  <td className="px-3 py-2">{client.fee_percent ? `${client.fee_percent}%` : "Not set"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
