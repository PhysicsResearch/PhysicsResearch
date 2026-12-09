"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { buttonClass } from "@/components/ui";
import type { QuizResult } from "@/lib/types";
import { cn } from "@/lib/utils";
import { submitQuizAnswers } from "../../actions";

export type QuizQuestionView = {
  id: string;
  prompt: string;
  kind: "single" | "multiple";
  options: string[];
  imageUrl: string | null;
};

export function Quiz({
  partId,
  questions,
  passScore,
  alreadyPassed,
  previousScore,
  nextHref,
  moduleHref,
}: {
  partId: string;
  questions: QuizQuestionView[];
  passScore: number;
  alreadyPassed: boolean;
  previousScore: number | null;
  nextHref: string | null;
  moduleHref: string;
}) {
  const [answers, setAnswers] = useState<Record<string, number[]>>({});
  const [result, setResult] = useState<QuizResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showQuiz, setShowQuiz] = useState(!alreadyPassed);
  const [pending, startTransition] = useTransition();

  const resultsById = new Map(result?.results.map((r) => [r.question_id, r]));
  const unanswered = questions.filter((q) => !(answers[q.id]?.length > 0)).length;
  const locked = pending || result !== null;

  function toggle(question: QuizQuestionView, index: number) {
    if (locked) return;
    setAnswers((current) => {
      const selected = current[question.id] ?? [];
      if (question.kind === "single") return { ...current, [question.id]: [index] };
      return {
        ...current,
        [question.id]: selected.includes(index) ? selected.filter((i) => i !== index) : [...selected, index],
      };
    });
  }

  function submit() {
    if (unanswered > 0) {
      setError(`Please answer all questions (${unanswered} left).`);
      return;
    }
    setError(null);
    startTransition(async () => {
      const response = await submitQuizAnswers(partId, answers);
      if (response.error) setError(response.error);
      else if (response.result) {
        setResult(response.result);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });
  }

  function tryAgain() {
    setResult(null);
    setError(null);
  }

  if (!showQuiz) {
    return (
      <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-5">
        <p className="font-semibold text-emerald-900">✓ You passed this quiz{previousScore !== null && ` with ${previousScore}%`}.</p>
        <div className="mt-3 flex flex-wrap gap-3">
          <Link href={nextHref ?? moduleHref} className={buttonClass.primary}>
            {nextHref ? "Next part →" : "Back to training overview"}
          </Link>
          <button type="button" className={buttonClass.secondary} onClick={() => setShowQuiz(true)}>
            Practice the quiz again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {result && (
        <div
          className={cn(
            "rounded-lg border p-5",
            result.passed ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-amber-200 bg-amber-50 text-amber-900",
          )}
          role="status"
        >
          <p className="text-lg font-semibold">
            {result.passed ? (result.module_completed ? "🎉 Training completed!" : "✓ Passed!") : "Not passed yet"}
          </p>
          <p className="text-sm">
            You scored {result.score}% ({result.correct} of {result.total} correct). The pass mark is {result.pass_score}%.
            {!result.passed &&
              " The questions marked below were not answered correctly. Go over the material again and retry: you can try as often as you need."}
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            {result.passed ? (
              <Link href={result.module_completed ? `${moduleHref}?completed=1` : (nextHref ?? moduleHref)} className={buttonClass.primary}>
                {result.module_completed ? "View training" : nextHref ? "Next part →" : "Back to training overview"}
              </Link>
            ) : (
              <button type="button" className={buttonClass.primary} onClick={tryAgain}>
                Try again
              </button>
            )}
          </div>
        </div>
      )}

      {questions.map((question, qIndex) => {
        const selected = answers[question.id] ?? [];
        const graded = resultsById.get(question.id);
        return (
          <fieldset
            key={question.id}
            className={cn(
              "rounded-lg border bg-white p-5 shadow-sm",
              graded ? (graded.correct ? "border-emerald-300" : "border-red-300") : "border-slate-200",
            )}
          >
            <legend className="sr-only">Question {qIndex + 1}</legend>
            <div className="flex items-start justify-between gap-3">
              <p className="font-medium text-slate-900">
                <span className="mr-2 text-slate-400">{qIndex + 1}.</span>
                {question.prompt}
              </p>
              {graded && (
                <span className={cn("shrink-0 text-sm font-semibold", graded.correct ? "text-emerald-700" : "text-red-600")}>
                  {graded.correct ? "✓ Correct" : "✗ Incorrect"}
                </span>
              )}
            </div>
            {question.kind === "multiple" && <p className="mt-1 text-xs text-slate-500">Select all that apply.</p>}
            {question.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element -- signed Supabase URL
              <img src={question.imageUrl} alt="" className="mt-3 max-h-72 rounded-md border border-slate-200" />
            )}
            <div className="mt-3 space-y-2">
              {question.options.map((option, index) => {
                const checked = selected.includes(index);
                const isAnswer = graded?.answer?.includes(index);
                return (
                  <label
                    key={index}
                    className={cn(
                      "flex cursor-pointer items-start gap-3 rounded-md border px-3 py-2 text-sm transition-colors",
                      checked ? "border-indigo-400 bg-indigo-50" : "border-slate-200 hover:bg-slate-50",
                      locked && "cursor-default",
                      isAnswer && "border-emerald-400 bg-emerald-50",
                    )}
                  >
                    <input
                      type={question.kind === "single" ? "radio" : "checkbox"}
                      name={question.id}
                      checked={checked}
                      onChange={() => toggle(question, index)}
                      disabled={locked}
                      className="mt-0.5 h-4 w-4"
                    />
                    <span className="flex-1 text-slate-800">{option}</span>
                    {isAnswer && <span className="text-xs font-medium text-emerald-700">Correct answer</span>}
                  </label>
                );
              })}
            </div>
            {graded?.explanation && <p className="mt-3 rounded-md bg-slate-50 px-3 py-2 text-sm text-slate-700">{graded.explanation}</p>}
          </fieldset>
        );
      })}

      {error && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      {!result && (
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" className={buttonClass.primary} onClick={submit} disabled={pending}>
            {pending ? "Checking…" : "Submit answers"}
          </button>
          <span className="text-sm text-slate-500">
            Pass mark {passScore}% · {questions.length - unanswered} of {questions.length} answered
          </span>
        </div>
      )}
    </div>
  );
}
