import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SubmitButton } from "@/components/form-controls";
import { ButtonLink, Card, PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { MEDIA_BUCKET, signedUrls } from "@/lib/media";
import { createClient } from "@/lib/supabase/server";
import { sortParts } from "@/lib/training";
import type { QuizAnswerKey, QuizQuestion, TrainingModule, TrainingPart } from "@/lib/types";
import { isUuid, unwrap } from "@/lib/utils";
import { deleteQuestion, moveQuestion } from "../../actions";
import { type EditableQuestion, PartForm, QuestionEditor } from "../../forms";

export const metadata: Metadata = { title: "Edit part" };

export default async function EditPartPage({ params }: PageProps<"/realizelab/training/manage/[moduleId]/[partId]">) {
  await requireAdmin();
  const { moduleId, partId } = await params;
  if (!isUuid(moduleId) || !isUuid(partId)) notFound();

  const supabase = await createClient();
  const [module, part, rawQuestions, keys] = await Promise.all([
    supabase.from("training_modules").select("id, title").eq("id", moduleId).maybeSingle().then(unwrap<Pick<TrainingModule, "id" | "title"> | null>),
    supabase.from("training_parts").select("*").eq("id", partId).eq("module_id", moduleId).maybeSingle().then(unwrap<TrainingPart | null>),
    supabase.from("quiz_questions").select("*").eq("part_id", partId).then(unwrap<QuizQuestion[]>),
    supabase
      .from("quiz_answer_keys")
      .select("question_id, correct, explanation, quiz_questions!inner(part_id)")
      .eq("quiz_questions.part_id", partId)
      .then(unwrap<QuizAnswerKey[]>),
  ]);
  if (!module || !part) notFound();

  const questions = sortParts(rawQuestions);
  const keyByQuestion = new Map(keys.map((k) => [k.question_id, k]));
  const imageUrls = await signedUrls(supabase, MEDIA_BUCKET, questions.map((q) => q.image_path));
  const editable: EditableQuestion[] = questions.map((q) => ({
    id: q.id,
    prompt: q.prompt,
    kind: q.kind,
    options: q.options,
    correct: keyByQuestion.get(q.id)?.correct ?? [],
    explanation: keyByQuestion.get(q.id)?.explanation ?? "",
    image_path: q.image_path,
    imageUrl: q.image_path ? (imageUrls.get(q.image_path) ?? null) : null,
  }));
  const missingKeys = editable.filter((q) => q.correct.length === 0).length;

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        back={{ href: `/realizelab/training/manage/${module.id}`, label: module.title }}
        title={part.title}
        actions={
          <ButtonLink href={`/realizelab/training/${module.id}/${part.id}`} variant="secondary">
            Preview as user
          </ButtonLink>
        }
      />

      <Card title="Content">
        <PartForm part={part} />
      </Card>

      <Card title={`Quiz (${questions.length} question${questions.length === 1 ? "" : "s"})`}>
        <p className="mb-4 text-sm text-slate-600">
          Users must reach the training&apos;s pass mark to complete this part. A part without questions is completed by
          confirming it has been read.
        </p>
        {missingKeys > 0 && (
          <p className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            {missingKeys} question{missingKeys === 1 ? " has" : "s have"} no correct answer marked.
          </p>
        )}
        <div className="space-y-4">
          {editable.map((q, index) => (
            <div key={q.id} className="rounded-lg border border-slate-200 p-4">
              <QuestionEditor partId={part.id} question={q} number={index + 1} />
              <div className="mt-3 flex items-center justify-end gap-1 border-t border-slate-100 pt-3">
                <form action={moveQuestion.bind(null, part.id, q.id, "up")}>
                  <SubmitButton variant="ghost" className="!px-2 !py-1" title="Move up">
                    ↑
                  </SubmitButton>
                </form>
                <form action={moveQuestion.bind(null, part.id, q.id, "down")}>
                  <SubmitButton variant="ghost" className="!px-2 !py-1" title="Move down">
                    ↓
                  </SubmitButton>
                </form>
                <form action={deleteQuestion.bind(null, q.id)}>
                  <SubmitButton variant="dangerGhost" className="!px-2 !py-1 text-xs" confirm="Delete this question?">
                    Delete question
                  </SubmitButton>
                </form>
              </div>
            </div>
          ))}
          <div className="rounded-lg border border-dashed border-indigo-300 bg-indigo-50/40 p-4">
            {/* Re-created after each added question, so it starts empty again. */}
            <QuestionEditor key={`new-${questions.length}`} partId={part.id} />
          </div>
        </div>
      </Card>
    </div>
  );
}
