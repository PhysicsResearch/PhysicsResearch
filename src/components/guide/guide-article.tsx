import Link from "next/link";
import { Markdown } from "@/components/markdown";
import { formatDate } from "@/lib/format";
import { resolveMediaLinks } from "@/lib/media";
import { createClient } from "@/lib/supabase/server";
import type { GuidePage } from "@/lib/types";
import { buildTree, flatten, type GuideListItem, type GuideSection, guideHref } from "./utils";

/** A guide page's text (Markdown, with uploaded images). */
export async function GuideArticle({ page }: { page: GuidePage }) {
  const supabase = await createClient();
  const content = await resolveMediaLinks(supabase, page.content);
  return (
    <article className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
      {content.trim() ? <Markdown>{content}</Markdown> : <p className="text-sm text-slate-500">Nothing has been written here yet.</p>}
      <p className="mt-6 border-t border-slate-100 pt-3 text-xs text-slate-400">Last updated {formatDate(page.updated_at)}</p>
    </article>
  );
}

/** "← previous · next →" in the order of the contents tree. */
export function GuidePager({ section, pages, currentId }: { section: GuideSection; pages: GuideListItem[]; currentId: string }) {
  const order = flatten(buildTree(pages));
  const index = order.findIndex((p) => p.id === currentId);
  if (index === -1) return null;
  const previous = order[index - 1];
  const next = order[index + 1];
  if (!previous && !next) return null;
  return (
    <nav aria-label="Previous and next page" className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 text-sm">
      {previous ? (
        <Link href={guideHref(section, previous.slug)} className="text-slate-600 hover:text-slate-900">
          ← {previous.title}
        </Link>
      ) : (
        <span />
      )}
      {next && (
        <Link href={guideHref(section, next.slug)} className="font-medium text-indigo-600 hover:text-indigo-800">
          {next.title} →
        </Link>
      )}
    </nav>
  );
}
