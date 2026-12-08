import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { FilamentForm } from "../filament-form";

export const metadata: Metadata = { title: "Add filament" };

export default async function NewFilamentPage() {
  await requireAdmin();
  return (
    <div className="max-w-3xl">
      <PageHeader title="Add filament" back={{ href: "/realizelab/filaments", label: "Filaments" }} />
      <FilamentForm />
    </div>
  );
}
