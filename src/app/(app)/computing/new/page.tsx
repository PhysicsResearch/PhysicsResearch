import type { Metadata } from "next";
import { GuideNewView } from "@/components/guide/views";
import { site } from "@/lib/config";

export const metadata: Metadata = { title: `New page · ${site.clusterName}` };

export default async function NewComputingGuidePage({ searchParams }: PageProps<"/computing/new">) {
  return <GuideNewView section="computing" parent={(await searchParams).parent} />;
}
