import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SubmitButton } from "@/components/form-controls";
import { Markdown } from "@/components/markdown";
import { Badge, ButtonLink, Card, PageHeader } from "@/components/ui";
import { requireMember } from "@/lib/auth";
import { MEDIA_BUCKET, resolveMediaLinks, signedUrls } from "@/lib/media";
import { createClient } from "@/lib/supabase/server";
import { sortParts } from "@/lib/training";
import type { QuizQuestion, TrainingModule, TrainingPart, TrainingProgress } from "@/lib/types";
import { isUuid, unwrap, videoEmbedUrl } from "@/lib/utils";
import { completePart } from "../../actions";
import { Quiz } from "./quiz";

export const metadata: Metadata = { title: "Training" };

export default async function PartPage({ params }: PageProps<"/realizelab/training/[moduleId]/[partId]">) {
  const profile = await requireMember();
  const { moduleId, partId } = await params;
  if (!isUuid(moduleId) || !isUuid(partId)) notFound();

  const supabase = await createClient();
  const [module, rawParts, progress, questions] = await Promise.all([
    supabase.from("training_modules").select("*").eq("id", moduleId).maybeSingle().then(unwrap<TrainingModule | null>),
    supabase.from("training_parts").select("*").eq("module_id", moduleId).then(unwrap<TrainingPart[]>),
    supabase.from("training_progress").select("part_id, score").eq("user_id", profile.id).then(unwrap<TrainingProgress[]>),
    supabase
      .from("quiz_questions")
      .select("id, prompt, kind, options, image_path, sort_order, created_at")
      .eq("part_id", partId)
      .order("sort_order")
      .order("created_at")
      .then(unwrap<QuizQuestion[]>),
  ]);

  const parts = sortParts(rawParts);
  const index = parts.findIndex((p) => p.id === partId);
  if (!module || index === -1) notFound();
  const part = parts[index];

  const moduleHref = `/realizelab/training/${moduleId}`;
  const doneIds = new Set(progress.map((p) => p.part_id));
  const myProgress = progress.find((p) => p.part_id === partId);
  const firstMissing = parts.slice(0, index).find((p) => !doneIds.has(p.id));
  const previous = parts[index - 1];
  const next = parts[index + 1];
  const nextHref = next ? `${moduleHref}/${next.id}` : null;

  if (firstMissing) {
    return (
      <div className="max-w-3xl">
        <PageHeader back={{ href: moduleHref, label: module.title }} title={part.title} />
        <Card>
          <p className="text-slate-700">🔒 This part unlocks after you complete the previous parts.</p>
          <ButtonLink href={`${moduleHref}/${firstMissing.id}`} className="mt-4">
            Go to “{firstMissing.title}”
          </ButtonLink>
        </Card>
      </div>
    );
  }

  const [content, imageUrls] = await Promise.all([
    resolveMediaLinks(supabase, part.content),
    signedUrls(supabase, MEDIA_BUCKET, questions.map((q) => q.image_path)),
  ]);
  const embed = videoEmbedUrl(part.video_url);

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader
        back={{ href: moduleHref, label: module.title }}
        title={part.title}
        badge={
          <>
            <Badge tone="gray">
              Part {index + 1} of {parts.length}
            </Badge>
            {myProgress && <Badge tone="green">Completed</Badge>}
          </>
        }
      />

      {(content.trim() || part.video_url) && (
        <Card>
          {content.trim() && <Markdown>{content}</Markdown>}
          {part.video_url &&
            (embed ? (
              <div className="mt-4 aspect-video overflow-hidden rounded-md border border-slate-200">
                <iframe
                  src={embed}
                  title={`Video: ${part.title}`}
                  className="h-full w-full"
                  allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            ) : (
              <p className="mt-4 text-sm">
                <a href={part.video_url} target="_blank" rel="noopener noreferrer" className="text-indigo-600 hover:underline">
                  Watch the video ↗
                </a>
              </p>
            ))}
        </Card>
      )}

      {questions.length > 0 ? (
        <section>
          <h2 className="mb-3 text-lg font-semibold text-slate-900">Quiz</h2>
          <Quiz
            partId={part.id}
            passScore={module.pass_score}
            alreadyPassed={Boolean(myProgress)}
            previousScore={myProgress?.score ?? null}
            nextHref={nextHref}
            moduleHref={moduleHref}
            questions={questions.map((q) => ({
              id: q.id,
              prompt: q.prompt,
              kind: q.kind,
              options: q.options,
              imageUrl: q.image_path ? (imageUrls.get(q.image_path) ?? null) : null,
            }))}
          />
        </section>
      ) : myProgress ? (
        <p className="text-sm font-medium text-emerald-700">✓ You have completed this part.</p>
      ) : (
        <form action={completePart.bind(null, module.id, part.id, next?.id ?? null)}>
          <SubmitButton pendingText="Saving…">
            I have read and understood this part{next ? " — continue" : " — finish training"}
          </SubmitButton>
        </form>
      )}

      <nav className="flex items-center justify-between border-t border-slate-200 pt-4 text-sm">
        {previous ? (
          <Link href={`${moduleHref}/${previous.id}`} className="text-slate-600 hover:text-slate-900">
            ← {previous.title}
          </Link>
        ) : (
          <span />
        )}
        {next && myProgress ? (
          <Link href={`${moduleHref}/${next.id}`} className="font-medium text-indigo-600 hover:text-indigo-800">
            {next.title} →
          </Link>
        ) : (
          <Link href={moduleHref} className="text-slate-600 hover:text-slate-900">
            Training overview
          </Link>
        )}
      </nav>
    </div>
  );
}
