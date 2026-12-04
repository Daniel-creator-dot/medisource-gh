"use client";

import { useState, type FormEvent } from "react";

import { readJson } from "@/lib/read-json";

const control = "mt-1 w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2";

async function postJson(path: string, payload: unknown) {
  const csrf = await fetch("/api/v1/auth/csrf/", { credentials: "include", cache: "reload" });
  const csrfBody = await readJson<{ data?: { csrf_token?: string } }>(csrf);
  const response = await fetch(path, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json", "X-CSRFToken": csrfBody?.data?.csrf_token ?? "" },
    body: JSON.stringify(payload),
  });
  const body = await readJson<{ data?: { slug?: string }; error?: { message: string } }>(response);
  if (!body) return { error: "The server returned a page instead of data.", slug: null };
  if (!response.ok) return { error: body.error?.message || "That was not saved.", slug: null };
  return { error: null, slug: body.data?.slug ?? null };
}

export function AgencyForm({ legalName, tradingName }: { legalName: string; tradingName: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    const result = await postJson("/api/v1/agency/", {
      legal_name: form.get("legal_name"),
      trading_name: form.get("trading_name"),
    });
    setPending(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    window.location.reload();
  }

  return (
    <form className="grid gap-3 sm:grid-cols-2" onSubmit={onSubmit}>
      <label className="block text-sm font-medium">
        Legal name
        <input className={control} name="legal_name" defaultValue={legalName} required />
      </label>
      <label className="block text-sm font-medium">
        Trading name
        <input className={control} name="trading_name" defaultValue={tradingName} required />
      </label>
      <label className="block text-sm font-medium">
        Country
        <input className={control} value="Ghana" disabled />
      </label>
      <label className="block text-sm font-medium">
        Currency and timezone
        <input className={control} value="GHS · Africa/Accra" disabled />
      </label>
      {error ? <p className="text-sm text-red-700 sm:col-span-2">{error}</p> : null}
      <div className="sm:col-span-2">
        <button type="submit" disabled={pending} className="rounded-full bg-[var(--blue)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
          {pending ? "Saving…" : "Save company"}
        </button>
      </div>
    </form>
  );
}

export function AddCompanyForm() {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    const result = await postJson("/api/v1/clients/", {
      legal_name: form.get("legal_name"),
      sector: form.get("sector"),
      site_name: form.get("site_name"),
      city: form.get("city"),
      region: form.get("region"),
      fee_percent: form.get("fee_percent"),
    });
    setPending(false);
    if (result.error || !result.slug) {
      setError(result.error || "That company was not saved.");
      return;
    }
    window.location.assign(`/clients/${result.slug}`);
  }

  return (
    <form className="grid gap-3 sm:grid-cols-2" onSubmit={onSubmit}>
      <label className="block text-sm font-medium">
        Company name
        <input className={control} name="legal_name" required placeholder="Legal name of the customer" />
      </label>
      <label className="block text-sm font-medium">
        Sector
        <input className={control} name="sector" required defaultValue="Cement" />
      </label>
      <label className="block text-sm font-medium">
        First plant
        <input className={control} name="site_name" required placeholder="Grinding plant name" />
      </label>
      <label className="block text-sm font-medium">
        City
        <input className={control} name="city" required />
      </label>
      <label className="block text-sm font-medium">
        Region
        <input className={control} name="region" required placeholder="Greater Accra" />
      </label>
      <label className="block text-sm font-medium">
        Management fee %
        <input className={control} name="fee_percent" inputMode="decimal" placeholder="Leave blank if not billed yet" />
      </label>
      {error ? <p className="text-sm text-red-700 sm:col-span-2">{error}</p> : null}
      <div className="sm:col-span-2">
        <button type="submit" disabled={pending} className="rounded-full bg-[var(--blue)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
          {pending ? "Adding…" : "Add company"}
        </button>
      </div>
    </form>
  );
}

export function EditCompanyForm({
  slug,
  legalName,
  sector,
  status,
}: {
  slug: string;
  legalName: string;
  sector: string;
  status: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    const result = await postJson(`/api/v1/clients/${slug}/`, {
      legal_name: form.get("legal_name"),
      sector: form.get("sector"),
      status: form.get("status"),
    });
    setPending(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    window.location.reload();
  }

  return (
    <form className="grid gap-3 sm:grid-cols-2" onSubmit={onSubmit}>
      <label className="block text-sm font-medium">
        Company name
        <input className={control} name="legal_name" defaultValue={legalName} required />
      </label>
      <label className="block text-sm font-medium">
        Sector
        <input className={control} name="sector" defaultValue={sector} required />
      </label>
      <label className="block text-sm font-medium">
        Status
        <select className={control} name="status" defaultValue={status}>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </select>
      </label>
      {error ? <p className="text-sm text-red-700 sm:col-span-2">{error}</p> : null}
      <div className="sm:col-span-2">
        <button type="submit" disabled={pending} className="rounded-full bg-[var(--blue)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
          {pending ? "Saving…" : "Save changes"}
        </button>
      </div>
    </form>
  );
}

export function AddPlantForm({ slug }: { slug: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setPending(true);
    const result = await postJson(`/api/v1/clients/${slug}/sites/`, {
      name: form.get("name"),
      city: form.get("city"),
      region: form.get("region"),
    });
    setPending(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    window.location.reload();
  }

  return (
    <form className="grid gap-3 sm:grid-cols-3" onSubmit={onSubmit}>
      <label className="block text-sm font-medium">
        Plant name
        <input className={control} name="name" required />
      </label>
      <label className="block text-sm font-medium">
        City
        <input className={control} name="city" required />
      </label>
      <label className="block text-sm font-medium">
        Region
        <input className={control} name="region" required />
      </label>
      {error ? <p className="text-sm text-red-700 sm:col-span-3">{error}</p> : null}
      <div className="sm:col-span-3">
        <button type="submit" disabled={pending} className="rounded-full bg-[var(--blue)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
          {pending ? "Adding…" : "Add plant"}
        </button>
      </div>
    </form>
  );
}
