"use client";

import { useActionState, useRef, useState } from "react";
import { FileUpload } from "@/components/file-upload";
import { FormMessage, SubmitButton, useFormSubmit } from "@/components/form-controls";
import { buttonClass, Field, inputClass } from "@/components/ui";
import type { FormState } from "@/lib/forms";
import type { TrainingModule, TrainingPart } from "@/lib/types";
import { cn } from "@/lib/utils";
import { createModule, createPart, saveQuestion, updateModule, updatePart } from "./actions";

type Action = (prev: FormState, formData: FormData) => Promise<FormState>;

/** One text field + button, used to create a module or a part. */
function QuickCreateForm({ action, placeholder, label }: { action: Action; placeholder: string; label: string }) {
  const [state, dispatch, pending] = useActionState(action, undefined);
  const onSubmit = useFormSubmit(dispatch);
  return (
    <form onSubmit={onSubmit} className="space-y-2">
      <div className="flex gap-2">
        <input name="title" required placeholder={placeholder} className={inputClass} aria-label={placeholder} />
        <SubmitButton pending={pending} pendingText="Creating…" className="shrink-0">
          {label}
        </SubmitButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}

export function CreateModuleForm() {
  return <QuickCreateForm action={createModule} placeholder="Title of the new training" label="Create training" />;
}

export function CreatePartForm({ moduleId }: { moduleId: string }) {
  return <QuickCreateForm action={createPart.bind(null, moduleId)} placeholder="Title of the new part" label="Add part" />;
}

export function ModuleSettingsForm({ module }: { module: TrainingModule }) {
  const [state, dispatch, pending] = useActionState(updateModule.bind(null, module.id), undefined);
  const onSubmit = useFormSubmit(dispatch);
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Field label="Title" htmlFor="title" required>
        <input id="title" name="title" required defaultValue={module.title} className={inputClass} />
      </Field>
      <Field label="Description" htmlFor="description" hint="Shown on the training list and at the top of the training.">
        <textarea id="description" name="description" rows={3} defaultValue={module.description} className={inputClass} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Pass mark (%)" htmlFor="pass_score" hint="Score needed on each quiz.">
          <input id="pass_score" name="pass_score" type="number" min={0} max={100} step={1} defaultValue={module.pass_score} className={inputClass} />
        </Field>
        <Field label="Renew every (months)" htmlFor="valid_months" hint="Leave empty if it never expires.">
          <input id="valid_months" name="valid_months" type="number" min={1} step={1} defaultValue={module.valid_months ?? ""} className={inputClass} />
        </Field>
        <Field label="Order" htmlFor="sort_order" hint="Lower numbers are listed first.">
          <input id="sort_order" name="sort_order" type="number" step={1} defaultValue={module.sort_order} className={inputClass} />
        </Field>
      </div>
      <label className="flex items-start gap-3 rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm">
        <input type="checkbox" name="is_published" defaultChecked={module.is_published} className="mt-0.5 h-4 w-4" />
        <span>
          <span className="font-medium text-slate-900">Published</span>
          <span className="block text-slate-500">Members can see and take this training. Unpublished trainings are only visible to admins.</span>
        </span>
      </label>
      <FormMessage state={state} />
      <SubmitButton pending={pending} pendingText="Saving…">
        Save settings
      </SubmitButton>
    </form>
  );
}

export function PartForm({ part }: { part: TrainingPart }) {
  const [state, dispatch, pending] = useActionState(updatePart.bind(null, part.id), undefined);
  const onSubmit = useFormSubmit(dispatch);
  const contentRef = useRef<HTMLTextAreaElement>(null);

  function insertImage(path: string | null) {
    const textarea = contentRef.current;
    if (!path || !textarea) return;
    const snippet = `\n\n![Describe the image](media:${path})\n\n`;
    const position = textarea.selectionStart ?? textarea.value.length;
    textarea.value = textarea.value.slice(0, position) + snippet + textarea.value.slice(position);
    textarea.focus();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Field label="Title" htmlFor="part-title" required>
        <input id="part-title" name="title" required defaultValue={part.title} className={inputClass} />
      </Field>
      <Field
        label="Content"
        htmlFor="content"
        hint={
          <>
            Markdown: <code># Heading</code>, <code>**bold**</code>, <code>- list item</code>, <code>[link](https://…)</code>.
            Uploaded images are inserted where the cursor is.
          </>
        }
      >
        <textarea id="content" ref={contentRef} name="content" rows={16} defaultValue={part.content} className={`${inputClass} font-mono text-[13px]`} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Insert image" hint="Uploads the image and adds it to the content.">
          <ImageInserter onInserted={insertImage} folder={`parts/${part.id}`} />
        </Field>
        <Field label="Video link (optional)" htmlFor="video_url" hint="YouTube and Vimeo links are embedded.">
          <input id="video_url" name="video_url" type="text" inputMode="url" placeholder="https://" defaultValue={part.video_url ?? ""} className={inputClass} />
        </Field>
      </div>
      <FormMessage state={state} />
      <SubmitButton pending={pending} pendingText="Saving…">
        Save part
      </SubmitButton>
    </form>
  );
}

