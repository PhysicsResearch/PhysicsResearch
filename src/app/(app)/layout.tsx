import type { ReactNode } from "react";
import { SiteHeader } from "@/components/site-header";
import { requireMember } from "@/lib/auth";

/** Every page in this group requires an approved account. */
export default async function MemberLayout({ children }: { children: ReactNode }) {
  const profile = await requireMember();
  return (
    <>
      <SiteHeader profile={profile} />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
    </>
  );
}
