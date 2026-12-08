import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { TrainingModule } from "@/lib/types";
import { unwrap } from "@/lib/utils";
import { MachineForm } from "../machine-form";

export const metadata: Metadata = { title: "Add machine" };

export default async function NewMachinePage() {
  await requireAdmin();
  const supabase = await createClient();
  const modules = unwrap<TrainingModule[]>(await supabase.from("training_modules").select("id, title").order("title"));

  return (
    <div className="max-w-3xl">
      <PageHeader title="Add machine" back={{ href: "/realizelab/machines", label: "Machines" }} />
      <MachineForm modules={modules} />
    </div>
  );
}
