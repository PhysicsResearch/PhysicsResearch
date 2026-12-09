"use client";

import { useFormStatus } from "react-dom";
import { type FormEvent, type ReactNode, useTransition } from "react";
import { buttonClass, type ButtonVariant } from "./ui";
import type { FormState } from "@/lib/forms";
import { cn } from "@/lib/utils";

/**
 * onSubmit handler for forms driven by useActionState.
 *
 * Passing an action straight to <form action> makes React clear the form after
 * every submit, even when the server returns a validation error. Submitting
 * through this handler keeps what the user typed.
 */
export function useFormSubmit(dispatch: (formData: FormData) => void) {
  const [, startTransition] = useTransition();
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const formData = new FormData(event.currentTarget, submitter);
    startTransition(() => dispatch(formData));
  };
}

/** Submit button that disables itself while the form is being sent. */
export function SubmitButton({
  children,
  pendingText,
  variant = "primary",
  className,
  confirm,
  name,
  value,
  pending: pendingProp,
  title,
  disabled = false,
}: {
  children: ReactNode;
  pendingText?: string;
  variant?: ButtonVariant;
  className?: string;
  /** Ask for confirmation before submitting. */
  confirm?: string;
  name?: string;
  value?: string;
  /** Pass useActionState's pending flag when the form uses useFormSubmit. */
  pending?: boolean;
  /** Tooltip and accessible name, for icon-only buttons. */
  title?: string;
  /** Disabled even when not pending (e.g. nothing selected yet). */
  disabled?: boolean;
}) {
  const status = useFormStatus();
  const pending = pendingProp ?? status.pending;
  return (
    <button
      type="submit"
      name={name}
      value={value}
      disabled={pending || disabled}
      title={title}
      aria-label={title}
      className={cn(buttonClass[variant], className)}
      onClick={(event) => {
        if (confirm && !window.confirm(confirm)) event.preventDefault();
      }}
    >
      {pending && pendingText ? pendingText : children}
    </button>
  );
}

export function FormMessage({ state }: { state: FormState }) {
  if (state?.error) {
    return (
      <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
        {state.error}
      </p>
    );
  }
  if (state?.success) {
    return (
      <p role="status" className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
        {state.success}
      </p>
    );
  }
  return null;
}
