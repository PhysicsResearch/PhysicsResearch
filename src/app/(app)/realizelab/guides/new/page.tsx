import type { Metadata } from "next";
import { GuideNewView } from "@/components/guide/views";
import { guideSites } from "@/components/guide/utils";

export const metadata: Metadata = { title: `New page · ${guideSites.realizelab.name}` };

export default async function NewRealizeLabGuidePage({ searchParams }: PageProps<"/realizelab/guides/new">) {
  return <GuideNewView section="realizelab" parent={(await searchParams).parent} />;
}
