import Link from "next/link";

import { LoginForm } from "@/components/login-form";
import { Mark } from "@/components/mark";

export default function LoginPage() {
  return (
    <main className="grid min-h-screen lg:grid-cols-[1.1fr_0.9fr]">
      <section className="night relative flex min-h-[42vh] flex-col justify-between overflow-hidden px-6 py-8 text-white sm:px-10">
        <div className="hero-grid absolute inset-0" />
        <div className="relative">
          <Mark light />
          <p className="display mt-10 max-w-xl text-5xl font-bold leading-none sm:text-6xl">See the shift. Bill the client. Keep the books.</p>
          <ol className="relative mt-6 max-w-md space-y-2 text-white/80">
            <li>1. Today shows who is on shift and which posts are open.</li>
            <li>2. People is the roster, hiring, and each worker&apos;s record.</li>
            <li>3. Money is this week&apos;s invoice and the posted ledger.</li>
          </ol>
        </div>
        <p className="relative mt-10 text-sm text-white/55">GHS · Africa/Accra · Sample data</p>
      </section>
      <section className="flex items-start overflow-auto px-6 py-12 lg:items-center">
        <div className="mx-auto w-full max-w-md">
          <p className="text-sm font-semibold tracking-[0.16em] text-[var(--orange)]">LIVE WORKSPACE</p>
          <h1 className="display mt-2 text-4xl font-bold">Sign in</h1>
          <p className="mt-2 text-sm text-[var(--muted)]">The form is filled with the agency owner. The same demonstration password works for every sample account below.</p>
          <div className="panel mt-6 p-5">
            <LoginForm />
          </div>
          <p className="mt-4 text-sm"><Link className="font-semibold text-[var(--blue)]" href="/apply">Applying for work? Register and upload a CV</Link></p>
          <ul className="mt-4 space-y-1 text-sm text-[var(--muted)]">
            <li>Owner, whole agency — nova.owner@sample.sraj.test</li>
            <li>Operations, floor and people — nova.ops@sample.sraj.test</li>
            <li>Finance, wages and books — nova.finance@sample.sraj.test</li>
            <li>One client plant — client.ashanti@sample.sraj.test</li>
            <li>One worker — worker.ama@sample.sraj.test</li>
          </ul>
        </div>
      </section>
    </main>
  );
}
