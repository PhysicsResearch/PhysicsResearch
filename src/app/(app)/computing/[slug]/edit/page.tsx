import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SubmitButton } from "@/components/form-controls";
import { Card, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { site } from "@/lib/config";
import { loadGuidePage, loadGuidePages } from "../../guide";
import { deleteGuidePage } from "../../guide-actions";
import { GuidePageForm } from "../../guide-page-form";
import { buildTree, flatten, guideHref, HOME_SLUG, subtreeIds } from "../../guide-utils";

export const metadata: Metadata = { title: `Edit page · ${site.clusterName}` };

export default async function EditGuidePage({ params }: PageProps<"/computing/[slug]/edit">) {
  await requireAdmin();
  const { slug } = await params;
  const [page, pages] = await Promise.all([loadGuidePage(slug), loadGuidePages()]);
  if (!page) notFound();

  const tree = buildTree(pages);
  const ownSubtree = subtreeIds(tree, page.id); // a page cannot go inside itself or its own sub-pages
  const parents = flatten(tree)
    .filter((p) => !ownSubtree.has(p.id))
    .map((p) => ({ value: p.id, label: `${"   ".repeat(p.depth)}${p.title}` }));
  const subPageCount = pages.filter((p) => p.parent_id === page.id).length;
  const isHome = page.slug === HOME_SLUG;

  return (
    <div className="space-y-6">
      <PageHeader back={{ href: guideHref(page.slug), label: page.title }} title={`Edit “${page.title}”`} />
      <Card>
        <GuidePageForm page={page} parents={parents} isHome={isHome} />
      </Card>

      <Card title="Delete page">
        {isHome ? (
          <p className="text-sm text-slate-600">This is the start page of the guide; it cannot be deleted.</p>
        ) : subPageCount > 0 ? (
          <p className="text-sm text-slate-600">
            This page has {subPageCount} sub-page{subPageCount === 1 ? "" : "s"}. Move or delete them first.
          </p>
        ) : (
          <form action={deleteGuidePage.bind(null, page.id)} className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-600">Removes the page from the guide for everyone.</p>
            <SubmitButton variant="danger" confirm={`Delete the page “${page.title}”?`}>
              Delete page
            </SubmitButton>
          </form>
        )}
      </Card>
    </div>
  );
}
