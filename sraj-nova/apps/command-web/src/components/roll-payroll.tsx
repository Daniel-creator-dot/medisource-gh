"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { readJson } from "@/lib/read-json";

export function RollPayroll({ week, rolled }: { week: string; rolled: boolean }) {
  const router = useRouter();
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function roll() {
    setPending(true);
    setMessage(null);
    const csrf = await fetch("/api/v1/auth/csrf/", { credentials: "include", cache: "reload" });
    const csrfBody = await readJson<{ data?: { csrf_token?: string } }>(csrf);
    const response = await fetch("/api/v1/payroll/roll/", {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", "X-CSRFToken": csrfBody?.data?.csrf_token ?? "" },
      body: JSON.stringify({ week_start: week }),
    });
    const body = await readJson<{ error?: { message: string } }>(response);
    setPending(false);
    if (!body) {
      setMessage("The payroll was not rolled.");
      return;
    }
    if (!response.ok) {
      setMessage(body.error?.message || "The payroll was not rolled.");
      return;
    }
    router.refresh();
  }

  return (
    <div>
      <button type="button" disabled={pending || rolled} className="rounded-full bg-[#2ca01c] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60" onClick={() => void roll()}>
        {rolled ? "Week rolled" : pending ? "Rolling…" : "Roll this week"}
      </button>
      {message ? <p className="mt-2 text-sm text-red-700">{message}</p> : null}
    </div>
  );
}