/** Upload button whose only job is to hand the uploaded path to the content editor. */
function ImageInserter({ onInserted, folder }: { onInserted: (path: string | null) => void; folder: string }) {
  const [key, setKey] = useState(0);
  return (
    <FileUpload
      key={key}
      bucket="training-media"
      name="_ignored_image"
      folder={folder}
      accept="image/*"
      onUploaded={(path) => {
        onInserted(path);
        setKey((k) => k + 1);
      }}
    />
  );
}

export type EditableQuestion = {
  id: string;
  prompt: string;
  kind: "single" | "multiple";
  options: string[];
  correct: number[];
  explanation: string;
  image_path: string | null;
  imageUrl: string | null;
};

export function QuestionEditor({
  partId,
  question,
  number,
}: {
  partId: string;
  question?: EditableQuestion;
  number?: number;
}) {
  const [state, dispatch, pending] = useActionState(saveQuestion.bind(null, partId, question?.id ?? null), undefined);
  const onSubmit = useFormSubmit(dispatch);
  const isNew = !question;

  const initial = () => ({
    prompt: question?.prompt ?? "",
    kind: question?.kind ?? ("multiple" as "single" | "multiple"),
    options: question?.options.length ? question.options : ["", "", ""],
    correct: question?.correct ?? [],
    explanation: question?.explanation ?? "",
    image_path: question?.image_path ?? null,
  });
  const [q, setQ] = useState(initial);

  function toggleCorrect(index: number) {
    setQ((current) => {
      if (current.kind === "single") return { ...current, correct: [index] };
      const has = current.correct.includes(index);
      return { ...current, correct: has ? current.correct.filter((i) => i !== index) : [...current.correct, index] };
    });
  }

  function removeOption(index: number) {
    setQ((current) => ({
      ...current,
      options: current.options.filter((_, i) => i !== index),
      correct: current.correct.filter((i) => i !== index).map((i) => (i > index ? i - 1 : i)),
    }));
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <input type="hidden" name="payload" value={JSON.stringify(q)} />
      <div className="flex flex-wrap items-start gap-3">
        <Field label={isNew ? "New question" : `Question ${number}`} htmlFor={`prompt-${question?.id ?? "new"}`} className="min-w-64 flex-1">
          <textarea
            id={`prompt-${question?.id ?? "new"}`}
            rows={2}
            value={q.prompt}
            onChange={(e) => setQ({ ...q, prompt: e.target.value })}
            className={inputClass}
            placeholder="Type the question…"
          />
        </Field>
        <Field label="Answer type" htmlFor={`kind-${question?.id ?? "new"}`}>
          <select
            id={`kind-${question?.id ?? "new"}`}
            value={q.kind}
            onChange={(e) => {
              const kind = e.target.value as "single" | "multiple";
              setQ({ ...q, kind, correct: kind === "single" ? q.correct.slice(0, 1) : q.correct });
            }}
            className={inputClass}
          >
            <option value="multiple">Select all that apply</option>
            <option value="single">One answer</option>
          </select>
        </Field>
      </div>

      <div>
        <p className="mb-1 text-sm font-medium text-slate-700">Options — tick the correct one{q.kind === "multiple" ? "s" : ""}</p>
        <div className="space-y-2">
          {q.options.map((option, index) => {
            const correct = q.correct.includes(index);
            return (
              <div key={index} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleCorrect(index)}
                  className={cn(
                    "flex h-9 w-24 shrink-0 items-center justify-center rounded-md border text-xs font-medium",
                    correct ? "border-emerald-400 bg-emerald-50 text-emerald-700" : "border-slate-300 text-slate-500 hover:bg-slate-50",
                  )}
                  aria-pressed={correct}
                >
                  {correct ? "✓ Correct" : "Wrong"}
                </button>
                <input
                  value={option}
                  onChange={(e) => setQ({ ...q, options: q.options.map((o, i) => (i === index ? e.target.value : o)) })}
                  className={inputClass}
                  placeholder={`Option ${index + 1}`}
                  aria-label={`Option ${index + 1}`}
                />
                <button type="button" onClick={() => removeOption(index)} className={buttonClass.ghost} aria-label="Remove option" title="Remove option">
                  ✕
                </button>
              </div>
            );
          })}
        </div>
        <button type="button" onClick={() => setQ({ ...q, options: [...q.options, ""] })} className={`${buttonClass.secondary} mt-2`}>
          + Add option
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Explanation (optional)" htmlFor={`expl-${question?.id ?? "new"}`} hint="Shown after the user passes the quiz.">
          <textarea
            id={`expl-${question?.id ?? "new"}`}
            rows={2}
            value={q.explanation}
            onChange={(e) => setQ({ ...q, explanation: e.target.value })}
            className={inputClass}
          />
        </Field>
        <Field label="Image (optional)">
          {question?.imageUrl && q.image_path === question.image_path && (
            // eslint-disable-next-line @next/next/no-img-element -- signed Supabase URL
            <img src={question.imageUrl} alt="" className="mb-2 max-h-32 rounded border border-slate-200" />
          )}
          <FileUpload
            bucket="training-media"
            name="_question_image"
            folder="questions"
            accept="image/*"
            initialPath={q.image_path}
            onUploaded={(path) => setQ((current) => ({ ...current, image_path: path }))}
          />
        </Field>
      </div>

      <FormMessage state={state} />
      <SubmitButton pending={pending} pendingText="Saving…">
        {isNew ? "Add question" : "Save question"}
      </SubmitButton>
    </form>
  );
}
