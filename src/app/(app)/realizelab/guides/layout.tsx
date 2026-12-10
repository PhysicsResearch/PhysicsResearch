import type { ReactNode } from "react";
import { GuideLayout } from "@/components/guide/views";

/** RealizeLab → User guides: contents tree on the side, the chosen page next to it. */
export default function RealizeLabGuidesLayout({ children }: { children: ReactNode }) {
  return <GuideLayout section="realizelab">{children}</GuideLayout>;
}
