import type { Metadata } from "next";
import Link from "next/link";
import { Badge, ButtonLink, EmptyState, PageHeader, ProgressBar } from "@/components/ui";
import { requireMember } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { moduleStateLabel, moduleStateTone, moduleStatus } from "@/lib/training";
import type { TrainingCompletion, TrainingModule, TrainingPart, TrainingProgress } from "@/lib/types";
import { unwrap } from "@/lib/utils";

export const metadata: Metadata = { title: "Training" };

export default async function TrainingPage() {
  const profile = await requireMember();
  const isAdmin = profile.role === "admin";
  const supabase = await createClient();

  const [modules, parts, progress, completions] = await Promise.all([
    supabase.from("training_modules").select("*").order("sort_order").order("title").then(unwrap<TrainingModule[]>),
    supabase.from("training_parts").select("id, module_id").then(unwrap<TrainingPart[]>),
    supabase.from("training_progress").select("part_id").eq("user_id", profile.id).then(unwrap<TrainingProgress[]>),
    supabase.from("training_completions").select("module_id, completed_at").eq("user_id", profile.id).then(unwrap<TrainingCompletion[]>),
  ]);

  return (
    <div>
      <PageHeader
        title="Training"
        description="Complete the required trainings before using the lab. Each training is divided into parts; read each part and pass its quiz to continue."
        actions={
          isAdmin && (
            <>
              <ButtonLink href="/realizelab/training/records" variant="secondary">
                Training records
              </ButtonLink>
              <ButtonLink href="/realizelab/training/manage">Manage trainings</ButtonLink>
            </>
          )
        }
      />

      {modules.length === 0 ? (
        <EmptyState title="No trainings available yet.">
          {isAdmin && (
            <Link href="/realizelab/training/manage" className="text-indigo-600 hover:underline">
              Create the first training
            </Link>
          )}
        </EmptyState>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {modules.map((m) => {
            const status = moduleStatus(m, parts, progress, completions);
            return (
              <Link
                key={m.id}
                href={`/realizelab/training/${m.id}`}
                className="group flex flex-col rounded-lg border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-300 hover:shadow"
              >
                <div className="flex items-start justify-between gap-3">
                  <h2 className="font-semibold text-slate-900 group-hover:text-indigo-700">{m.title}</h2>
                  <div className="flex shrink-0 gap-1">
                    {!m.is_published && <Badge tone="amber">Draft</Badge>}
                    <Badge tone={moduleStateTone[status.state]}>{moduleStateLabel[status.state]}</Badge>
                  </div>
                </div>
                {m.description && <p className="mt-1 line-clamp-2 text-sm text-slate-600">{m.description}</p>}
                <div className="mt-4 space-y-1.5">
                  <ProgressBar value={status.done} total={status.total} />
                  <p className="text-xs text-slate-500">
                    {status.done} of {status.total} parts done
                    {m.valid_months && ` · renew every ${m.valid_months} months`}
                    {status.state === "completed" && status.validUntil && ` · valid until ${formatDate(status.validUntil)}`}
                    {status.state === "expired" && status.validUntil && ` · expired ${formatDate(status.validUntil)}`}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
