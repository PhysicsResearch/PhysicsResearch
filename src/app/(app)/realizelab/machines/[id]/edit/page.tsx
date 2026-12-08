import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { Machine, TrainingModule } from "@/lib/types";
import { isUuid, unwrap } from "@/lib/utils";
import { MachineForm } from "../../machine-form";

export const metadata: Metadata = { title: "Edit machine" };

export default async function EditMachinePage({ params }: PageProps<"/realizelab/machines/[id]/edit">) {
  await requireAdmin();
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const supabase = await createClient();
  const [machine, modules] = await Promise.all([
    supabase.from("machines").select("*").eq("id", id).maybeSingle().then(unwrap<Machine | null>),
    supabase.from("training_modules").select("id, title").order("title").then(unwrap<TrainingModule[]>),
  ]);
  if (!machine) notFound();

  return (
    <div className="max-w-3xl">
      <PageHeader title={`Edit ${machine.name}`} back={{ href: `/realizelab/machines/${id}`, label: machine.name }} />
      <MachineForm machine={machine} modules={modules} />
    </div>
  );
}
