import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SubmitButton } from "@/components/form-controls";
import { Badge, ButtonLink, Card, PageHeader, ProgressBar } from "@/components/ui";
import { displayName, requireMember } from "@/lib/auth";
import { trainingSectionLabel } from "@/lib/config";
import { formatDate, formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { moduleStateLabel, moduleStateTone, moduleStatus, sortParts } from "@/lib/training";
import type { TrainingCompletion, TrainingModule, TrainingPart, TrainingProgress } from "@/lib/types";
import { cn, isUuid, unwrap } from "@/lib/utils";
import { restartModule } from "../actions";
import { assignmentSelect, type MyAssignment } from "../data";

export const metadata: Metadata = { title: "Training" };

type PartRow = TrainingPart & { quiz_questions: { count: number }[] };

export default async function ModulePage({ params, searchParams }: PageProps<"/training/[moduleId]">) {
  const profile = await requireMember();
  const { moduleId } = await params;
  const { completed: justCompleted } = await searchParams;
  if (!isUuid(moduleId)) notFound();

  const supabase = await createClient();
  const [module, rawParts, progress, completions, assignment] = await Promise.all([
    supabase.from("training_modules").select("*").eq("id", moduleId).maybeSingle().then(unwrap<TrainingModule | null>),
    supabase
      .from("training_parts")
      .select("id, module_id, title, sort_order, created_at, quiz_questions(count)")
      .eq("module_id", moduleId)
      .then(unwrap<PartRow[]>),
    supabase.from("training_progress").select("part_id, score, completed_at").eq("user_id", profile.id).then(unwrap<TrainingProgress[]>),
    supabase
      .from("training_completions")
      .select("module_id, completed_at, signed_off_by")
      .eq("user_id", profile.id)
      .eq("module_id", moduleId)
      .order("completed_at", { ascending: false })
      .then(unwrap<TrainingCompletion[]>),
    supabase
      .from("training_assignments")
      .select(assignmentSelect)
      .eq("user_id", profile.id)
      .eq("module_id", moduleId)
      .maybeSingle()
      .then(unwrap<MyAssignment | null>),
  ]);
  if (!module) notFound();

  const parts = sortParts(rawParts);
  const status = moduleStatus(module, parts, progress, completions);
  const progressByPart = new Map(progress.map((p) => [p.part_id, p]));
  const nextPart = parts.find((p) => !progressByPart.has(p.id));
  const allDone = parts.length > 0 && !nextPart;

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        back={{ href: `/training#${module.section}`, label: `Trainings · ${trainingSectionLabel(module.section)}` }}
        title={module.title}
        badge={
          <>
            {!module.is_published && <Badge tone="amber">Draft (only admins can see it)</Badge>}
            {assignment && status.state !== "completed" && <Badge tone="amber">Assigned to you</Badge>}
            <Badge tone={moduleStateTone[status.state]}>{moduleStateLabel[status.state]}</Badge>
          </>
        }
        description={module.description}
        actions={
          profile.role === "admin" && (
            <ButtonLink href={`/training/manage/${module.id}`} variant="secondary">
              Edit training
            </ButtonLink>
          )
        }
      />

      {assignment && status.state !== "completed" && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-5 py-3 text-sm text-amber-900">
          This training was assigned to you{assignment.assigner && ` by ${displayName(assignment.assigner)}`} on{" "}
          {formatDate(assignment.assigned_at)}
          {assignment.note && <>: “{assignment.note}”</>}.
        </p>
      )}

      {justCompleted && status.state === "completed" && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-5 py-4 text-emerald-900">
          <p className="font-semibold">🎉 Training completed!</p>
          <p className="text-sm">Your completion has been recorded{status.validUntil && `. It is valid until ${formatDate(status.validUntil)}`}.</p>
        </div>
      )}

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-48 flex-1 space-y-1.5">
            <ProgressBar value={status.done} total={status.total} />
            <p className="text-sm text-slate-600">
              {status.done} of {status.total} parts completed · pass mark {module.pass_score}%
              {module.valid_months && ` · must be renewed every ${module.valid_months} months`}
            </p>
            {status.completedAt && (
              <p className="text-sm text-slate-600">
                Last completed {formatDateTime(status.completedAt)}
                {status.validUntil &&
                  (status.state === "expired" || status.validUntil < new Date()
                    ? ` · expired ${formatDate(status.validUntil)}`
                    : ` · valid until ${formatDate(status.validUntil)}`)}
              </p>
            )}
          </div>
          {nextPart ? (
            <ButtonLink href={`/training/${module.id}/${nextPart.id}`}>
              {status.done === 0 ? "Start training" : "Continue"} →
            </ButtonLink>
          ) : (
            allDone && (
              <form action={restartModule.bind(null, module.id, parts[0]?.id ?? null)}>
                <SubmitButton
                  variant={status.state === "expired" ? "primary" : "secondary"}
                  confirm="Start this training again? Your completion history is kept."
                >
                  {status.state === "expired" ? "Renew training" : "Retake training"}
                </SubmitButton>
              </form>
            )
          )}
        </div>
      </Card>

      <ol className="space-y-2">
        {parts.map((part, index) => {
          const done = progressByPart.get(part.id);
          const locked = !done && part.id !== nextPart?.id;
          const questionCount = part.quiz_questions[0]?.count ?? 0;
          const body = (
            <>
              <span
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
                  done ? "bg-emerald-100 text-emerald-700" : locked ? "bg-slate-100 text-slate-400" : "bg-indigo-600 text-white",
                )}
              >
                {done ? "✓" : index + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className={cn("font-medium", locked ? "text-slate-400" : "text-slate-900")}>{part.title}</p>
                <p className="text-xs text-slate-500">
                  {questionCount > 0 ? `${questionCount} quiz question${questionCount === 1 ? "" : "s"}` : "Reading"}
                  {done?.score !== null && done?.score !== undefined && ` · scored ${done.score}%`}
                </p>
              </div>
              {locked ? (
                <span className="text-xs text-slate-400">🔒 Locked</span>
              ) : (
                <span className="text-sm text-indigo-600">{done ? "Review" : "Open"} →</span>
              )}
            </>
          );
          return (
            <li key={part.id}>
              {locked ? (
                <div className="flex items-center gap-4 rounded-lg border border-slate-200 bg-white/60 px-4 py-3">{body}</div>
              ) : (
                <Link
                  href={`/training/${module.id}/${part.id}`}
                  className="flex items-center gap-4 rounded-lg border border-slate-200 bg-white px-4 py-3 shadow-sm transition hover:border-indigo-300"
                >
                  {body}
                </Link>
              )}
            </li>
          );
        })}
      </ol>
      {parts.length === 0 && <p className="text-sm text-slate-500">This training has no parts yet.</p>}
    </div>
  );
}
