import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { ReactNode } from "react";
import { SubmitButton } from "@/components/form-controls";
import { Badge, ButtonLink, Card, PageHeader } from "@/components/ui";
import { requireAdmin, requireMember } from "@/lib/auth";
import { isUuid } from "@/lib/utils";
import { deleteGuidePage } from "./actions";
import { loadGuidePage, loadGuidePages } from "./data";
import { GuideArticle, GuidePager } from "./guide-article";
import { GuidePageForm } from "./guide-page-form";
import { GuideTree } from "./guide-tree";
import { buildTree, flatten, type GuideSection, guideHref, guideSites, HOME_SLUG, parentOptions, subtreeIds } from "./utils";

/*
 * The pages of a user guide (contents tree + pages + editor), shared by every section that has one.
 * Each section's route files only say which guide they show, e.g. <GuidePageView section="computing" … />.
 */

/** Contents tree on the side, the chosen page next to it. */
export async function GuideLayout({ section, children }: { section: GuideSection; children: ReactNode }) {
  const profile = await requireMember();
  const tree = buildTree(await loadGuidePages(section));
  return (
    <div className="lg:grid lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-8">
      <aside className="mb-6 lg:mb-0">
        <div className="lg:sticky lg:top-6">
          <GuideTree section={section} tree={tree} isAdmin={profile.role === "admin"} />
        </div>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** A guide's start page (the page with slug "introduction"), with optional extra content above it and beside it. */
export async function GuideHome({
  section,
  title,
  description,
  top,
  aside,
}: {
  section: GuideSection;
  title: string;
  description?: string;
  top?: ReactNode;
  aside?: ReactNode;
}) {
  const profile = await requireMember();
  const isAdmin = profile.role === "admin";
  const [intro, pages] = await Promise.all([loadGuidePage(section, HOME_SLUG), loadGuidePages(section)]);
  const article = intro ? (
    <GuideArticle page={intro} />
  ) : (
    <Card>
      <p className="text-sm text-slate-500">
        Choose a topic from the contents.
        {isAdmin && ` (An admin can add a start page: a page with the web address “${HOME_SLUG}”.)`}
      </p>
    </Card>
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={description}
        badge={intro && !intro.is_published && <Badge tone="amber">Draft</Badge>}
        actions={
          isAdmin &&
          intro && (
            <ButtonLink href={`${guideSites[section].basePath}/${HOME_SLUG}/edit`} variant="secondary">
              Edit page
            </ButtonLink>
          )
        }
      />
      {top}
      {aside ? (
        <div className="grid items-start gap-6 xl:grid-cols-3">
          <div className="xl:col-span-2">{article}</div>
          {aside}
        </div>
      ) : (
        article
      )}
      {intro && <GuidePager section={section} pages={pages} currentId={intro.id} />}
    </div>
  );
}

export async function guidePageMetadata(section: GuideSection, slug: string): Promise<Metadata> {
  const page = await loadGuidePage(section, slug);
  const name = guideSites[section].name;
  return { title: page ? `${page.title} · ${name}` : name };
}

/** One page of a guide, with its sub-pages and previous/next links. */
export async function GuidePageView({ section, slug }: { section: GuideSection; slug: string }) {
  const profile = await requireMember();
  const isAdmin = profile.role === "admin";
  const { basePath, name } = guideSites[section];
  if (slug === HOME_SLUG) redirect(basePath);

  const [page, pages] = await Promise.all([loadGuidePage(section, slug), loadGuidePages(section)]);
  if (!page) notFound();

  const parent = page.parent_id ? pages.find((p) => p.id === page.parent_id) : undefined;
  const subPages = flatten(buildTree(pages)).find((n) => n.id === page.id)?.children ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        back={parent ? { href: guideHref(section, parent.slug), label: parent.title } : { href: basePath, label: name }}
        title={page.title}
        badge={!page.is_published && <Badge tone="amber">Draft (only admins can see it)</Badge>}
        actions={
          isAdmin && (
            <>
              <ButtonLink href={`${basePath}/new?parent=${page.id}`} variant="secondary">
                Add sub-page
              </ButtonLink>
              <ButtonLink href={`${basePath}/${page.slug}/edit`} variant="secondary">
                Edit page
              </ButtonLink>
            </>
          )
        }
      />

      <GuideArticle page={page} />

      {subPages.length > 0 && (
        <Card title="In this section">
          <ul className="space-y-1.5">
            {subPages.map((p) => (
              <li key={p.id}>
                <Link href={guideHref(section, p.slug)} className="text-sm font-medium text-indigo-700 hover:underline">
                  {p.title}
                </Link>
                {!p.is_published && <span className="ml-1 text-xs text-amber-700">(draft)</span>}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <GuidePager section={section} pages={pages} currentId={page.id} />
    </div>
  );
}

/** Admin: add a page (optionally inside another page, from ?parent=…). */
export async function GuideNewView({ section, parent }: { section: GuideSection; parent: string | string[] | undefined }) {
  await requireAdmin();
  const { basePath, name } = guideSites[section];
  const pages = await loadGuidePages(section);
  const parentId = typeof parent === "string" && isUuid(parent) && pages.some((p) => p.id === parent) ? parent : null;
  const parentPage = parentId ? pages.find((p) => p.id === parentId) : undefined;

  return (
    <div className="space-y-6">
      <PageHeader
        back={parentPage ? { href: guideHref(section, parentPage.slug), label: parentPage.title } : { href: basePath, label: name }}
        title="New page"
        description="Add a page to the guide. It appears in the contents on the left."
      />
      <Card>
        <GuidePageForm section={section} parents={parentOptions(flatten(buildTree(pages)))} defaultParentId={parentId} />
      </Card>
    </div>
  );
}

/** Admin: edit or delete a page. */
export async function GuideEditView({ section, slug }: { section: GuideSection; slug: string }) {
  await requireAdmin();
  const [page, pages] = await Promise.all([loadGuidePage(section, slug), loadGuidePages(section)]);
  if (!page) notFound();

  const tree = buildTree(pages);
  const ownSubtree = subtreeIds(tree, page.id); // a page cannot go inside itself or its own sub-pages
  const parents = parentOptions(flatten(tree).filter((p) => !ownSubtree.has(p.id)));
  const subPageCount = pages.filter((p) => p.parent_id === page.id).length;
  const isHome = page.slug === HOME_SLUG;

  return (
    <div className="space-y-6">
      <PageHeader back={{ href: guideHref(section, page.slug), label: page.title }} title={`Edit “${page.title}”`} />
      <Card>
        <GuidePageForm section={section} page={page} parents={parents} isHome={isHome} />
      </Card>

      <Card title="Delete page">
        {isHome ? (
          <p className="text-sm text-slate-600">This is the start page of the guide; it cannot be deleted.</p>
        ) : subPageCount > 0 ? (
          <p className="text-sm text-slate-600">
            This page has {subPageCount} sub-page{subPageCount === 1 ? "" : "s"}. Move or delete them first.
          </p>
        ) : (
          <form action={deleteGuidePage.bind(null, section, page.id)} className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-600">Removes the page, with its images and videos, from the guide for everyone.</p>
            <SubmitButton variant="danger" confirm={`Delete the page “${page.title}” and its images and videos?`}>
              Delete page
            </SubmitButton>
          </form>
        )}
      </Card>
    </div>
  );
}
