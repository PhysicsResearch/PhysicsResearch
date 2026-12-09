"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function NavLink({
  href,
  children,
  exact = false,
  variant = "top",
}: {
  href: string;
  children: ReactNode;
  exact?: boolean;
  variant?: "top" | "tab";
}) {
  const pathname = usePathname();
  const active = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);

  if (variant === "tab") {
    return (
      <Link
        href={href}
        className={cn(
          "whitespace-nowrap border-b-2 px-1 pb-3 text-sm font-medium transition-colors",
          active ? "border-indigo-600 text-indigo-700" : "border-transparent text-slate-500 hover:border-slate-300 hover:text-slate-800",
        )}
      >
        {children}
      </Link>
    );
  }

  return (
    <Link
      href={href}
      className={cn(
        "shrink-0 whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium transition-colors",
        active ? "bg-white/15 text-white" : "text-indigo-100 hover:bg-white/10 hover:text-white",
      )}
    >
      {children}
    </Link>
  );
}
