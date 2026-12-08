import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SubmitButton } from "@/components/form-controls";
import { Badge, ButtonLink, Card, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { sortParts } from "@/lib/training";
import type { TrainingModule, TrainingPart } from "@/lib/types";
import { isUuid, unwrap } from "@/lib/utils";
import { deleteModule, deletePart, movePart } from "../actions";
import { CreatePartForm, ModuleSettingsForm } from "../forms";

export const metadata: Metadata = { title: "Edit training" };

type PartRow = TrainingPart & { quiz_questions: { count: number }[] };

export default async function EditModulePage({ params }: PageProps<"/realizelab/training/manage/[moduleId]">) {
  await requireAdmin();
  const { moduleId } = await params;
  if (!isUuid(moduleId)) notFound();

  const supabase = await createClient();
  const [module, rawParts] = await Promise.all([
    supabase.from("training_modules").select("*").eq("id", moduleId).maybeSingle().then(unwrap<TrainingModule | null>),
    supabase.from("training_parts").select("*, quiz_questions(count)").eq("module_id", moduleId).then(unwrap<PartRow[]>),
  ]);
  if (!module) notFound();
  const parts = sortParts(rawParts);

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        back={{ href: "/realizelab/training/manage", label: "Manage trainings" }}
        title={module.title}
        badge={<Badge tone={module.is_published ? "green" : "amber"}>{module.is_published ? "Published" : "Draft"}</Badge>}
        actions={
          <ButtonLink href={`/realizelab/training/${module.id}`} variant="secondary">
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
                    <Link href={`/realizelab/training/manage/${module.id}/${part.id}`} className="font-medium text-indigo-700 hover:underline">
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
