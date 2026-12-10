/** User guide helpers that are safe in browser code too (no database access). */
import { site, type TrainingSection } from "@/lib/config";
import type { GuidePage } from "@/lib/types";

/** Each part of the site can have its own user guide (guide_pages.section). */
export type GuideSection = TrainingSection;

/** Where each guide lives on the site, and what it is called. */
export const guideSites: Record<GuideSection, { basePath: string; name: string }> = {
  realizelab: { basePath: "/realizelab/guides", name: `${site.labName} user guides` },
  computing: { basePath: "/computing", name: site.clusterName },
};

export const isGuideSection = (value: unknown): value is GuideSection =>
  typeof value === "string" && Object.hasOwn(guideSites, value);

/** The page with this slug is a guide's start page, shown at the guide's base path. */
export const HOME_SLUG = "introduction";

export const guideHref = (section: GuideSection, slug: string) =>
  slug === HOME_SLUG ? guideSites[section].basePath : `${guideSites[section].basePath}/${slug}`;

export type GuideListItem = Pick<GuidePage, "id" | "parent_id" | "slug" | "title" | "sort_order" | "is_published">;
export type GuideNode = GuideListItem & { depth: number; children: GuideNode[] };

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

/** Indented page titles for a "put it in" list. */
export const parentOptions = (nodes: GuideNode[]) =>
  nodes.map((p) => ({ value: p.id, label: `${"   ".repeat(p.depth)}${p.title}` }));
