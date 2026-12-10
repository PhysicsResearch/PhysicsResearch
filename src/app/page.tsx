import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { getCurrentProfile, hasAccess } from "@/lib/auth";
import { site } from "@/lib/config";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export default async function HomePage() {
  const profile = await getCurrentProfile();
  const isMember = profile && hasAccess(profile);
  const configured = isSupabaseConfigured();

  return (
    <>
      <SiteHeader profile={profile} />

      {!configured && (
        <div className="border-b border-amber-200 bg-amber-50">
          <p className="mx-auto max-w-6xl px-4 py-3 text-sm text-amber-900">
            <strong>Setup needed:</strong> Supabase is not configured yet. Copy <code>.env.example</code> to{" "}
            <code>.env.local</code>, fill in your Supabase URL and publishable key, and restart <code>npm run dev</code>. See
            the README for details.
          </p>
        </div>
      )}

      <main className="flex-1">
        <section className="bg-gradient-to-b from-indigo-900 to-indigo-700 text-white">
          <div className="mx-auto max-w-6xl px-4 py-16 sm:py-20">
            <p className="text-sm font-medium uppercase tracking-widest text-indigo-200">{site.tagline}</p>
            <h1 className="mt-2 text-4xl font-semibold tracking-tight sm:text-5xl">{site.groupName}</h1>
            <p className="mt-4 max-w-2xl text-lg text-indigo-100">
              Internal portal for the group&apos;s facilities: the {site.labName} fabrication lab and {site.clusterName}{" "}
              (the computer cluster).
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              {isMember ? (
                <Link href="/realizelab" className="rounded-md bg-white px-5 py-2.5 font-medium text-indigo-900 hover:bg-indigo-50">
                  Open {site.labName}
                </Link>
              ) : profile ? (
                <Link href="/pending" className="rounded-md bg-white px-5 py-2.5 font-medium text-indigo-900 hover:bg-indigo-50">
                  Account status
                </Link>
              ) : (
                <Link href="/login" className="rounded-md bg-white px-5 py-2.5 font-medium text-indigo-900 hover:bg-indigo-50">
                  Sign in
                </Link>
              )}
            </div>
          </div>
        </section>

        <section className="mx-auto grid max-w-6xl gap-6 px-4 py-12 md:grid-cols-2">
          <FacilityCard
            title={site.labName}
            description={site.labDescription}
            features={["Machine inventory, bookings & maintenance log", "Chemical inventory with safety data sheets", "User guides: slicing, print settings, laser cutting…", "Step-by-step safety training & quizzes"]}
            href={isMember ? "/realizelab" : null}
          />
          <FacilityCard
            title={site.clusterName}
            description={site.clusterDescription}
            features={["User guide: remote desktop, data storage, software, Monte Carlo, GPU / AI…", "Intro video", "Trainings for cluster users"]}
            href={isMember ? "/computing" : null}
          />
        </section>

        {!profile && (
          <p className="mx-auto max-w-6xl px-4 pb-12 text-sm text-slate-500">
            Access is limited to members of the group. New users can create an account on the sign-in page; an administrator
            then approves it.
          </p>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <p className="mx-auto max-w-6xl px-4 py-6 text-xs text-slate-500">
          © {new Date().getFullYear()} {site.groupName}
        </p>
      </footer>
    </>
  );
}

function FacilityCard({
  title,
  description,
  features,
  href,
}: {
  title: string;
  description: string;
  features: string[];
  href: string | null;
}) {
  return (
    <div className="flex flex-col rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="text-xl font-semibold text-slate-900">{title}</h2>
      <p className="mt-2 text-sm text-slate-600">{description}</p>
      <ul className="mt-4 flex-1 space-y-1.5 text-sm text-slate-700">
        {features.map((feature) => (
          <li key={feature} className="flex gap-2">
            <span className="text-indigo-500" aria-hidden>
              ●
            </span>
            {feature}
          </li>
        ))}
      </ul>
      <div className="mt-6">
        {href ? (
          <Link href={href} className="text-sm font-medium text-indigo-600 hover:text-indigo-800">
            Open {title} →
          </Link>
        ) : (
          <span className="text-sm text-slate-400">Sign in to access</span>
        )}
      </div>
    </div>
  );
}
