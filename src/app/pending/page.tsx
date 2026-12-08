import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Waiting for approval" };

export default async function PendingPage() {
  const profile = await requireUser();
  if (profile.role !== "pending") redirect("/realizelab");

  return (
    <>
      <SiteHeader profile={profile} />
      <main className="mx-auto w-full max-w-xl flex-1 px-4 py-16">
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="text-4xl" aria-hidden>
            ⏳
          </div>
          <h1 className="mt-4 text-xl font-semibold">Your account is waiting for approval</h1>
          <p className="mt-2 text-sm text-slate-600">
            You are signed in as <strong>{profile.email}</strong>. An administrator needs to approve your account before you
            can use the lab pages. Please contact the lab manager if this takes longer than expected.
          </p>
        </div>
      </main>
    </>
  );
}
