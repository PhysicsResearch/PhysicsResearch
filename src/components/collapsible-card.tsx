"use client";

import { useState, type ReactNode } from "react";
import { openSectionCookie } from "@/lib/sections";
import { cn } from "@/lib/utils";

const oneYear = 60 * 60 * 24 * 365;

/**
 * A card whose body folds away. Click the title to open or close it; while it is
 * closed the `preview` is shown next to the title. The choice is remembered in a
 * cookie; read it on the server with `openSectionCookie(id)` and pass `defaultOpen`.
 */
export function CollapsibleCard({
  id,
  title,
  preview,
  actions,
  defaultOpen = false,
  children,
  className,
}: {
  id: string;
  title: ReactNode;
  preview?: ReactNode;
  actions?: ReactNode;
  defaultOpen?: boolean;
  children: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const bodyId = `${id}-body`;

  function toggle() {
    const next = !open;
    setOpen(next);
    document.cookie = `${openSectionCookie(id)}=${next ? "1" : "0"}; path=/; max-age=${oneYear}; samesite=lax`;
  }

  return (
    <section className={cn("rounded-lg border border-slate-200 bg-white shadow-sm", className)}>
      <div className={cn("flex items-center justify-between gap-3 px-5 py-3", open && "border-b border-slate-200")}>
        <h2 className="min-w-0 flex-1">
          <button
            type="button"
            onClick={toggle}
            aria-expanded={open}
            aria-controls={bodyId}
            className="flex w-full min-w-0 items-center gap-2 rounded text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40"
          >
            <svg
              viewBox="0 0 20 20"
              fill="currentColor"
              aria-hidden="true"
              className={cn("h-4 w-4 shrink-0 text-slate-400 transition-transform", open && "rotate-90")}
            >
              <path
                fillRule="evenodd"
                d="M7.21 14.77a.75.75 0 0 1 .02-1.06L11.17 10 7.23 6.29a.75.75 0 1 1 1.04-1.08l4.5 4.25a.75.75 0 0 1 0 1.08l-4.5 4.25a.75.75 0 0 1-1.06-.02Z"
                clipRule="evenodd"
              />
            </svg>
            <span className="shrink-0 text-sm font-semibold text-slate-900">{title}</span>
            {!open && preview && <span className="min-w-0 truncate text-sm font-normal text-slate-500">{preview}</span>}
          </button>
        </h2>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
      <div id={bodyId} hidden={!open} className="p-5">
        {children}
      </div>
    </section>
  );
}
