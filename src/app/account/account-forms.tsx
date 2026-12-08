"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton, useFormSubmit } from "@/components/form-controls";
import { Field, inputClass } from "@/components/ui";
import { updateName, updatePassword } from "./actions";

export function NameForm({ fullName }: { fullName: string }) {
  const [state, dispatch, pending] = useActionState(updateName, undefined);
  const onSubmit = useFormSubmit(dispatch);
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Field label="Full name" htmlFor="full_name">
        <input id="full_name" name="full_name" defaultValue={fullName} required className={inputClass} />
      </Field>
      <FormMessage state={state} />
      <SubmitButton pending={pending} pendingText="Saving…">Save name</SubmitButton>
    </form>
  );
}

export function PasswordForm() {
  const [state, dispatch, pending] = useActionState(updatePassword, undefined);
  const onSubmit = useFormSubmit(dispatch);
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Field label="New password" htmlFor="password" hint="At least 8 characters.">
        <input id="password" name="password" type="password" autoComplete="new-password" minLength={8} required className={inputClass} />
      </Field>
      <Field label="Repeat new password" htmlFor="confirm">
        <input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} required className={inputClass} />
      </Field>
      <FormMessage state={state} />
      <SubmitButton pending={pending} pendingText="Saving…">Change password</SubmitButton>
    </form>
  );
}
