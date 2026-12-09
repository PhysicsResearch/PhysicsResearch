import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { trainingSections } from "@/lib/config";
import { createClient } from "@/lib/supabase/server";
import type { TrainingModule } from "@/lib/types";
import { unwrap } from "@/lib/utils";
import { CreateModuleForm } from "./forms";

export const metadata: Metadata = { title: "Manage trainings" };

type Row = TrainingModule & { training_parts: { count: number }[] };

export default async function ManageTrainingsPage() {
  await requireAdmin();
  const supabase = await createClient();
  const modules = unwrap<Row[]>(
    await supabase.from("training_modules").select("*, training_parts(count)").order("sort_order").order("title"),
  );

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        back={{ href: "/training", label: "Trainings" }}
        title="Manage trainings"
        description="A training is divided into parts. Each part has text (and optionally images or a video) and can end with a quiz."
      />

      <Card title="New training">
        <CreateModuleForm />
      </Card>

      {modules.length === 0 ? (
        <EmptyState title="No trainings yet." />
      ) : (
        trainingSections.map((section) => {
          const inSection = modules.filter((m) => m.section === section.value);
          return (
            <section key={section.value} className="space-y-2">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">{section.label}</h2>
              {inSection.length === 0 ? (
                <p className="text-sm text-slate-500">No trainings yet.</p>
              ) : (
                <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white shadow-sm">
                  {inSection.map((m) => (
                    <li key={m.id} className="flex items-center justify-between gap-4 px-5 py-4">
                      <div className="min-w-0">
                        <Link href={`/training/manage/${m.id}`} className="font-medium text-indigo-700 hover:underline">
                          {m.title}
                        </Link>
                        <p className="text-xs text-slate-500">
                          {m.training_parts[0]?.count ?? 0} parts · pass mark {m.pass_score}%
                          {m.valid_months ? ` · renew every ${m.valid_months} months` : " · never expires"}
                        </p>
                      </div>
                      <Badge tone={m.is_published ? "green" : "amber"}>{m.is_published ? "Published" : "Draft"}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })
      )}
    </div>
  );
}
