import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Filament } from "@/lib/types";
import { isUuid, unwrap } from "@/lib/utils";
import { FilamentForm } from "../../filament-form";

export const metadata: Metadata = { title: "Edit filament" };

export default async function EditFilamentPage({ params }: PageProps<"/realizelab/filaments/[id]/edit">) {
  await requireAdmin();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const supabase = await createClient();
  const filament = unwrap<Filament | null>(await supabase.from("filaments").select("*").eq("id", id).maybeSingle());
  if (!filament) notFound();

  return (
    <div className="max-w-3xl">
      <PageHeader title={`Edit ${filament.name}`} back={{ href: `/realizelab/filaments/${id}`, label: filament.name }} />
      <FilamentForm filament={filament} />
    </div>
  );
}
