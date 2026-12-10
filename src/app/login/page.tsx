import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Logo } from "@/components/site-header";
import { getCurrentProfile, hasAccess } from "@/lib/auth";
import { site } from "@/lib/config";
import { safeNextPath } from "@/lib/forms";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : undefined;
  const error = typeof params.error === "string" ? params.error : undefined;

  const profile = await getCurrentProfile();
  if (profile) redirect(hasAccess(profile) ? safeNextPath(next) : "/pending");

  return (
    <main className="flex flex-1 items-center justify-center bg-gradient-to-b from-indigo-900 to-indigo-700 px-4 py-12">
      <div className="w-full max-w-md">
        <Link href="/" className="mb-6 flex items-center justify-center gap-2 text-lg font-semibold text-white">
          <Logo />
          {site.groupName}
        </Link>
        <div className="rounded-xl bg-white p-8 shadow-xl">
          {error && (
            <p role="alert" className="mb-4 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}
          {isSupabaseConfigured() ? (
            <LoginForm next={next} />
          ) : (
            <p className="text-sm text-slate-700">
              Supabase is not configured yet. Copy <code>.env.example</code> to <code>.env.local</code>, add your project URL and
              publishable key, then restart the dev server.
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
