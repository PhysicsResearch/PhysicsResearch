import { GuidePageView, guidePageMetadata } from "@/components/guide/views";

export async function generateMetadata({ params }: PageProps<"/realizelab/guides/[slug]">) {
  return guidePageMetadata("realizelab", (await params).slug);
}

export default async function RealizeLabGuidePage({ params }: PageProps<"/realizelab/guides/[slug]">) {
  return <GuidePageView section="realizelab" slug={(await params).slug} />;
}
