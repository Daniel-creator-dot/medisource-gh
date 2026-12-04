"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { readJson } from "@/lib/read-json";

const control = "mt-1 rounded-xl border border-[var(--line)] bg-white px-3 py-2";

export function CampaignDeadline({ campaignId, closed }: { campaignId: string; closed: boolean }) {
  const router = useRouter();
  const [date, setDate] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function send(action: "activate" | "close") {
    setPending(true);
    setMessage(null);
    const csrf = await fetch("/api/v1/auth/csrf/", { credentials: "include", cache: "reload" });
    const csrfBody = await readJson<{ data?: { csrf_token?: string } }>(csrf);
    const response = await fetch(`/api/v1/hr/campaigns/${campaignId}/`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", "X-CSRFToken": csrfBody?.data?.csrf_token ?? "" },
      body: JSON.stringify(action === "activate" ? { action, closes_on: date } : { action }),
    });
    const body = await readJson<{ error?: { message: string } }>(response);
    setPending(false);
    if (!body) {
      setMessage("The deadline was not saved.");
      return;
    }
    if (!response.ok) {
      setMessage(body.error?.message || "The deadline was not saved.");
      return;
    }
    router.refresh();
  }

  return (
    <form className="mt-4 flex flex-wrap items-end gap-3" onSubmit={(event) => { event.preventDefault(); void send("activate"); }}>
      <label className="text-sm font-medium">Deadline
        <input className={control} type="date" value={date} onChange={(event) => setDate(event.target.value)} required />
      </label>
      <button type="submit" disabled={pending} className="rounded-full bg-[var(--blue)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
        {closed ? "Reactivate until this date" : "Activate this deadline"}
      </button>
      <button type="button" disabled={pending || closed} className="rounded-full border border-[var(--line)] px-4 py-2 text-sm font-semibold disabled:opacity-60" onClick={() => void send("close")}>
        Close now
      </button>
      {message ? <p className="w-full text-sm text-red-700">{message}</p> : null}
    </form>
  );
}
