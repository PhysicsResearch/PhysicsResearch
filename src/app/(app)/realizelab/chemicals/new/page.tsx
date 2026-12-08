import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { ChemicalForm } from "../chemical-form";

export const metadata: Metadata = { title: "Add chemical" };

export default async function NewChemicalPage() {
  await requireAdmin();
  return (
    <div className="max-w-3xl">
      <PageHeader title="Add chemical" back={{ href: "/realizelab/chemicals", label: "Chemicals" }} />
      <ChemicalForm />
    </div>
  );
}
