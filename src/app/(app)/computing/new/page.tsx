import type { Metadata } from "next";
import { Card, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { site } from "@/lib/config";
import { isUuid } from "@/lib/utils";
import { loadGuidePages } from "../guide";
import { GuidePageForm } from "../guide-page-form";
import { buildTree, flatten, guideHref } from "../guide-utils";

export const metadata: Metadata = { title: `New page · ${site.clusterName}` };

export default async function NewGuidePage({ searchParams }: PageProps<"/computing/new">) {
  await requireAdmin();
  const { parent } = await searchParams;
  const pages = await loadGuidePages();
  const order = flatten(buildTree(pages));
  const parentId = typeof parent === "string" && isUuid(parent) && pages.some((p) => p.id === parent) ? parent : null;
  const parentPage = parentId ? pages.find((p) => p.id === parentId) : undefined;

  return (
    <div className="space-y-6">
      <PageHeader
        back={parentPage ? { href: guideHref(parentPage.slug), label: parentPage.title } : { href: "/computing", label: site.clusterName }}
        title="New page"
        description="Add a page to the user guide. It appears in the contents on the left."
      />
      <Card>
        <GuidePageForm
          parents={order.map((p) => ({ value: p.id, label: `${"   ".repeat(p.depth)}${p.title}` }))}
          defaultParentId={parentId}
        />
      </Card>
    </div>
  );
}
