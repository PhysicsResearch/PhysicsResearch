"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { flatten, type GuideNode, type GuideSection, guideHref, guideSites } from "./utils";

function Chevron({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true" className={cn("h-4 w-4 transition-transform", open && "rotate-90")}>
      <path
        fillRule="evenodd"
        d="M7.21 14.77a.75.75 0 0 1 .02-1.06L11.17 10 7.23 6.29a.75.75 0 1 1 1.04-1.08l4.5 4.25a.75.75 0 0 1 0 1.08l-4.5 4.25a.75.75 0 0 1-1.06-.02Z"
        clipRule="evenodd"
      />
    </svg>
  );
}

/** The guide's contents on the side: click a page to open it; pages with sub-pages fold open and closed. */
export function GuideTree({ section, tree, isAdmin }: { section: GuideSection; tree: GuideNode[]; isAdmin: boolean }) {
  const pathname = usePathname();
  const [closed, setClosed] = useState<Set<string>>(new Set());
  const [openOnPhone, setOpenOnPhone] = useState(false);

  const isActive = (node: GuideNode) =>
    pathname === guideHref(section, node.slug) || pathname === `${guideSites[section].basePath}/${node.slug}/edit`;
  const toggle = (id: string) =>
    setClosed((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  function renderNodes(nodes: GuideNode[]) {
    return (
      <ul className="space-y-0.5">
        {nodes.map((node) => {
          const hasChildren = node.children.length > 0;
          const open = !closed.has(node.id);
          const active = isActive(node);
          return (
            <li key={node.id}>
              <div className="flex items-center gap-0.5" style={{ paddingLeft: `${node.depth * 0.75}rem` }}>
                {hasChildren ? (
                  <button
                    type="button"
                    onClick={() => toggle(node.id)}
                    aria-expanded={open}
                    aria-label={`${open ? "Fold" : "Unfold"} ${node.title}`}
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:p-0.5"
                  >
                    <Chevron open={open} />
                  </button>
                ) : (
                  <span className="w-6 shrink-0 lg:w-5" aria-hidden />
                )}
                <Link
                  href={guideHref(section, node.slug)}
                  onClick={() => setOpenOnPhone(false)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "min-w-0 flex-1 rounded px-2 py-1.5 text-sm lg:py-1",
                    active ? "bg-indigo-50 font-medium text-indigo-700" : "text-slate-700 hover:bg-slate-100 hover:text-slate-900",
                    node.depth === 0 && !active && "font-medium",
                  )}
                >
                  {node.title}
                  {!node.is_published && <span className="ml-1 text-xs font-normal text-amber-700">(draft)</span>}
                </Link>
              </div>
              {hasChildren && open && renderNodes(node.children)}
            </li>
          );
        })}
      </ul>
    );
  }

  const current = flatten(tree).find(isActive);

  return (
    <nav aria-label="User guide" className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
      <p className="hidden px-1 pb-2 text-xs font-semibold uppercase tracking-widest text-indigo-600 lg:block">User guide</p>
      {/* Phones: the contents fold away behind one large button that shows where you are. */}
      <button
        type="button"
        onClick={() => setOpenOnPhone((v) => !v)}
        aria-expanded={openOnPhone}
        className="flex w-full items-center justify-between gap-3 rounded px-1 py-1 text-left lg:hidden"
      >
        <span className="min-w-0">
          <span className="block text-xs font-semibold uppercase tracking-widest text-indigo-600">User guide</span>
          {current && <span className="block truncate text-sm font-medium text-slate-800">{current.title}</span>}
        </span>
        <span className="flex shrink-0 items-center gap-1 text-sm font-medium text-indigo-600">
          {openOnPhone ? "Hide" : "Contents"}
          <Chevron open={openOnPhone} />
        </span>
      </button>
      <div className={cn(openOnPhone ? "mt-2 block border-t border-slate-100 pt-2" : "hidden", "lg:mt-0 lg:block lg:border-0 lg:pt-0")}>
        {tree.length === 0 ? <p className="px-1 text-sm text-slate-500">No pages yet.</p> : renderNodes(tree)}
        {isAdmin && (
          <Link href={`${guideSites[section].basePath}/new`} className="mt-3 block border-t border-slate-100 px-1 pt-2 text-sm font-medium text-indigo-600 hover:underline">
            + New page
          </Link>
        )}
      </div>
    </nav>
  );
}
