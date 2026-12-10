import type { ReactNode } from "react";
import { NavLink } from "@/components/nav-link";
import { site } from "@/lib/config";

export default function RealizeLabLayout({ children }: { children: ReactNode }) {
  return (
    <div>
      <div className="mb-8 border-b border-slate-200">
        <p className="text-xs font-semibold uppercase tracking-widest text-indigo-600">{site.labName}</p>
        <nav className="-mb-px mt-3 flex gap-6 overflow-x-auto">
          <NavLink href="/realizelab" exact variant="tab">
            Overview
          </NavLink>
          <NavLink href="/realizelab/machines" variant="tab">
            Machines
          </NavLink>
          <NavLink href="/realizelab/bookings" variant="tab">
            Bookings
          </NavLink>
          <NavLink href="/realizelab/chemicals" variant="tab">
            Chemicals
          </NavLink>
          <NavLink href="/realizelab/filaments" variant="tab">
            Filaments
          </NavLink>
          <NavLink href="/realizelab/usage" variant="tab">
            Usage
          </NavLink>
          <NavLink href="/realizelab/guides" variant="tab">
            User guides
          </NavLink>
        </nav>
      </div>
      {children}
    </div>
  );
}
