import type { Metadata } from "next";
import { GuideEditView } from "@/components/guide/views";
import { site } from "@/lib/config";

export const metadata: Metadata = { title: `Edit page · ${site.clusterName}` };

export default async function EditComputingGuidePage({ params }: PageProps<"/computing/[slug]/edit">) {
  return <GuideEditView section="computing" slug={(await params).slug} />;
}
