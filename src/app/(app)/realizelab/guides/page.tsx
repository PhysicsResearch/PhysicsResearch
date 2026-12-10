import type { Metadata } from "next";
import { GuideHome } from "@/components/guide/views";
import { guideSites } from "@/components/guide/utils";

export const metadata: Metadata = { title: guideSites.realizelab.name };

export default function RealizeLabGuidesHome() {
  return (
    <GuideHome
      section="realizelab"
      title="User guides"
      description="How to use the lab's machines, software and materials: slicing, print settings, laser cutting and more."
    />
  );
}
