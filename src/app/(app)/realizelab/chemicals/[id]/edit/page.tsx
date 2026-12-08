import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Chemical } from "@/lib/types";
import { isUuid, unwrap } from "@/lib/utils";
import { ChemicalForm } from "../../chemical-form";

export const metadata: Metadata = { title: "Edit chemical" };

export default async function EditChemicalPage({ params }: PageProps<"/realizelab/chemicals/[id]/edit">) {
  await requireAdmin();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const supabase = await createClient();
  const chemical = unwrap<Chemical | null>(await supabase.from("chemicals").select("*").eq("id", id).maybeSingle());
  if (!chemical) notFound();

  return (
    <div className="max-w-3xl">
      <PageHeader title={`Edit ${chemical.name}`} back={{ href: `/realizelab/chemicals/${id}`, label: chemical.name }} />
      <ChemicalForm chemical={chemical} />
    </div>
  );
}
