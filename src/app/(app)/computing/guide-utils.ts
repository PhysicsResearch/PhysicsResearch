/** Guide helpers that are safe in browser code too (no database access). */
import type { GuidePage } from "@/lib/types";

/** The Computing & Data user guide lives in guide_pages with this section. */
export const GUIDE_SECTION = "computing";
/** The page with this slug is the guide's start page, shown at /computing. */
export const HOME_SLUG = "introduction";

export type GuideListItem = Pick<GuidePage, "id" | "parent_id" | "slug" | "title" | "sort_order" | "is_published">;
export type GuideNode = GuideListItem & { depth: number; children: GuideNode[] };

export const guideHref = (slug: string) => (slug === HOME_SLUG ? "/computing" : `/computing/${slug}`);

const bySortOrder = (a: GuideListItem, b: GuideListItem) => a.sort_order - b.sort_order || a.title.localeCompare(b.title);

/**
 * The contents tree. Pages whose parent is not visible (e.g. a draft, for members) are left out,
 * together with everything under them.
 */
export function buildTree(pages: GuideListItem[]): GuideNode[] {
  const childrenOf = (parentId: string | null, depth: number): GuideNode[] =>
    pages
      .filter((p) => p.parent_id === parentId)
      .sort(bySortOrder)
      .map((p) => ({ ...p, depth, children: childrenOf(p.id, depth + 1) }));
  return childrenOf(null, 0);
}

/** All pages of the tree in reading order (depth first), for "previous / next" links and the parent list. */
export function flatten(tree: GuideNode[]): GuideNode[] {
  return tree.flatMap((node) => [node, ...flatten(node.children)]);
}

/** A page and everything under it. */
export function subtreeIds(tree: GuideNode[], id: string): Set<string> {
  const node = flatten(tree).find((n) => n.id === id);
  return new Set(node ? flatten([node]).map((n) => n.id) : [id]);
}

/** Turns a title into a web address part: "GPU / AI" → "gpu-ai". */
export function slugify(title: string) {
  return title
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
}

export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
