import Link from "next/link";
import { site } from "@/lib/config";
import { displayName, hasAccess } from "@/lib/auth";
import { signOut } from "@/lib/auth-actions";
import type { Profile } from "@/lib/types";
import { NavLink } from "./nav-link";

export function Logo({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
      <ellipse cx="16" cy="16" rx="13" ry="5" />
      <ellipse cx="16" cy="16" rx="13" ry="5" transform="rotate(60 16 16)" />
      <ellipse cx="16" cy="16" rx="13" ry="5" transform="rotate(120 16 16)" />
      <circle cx="16" cy="16" r="2.2" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function SiteHeader({ profile }: { profile: Profile | null }) {
  const isMember = profile && hasAccess(profile);
  return (
    <header className="bg-indigo-900 text-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
          <Logo />
          <span>{site.groupName}</span>
        </Link>

        {isMember && (
          // Phones: its own row under the logo, swiped sideways; larger screens: next to the logo.
          <nav className="-mx-4 order-last flex w-[calc(100%+2rem)] items-center gap-1 overflow-x-auto px-4 sm:order-none sm:mx-0 sm:w-auto sm:flex-wrap sm:overflow-visible sm:px-0">
            <NavLink href="/realizelab">{site.labName}</NavLink>
            <NavLink href="/computing">{site.clusterName}</NavLink>
            <NavLink href="/training">Trainings</NavLink>
            {profile.role === "admin" && <NavLink href="/admin">Admin</NavLink>}
          </nav>
        )}

        <div className="ml-auto flex items-center gap-3 text-sm">
          {profile ? (
            <>
              <Link href="/account" className="max-w-[9rem] truncate text-indigo-100 hover:text-white sm:max-w-none" title="Your account">
                {displayName(profile)}
              </Link>
              <form action={signOut}>
                <button type="submit" className="rounded-md border border-white/25 px-3 py-1.5 text-indigo-50 hover:bg-white/10">
                  Sign out
                </button>
              </form>
            </>
          ) : (
            <Link href="/login" className="rounded-md bg-white px-3 py-1.5 font-medium text-indigo-900 hover:bg-indigo-50">
              Sign in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
