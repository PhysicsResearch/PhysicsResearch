import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SubmitButton } from "@/components/form-controls";
import { Badge, ButtonLink, Card, PageHeader } from "@/components/ui";
import { displayName, requireAdmin } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { moduleStateLabel, moduleStateTone, moduleStatus, sortParts } from "@/lib/training";
import type { Profile, TrainingAssignment, TrainingCompletion, TrainingModule, TrainingPart, TrainingProgress } from "@/lib/types";
import { isUuid, unwrap } from "@/lib/utils";
import { unassignTraining } from "../../../admin/access-actions";
import { type AccessOption, GrantAccessForm } from "../../../admin/grant-access-form";
import { deleteModule, deletePart, movePart } from "../actions";
import { CreatePartForm, ModuleSettingsForm } from "../forms";

export const metadata: Metadata = { title: "Edit training" };

type PartRow = TrainingPart & { quiz_questions: { count: number }[] };
type Person = Pick<Profile, "id" | "full_name" | "email" | "left_at">;
type AssignmentRow = TrainingAssignment & { person: Person | null; assigner: Pick<Profile, "full_name" | "email"> | null };

export default async function EditModulePage({ params }: PageProps<"/training/manage/[moduleId]">) {
  await requireAdmin();
  const { moduleId } = await params;
  if (!isUuid(moduleId)) notFound();

  const supabase = await createClient();
  const [module, rawParts, people, assignments, progress, completions] = await Promise.all([
    supabase.from("training_modules").select("*").eq("id", moduleId).maybeSingle().then(unwrap<TrainingModule | null>),
    supabase.from("training_parts").select("*, quiz_questions(count)").eq("module_id", moduleId).then(unwrap<PartRow[]>),
    supabase.from("profiles").select("id, full_name, email, left_at").neq("role", "pending").is("left_at", null).order("full_name").then(unwrap<Person[]>),
    supabase
      .from("training_assignments")
      .select(
        "*, person:profiles!training_assignments_user_fkey(id, full_name, email, left_at), assigner:profiles!training_assignments_assigned_by_fkey(full_name, email)",
      )
      .eq("module_id", moduleId)
      .then(unwrap<AssignmentRow[]>),
    supabase.from("training_progress").select("user_id, part_id").then(unwrap<Pick<TrainingProgress, "user_id" | "part_id">[]>),
    supabase
      .from("training_completions")
      .select("user_id, module_id, completed_at")
      .eq("module_id", moduleId)
      .then(unwrap<Pick<TrainingCompletion, "user_id" | "module_id" | "completed_at">[]>),
  ]);
  if (!module) notFound();
  const parts = sortParts(rawParts);

  const statusOf = (userId: string) =>
    moduleStatus(
      module,
      parts,
      progress.filter((p) => p.user_id === userId),
      completions.filter((c) => c.user_id === userId),
    );
  // People who left keep their assignments (see their user page), but are not listed here.
  const sortedAssignments = assignments.filter((a) => !a.person?.left_at).sort((a, b) => displayName(a.person).localeCompare(displayName(b.person)));
  const assignedIds = new Set(assignments.map((a) => a.user_id));
  const personOptions: AccessOption[] = people
    .filter((p) => !assignedIds.has(p.id))
    .map((p) => ({
      value: p.id,
      label: displayName(p),
      hint: statusOf(p.id).state === "completed" ? "Already completed" : undefined,
    }));

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        back={{ href: "/training/manage", label: "Manage trainings" }}
        title={module.title}
        badge={<Badge tone={module.is_published ? "green" : "amber"}>{module.is_published ? "Published" : "Draft"}</Badge>}
        actions={
          <ButtonLink href={`/training/${module.id}`} variant="secondary">
            Preview as user
          </ButtonLink>
        }
      />

      <Card title="Settings">
        <ModuleSettingsForm module={module} />
      </Card>

      <Card title={`Parts (${parts.length})`} bodyClassName="p-0">
        {parts.length === 0 ? (
          <p className="px-5 py-4 text-sm text-slate-500">No parts yet. Add the first one below.</p>
        ) : (
          <ol className="divide-y divide-slate-100">
            {parts.map((part, index) => {
              const questions = part.quiz_questions[0]?.count ?? 0;
              return (
                <li key={part.id} className="flex items-center gap-3 px-5 py-3">
                  <span className="w-6 text-sm font-semibold text-slate-400">{index + 1}</span>
                  <div className="min-w-0 flex-1">
                    <Link href={`/training/manage/${module.id}/${part.id}`} className="font-medium text-indigo-700 hover:underline">
                      {part.title}
                    </Link>
                    <p className="text-xs text-slate-500">{questions > 0 ? `${questions} quiz question${questions === 1 ? "" : "s"}` : "Reading only"}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <form action={movePart.bind(null, module.id, part.id, "up")}>
                      <SubmitButton variant="ghost" className="!px-2 !py-1" title="Move up">
                        ↑
                      </SubmitButton>
                    </form>
                    <form action={movePart.bind(null, module.id, part.id, "down")}>
                      <SubmitButton variant="ghost" className="!px-2 !py-1" title="Move down">
                        ↓
                      </SubmitButton>
                    </form>
                    <form action={deletePart.bind(null, module.id, part.id)}>
                      <SubmitButton
                        variant="dangerGhost"
                        className="!px-2 !py-1 text-xs"
                        confirm={`Delete the part “${part.title}” with its quiz? Users' progress on it is also removed.`}
                      >
                        Delete
                      </SubmitButton>
                    </form>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
        <div className="border-t border-slate-200 px-5 py-4">
          <CreatePartForm moduleId={module.id} />
        </div>
      </Card>

      <Card title={`Assigned to (${sortedAssignments.length})`}>
        <div className="space-y-4">
          {!module.is_published && (
            <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
              This training is a draft: people see it (and their assignment) once it is published.
            </p>
          )}
          {sortedAssignments.length === 0 ? (
            <p className="text-sm text-slate-500">Nobody has been assigned this training yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {sortedAssignments.map((a) => {
                const status = statusOf(a.user_id);
                return (
                  <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link href={`/admin/users/${a.user_id}`} className="font-medium text-indigo-700 hover:underline">
                          {displayName(a.person)}
                        </Link>
                        <Badge tone={moduleStateTone[status.state]}>
                          {moduleStateLabel[status.state]}
                          {status.state === "in_progress" && ` ${status.done}/${status.total}`}
                        </Badge>
                      </div>
                      <p className="text-xs text-slate-500">
                        Assigned {formatDate(a.assigned_at)}
                        {a.assigner && ` by ${displayName(a.assigner)}`}
                        {a.note && ` · ${a.note}`}
                      </p>
                    </div>
                    <form action={unassignTraining.bind(null, a.id)}>
                      <SubmitButton
                        variant="dangerGhost"
                        className="!px-2 !py-1 text-xs"
                        confirm={`Remove “${module.title}” from ${displayName(a.person)}'s assigned trainings? Their progress is kept.`}
                      >
                        Remove
                      </SubmitButton>
                    </form>
                  </li>
                );
              })}
            </ul>
          )}
          <div className="border-t border-slate-100 pt-4">
            <h3 className="mb-2 text-sm font-medium text-slate-700">Assign to people</h3>
            <GrantAccessForm
              kind="training"
              fixed={{ name: "module_id", value: module.id }}
              selectName="user_id"
              noun={{ one: "person", many: "people" }}
              options={personOptions}
            />
          </div>
        </div>
      </Card>

      <Card title="Danger zone">
        <form action={deleteModule.bind(null, module.id)} className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-600">Deleting a training also deletes its parts, quizzes and everyone&apos;s completion records.</p>
          <SubmitButton variant="danger" confirm={`Delete “${module.title}” permanently, including all completion records?`}>
            Delete training
          </SubmitButton>
        </form>
      </Card>
    </div>
  );
}
