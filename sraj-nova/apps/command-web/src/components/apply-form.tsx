"use client";

import { useMemo, useState, type FormEvent } from "react";

import { readJson } from "@/lib/read-json";

const control = "mt-1 w-full rounded-xl border border-[var(--line)] bg-white px-3 py-2";

type Department = { id: string; name: string };
type Site = { id: string; client_id: string; client_name: string; name: string; city: string; departments: Department[] };
type Position = { id: string; client_id: string; title: string; skill: string };

export function ApplyForm({ sites, positions }: { sites: Site[]; positions: Position[] }) {
  const [siteId, setSiteId] = useState(sites[0]?.id ?? "");
  const [message, setMessage] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);
  const site = sites.find((item) => item.id === siteId) ?? sites[0];
  const roles = useMemo(
    () => positions.filter((item) => item.client_id === site?.client_id),
    [positions, site?.client_id],
  );
  const [positionId, setPositionId] = useState(roles[0]?.id ?? "");
  const [departmentId, setDepartmentId] = useState(site?.departments[0]?.id ?? "");

  function chooseSite(next: string) {
    const chosen = sites.find((item) => item.id === next);
    const nextRoles = positions.filter((item) => item.client_id === chosen?.client_id);
    setSiteId(next);
    setDepartmentId(chosen?.departments[0]?.id ?? "");
    setPositionId(nextRoles[0]?.id ?? "");
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    form.set("site_id", siteId);
    form.set("department_id", departmentId);
    form.set("position_id", positionId);
    const skill = roles.find((item) => item.id === positionId)?.skill ?? "";
    form.set("skill", skill);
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

  if (sites.length === 0) {
    return <p className="text-sm">No plant is open for applications yet.</p>;
  }
  if (done) {
    return (
      <div>
        <h2 className="text-lg font-semibold">Application received</h2>
        <p className="mt-2 text-sm text-[var(--muted)]">
          The agency has your name, contact details, and CV. They will screen it and, if you are hired, place you on a department. This form does not create a sign-in.
        </p>
      </div>
    );
  }
  return (
    <form className="space-y-3" onSubmit={(event) => void onSubmit(event)}>
      <label className="block text-sm font-medium">First name<input className={control} name="first_name" required /></label>
      <label className="block text-sm font-medium">Last name<input className={control} name="last_name" required /></label>
      <label className="block text-sm font-medium">Email<input className={control} name="email" type="email" required /></label>
      <label className="block text-sm font-medium">Phone<input className={control} name="phone" required /></label>
      <label className="block text-sm font-medium">
        Plant
        <select className={control} value={siteId} onChange={(event) => chooseSite(event.target.value)}>
          {sites.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.city}</option>)}
        </select>
      </label>
      <label className="block text-sm font-medium">
        Department
        <select className={control} value={departmentId} onChange={(event) => setDepartmentId(event.target.value)}>
          {(site?.departments ?? []).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <label className="block text-sm font-medium">
        Job
        <select className={control} value={positionId} onChange={(event) => setPositionId(event.target.value)}>
          {roles.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
        </select>
      </label>
      <label className="block text-sm font-medium">
        CV
        <input className={control} name="cv" type="file" accept=".pdf,.doc,.docx,application/pdf" required />
      </label>
      <p className="text-sm text-[var(--muted)]">PDF or Word, up to 5 MB. Do not upload an identity card.</p>
      <label className="block text-sm font-medium">Note<input className={control} name="note" /></label>
      {message ? <p className="text-sm text-red-700">{message}</p> : null}
      <button type="submit" disabled={pending} className="w-full rounded-full bg-[var(--blue)] px-4 py-2.5 font-semibold text-white disabled:opacity-60">
        {pending ? "Sending…" : "Register and send CV"}
      </button>
    </form>
  );
}
