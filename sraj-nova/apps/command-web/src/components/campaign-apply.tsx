"use client";

import { useState, type FormEvent } from "react";

import { readJson } from "@/lib/read-json";

const control = "mt-1 w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2";

type Role = { id: string; title: string; label: string };

export function CampaignApply({ roles }: { roles: Role[] }) {
  const [vacancyId, setVacancyId] = useState(roles[0]?.id ?? "");
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    form.set("vacancy_id", vacancyId);
    setPending(true);
    setMessage(null);
    const csrf = await fetch("/api/v1/auth/csrf/", { credentials: "include", cache: "reload" });
    const csrfBody = await readJson<{ data?: { csrf_token?: string } }>(csrf);
    const response = await fetch("/api/v1/careers/apply/", {
      method: "POST",
      credentials: "include",
      headers: { "X-CSRFToken": csrfBody?.data?.csrf_token ?? "" },
      body: form,
    });
    const body = await readJson<{ error?: { message: string } }>(response);
    setPending(false);
    if (!body) {
      setMessage("The application was not saved. Try again in a moment.");
      return;
    }
    if (!response.ok) {
      setMessage(body.error?.message || "The application was not saved.");
      return;
    }
    setDone(true);
  }

  if (roles.length === 0) return null;
  if (done) {
    return <p className="mt-4 text-sm">Application received. The agency has the CV. This form does not create a sign-in.</p>;
  }
  return (
    <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={(event) => void onSubmit(event)}>
      <label className="block text-sm font-medium">First name<input className={control} name="first_name" required /></label>
      <label className="block text-sm font-medium">Last name<input className={control} name="last_name" required /></label>
      <label className="block text-sm font-medium">Email<input className={control} name="email" type="email" required /></label>
      <label className="block text-sm font-medium">Phone<input className={control} name="phone" required /></label>
      <label className="block text-sm font-medium sm:col-span-2">Job
        <select className={control} value={vacancyId} onChange={(event) => setVacancyId(event.target.value)}>
          {roles.map((role) => <option key={role.id} value={role.id}>{role.label}</option>)}
        </select>
      </label>
      <label className="block text-sm font-medium sm:col-span-2">CV
        <input className={control} name="cv" type="file" accept=".pdf,.doc,.docx,application/pdf" required />
      </label>
      <p className="text-sm text-[var(--muted)] sm:col-span-2">PDF or Word, up to 5 MB. Applications stop when the deadline passes, or when the agency closes the notice.</p>
      {message ? <p className="text-sm text-red-700 sm:col-span-2">{message}</p> : null}
      <button type="submit" disabled={pending} className="rounded-full bg-[var(--blue)] px-4 py-2.5 font-semibold text-white disabled:opacity-60 sm:col-span-2">
        {pending ? "Sending…" : "Register and send CV"}
      </button>
    </form>
  );
}
