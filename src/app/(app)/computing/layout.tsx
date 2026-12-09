import type { ReactNode } from "react";
import { requireMember } from "@/lib/auth";
import { loadGuidePages } from "./guide";
import { GuideTree } from "./guide-tree";
import { buildTree } from "./guide-utils";

/** Computing & Data is a user guide: contents tree on the side, the chosen page next to it. */
export default async function ComputingLayout({ children }: { children: ReactNode }) {
  const profile = await requireMember();
  const tree = buildTree(await loadGuidePages());

  return (
    <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-8">
      <aside className="mb-6 lg:mb-0">
        <div className="lg:sticky lg:top-6">
          <GuideTree tree={tree} isAdmin={profile.role === "admin"} />
        </div>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
