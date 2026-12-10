import { GuidePageView, guidePageMetadata } from "@/components/guide/views";

export async function generateMetadata({ params }: PageProps<"/computing/[slug]">) {
  return guidePageMetadata("computing", (await params).slug);
}

export default async function ComputingGuidePage({ params }: PageProps<"/computing/[slug]">) {
  return <GuidePageView section="computing" slug={(await params).slug} />;
}
