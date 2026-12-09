import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Badge, ButtonLink, Card, PageHeader } from "@/components/ui";
import { requireMember } from "@/lib/auth";
import { site } from "@/lib/config";
import { loadGuidePage, loadGuidePages } from "../guide";
import { GuideArticle, GuidePager } from "../guide-article";
import { buildTree, flatten, guideHref, HOME_SLUG } from "../guide-utils";

export async function generateMetadata({ params }: PageProps<"/computing/[slug]">): Promise<Metadata> {
  const page = await loadGuidePage((await params).slug);
  return { title: page ? `${page.title} · ${site.clusterName}` : site.clusterName };
}

export default async function GuidePageView({ params }: PageProps<"/computing/[slug]">) {
  const profile = await requireMember();
  const isAdmin = profile.role === "admin";
  const { slug } = await params;
  if (slug === HOME_SLUG) redirect("/computing");

  const [page, pages] = await Promise.all([loadGuidePage(slug), loadGuidePages()]);
  if (!page) notFound();

  const parent = page.parent_id ? pages.find((p) => p.id === page.parent_id) : undefined;
  const node = flatten(buildTree(pages)).find((n) => n.id === page.id);
  const subPages = node?.children ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        back={parent ? { href: guideHref(parent.slug), label: parent.title } : { href: "/computing", label: site.clusterName }}
        title={page.title}
        badge={!page.is_published && <Badge tone="amber">Draft (only admins can see it)</Badge>}
        actions={
          isAdmin && (
            <>
              <ButtonLink href={`/computing/new?parent=${page.id}`} variant="secondary">
                Add sub-page
              </ButtonLink>
              <ButtonLink href={`/computing/${page.slug}/edit`} variant="secondary">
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
                <Link href={guideHref(p.slug)} className="text-sm font-medium text-indigo-700 hover:underline">
                  {p.title}
                </Link>
                {!p.is_published && <span className="ml-1 text-xs text-amber-700">(draft)</span>}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <GuidePager pages={pages} currentId={page.id} />
    </div>
  );
}
