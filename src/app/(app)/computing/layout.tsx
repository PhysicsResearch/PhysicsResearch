import type { ReactNode } from "react";
import { GuideLayout } from "@/components/guide/views";

/** Computing & Data is a user guide: contents tree on the side, the chosen page next to it. */
export default function ComputingLayout({ children }: { children: ReactNode }) {
  return <GuideLayout section="computing">{children}</GuideLayout>;
}
