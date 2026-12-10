import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { SiteHeader } from "@/components/site-header";
import { hasAccess, requireUser } from "@/lib/auth";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "No access" };

export default async function PendingPage() {
  const profile = await requireUser();
  if (hasAccess(profile)) redirect("/realizelab");
  const inactive = Boolean(profile.left_at);

  return (
    <>
      <SiteHeader profile={profile} />
      <main className="mx-auto w-full max-w-xl flex-1 px-4 py-16">
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="text-4xl" aria-hidden>
            {inactive ? "👋" : "⏳"}
          </div>
          {inactive ? (
            <>
              <h1 className="mt-4 text-xl font-semibold">Your account is inactive</h1>
              <p className="mt-2 text-sm text-slate-600">
                You are signed in as <strong>{profile.email}</strong>. Your account was set inactive on{" "}
                {formatDate(profile.left_at)}, when you left the group. If you need access again, please contact the lab
                manager.
              </p>
            </>
          ) : (
            <>
              <h1 className="mt-4 text-xl font-semibold">Your account is waiting for approval</h1>
              <p className="mt-2 text-sm text-slate-600">
                You are signed in as <strong>{profile.email}</strong>. An administrator needs to approve your account before
                you can use the lab pages. Please contact the lab manager if this takes longer than expected.
              </p>
            </>
          )}
        </div>
      </main>
    </>
  );
}
