import type { Metadata } from "next";
import { GuideEditView } from "@/components/guide/views";
import { guideSites } from "@/components/guide/utils";

export const metadata: Metadata = { title: `Edit page · ${guideSites.realizelab.name}` };

export default async function EditRealizeLabGuidePage({ params }: PageProps<"/realizelab/guides/[slug]/edit">) {
  return <GuideEditView section="realizelab" slug={(await params).slug} />;
}
