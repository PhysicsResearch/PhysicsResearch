"use client";

import { useActionState, useState } from "react";
import { FormMessage, SubmitButton, useFormSubmit } from "@/components/form-controls";
import { Field, inputClass } from "@/components/ui";
import { cn } from "@/lib/utils";
import { requestPasswordReset, signIn, signUp } from "./actions";

type Mode = "signin" | "signup" | "reset";

export function LoginForm({ next }: { next?: string }) {
  const [mode, setMode] = useState<Mode>("signin");

  return (
    <div>
      {mode !== "reset" && (
        <div className="mb-6 grid grid-cols-2 rounded-lg bg-slate-100 p-1 text-sm font-medium">
          {(["signin", "signup"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={cn("rounded-md py-2 transition-colors", mode === m ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800")}
            >
              {m === "signin" ? "Sign in" : "Create account"}
            </button>
          ))}
        </div>
      )}

      {mode === "signin" && <SignInForm next={next} onForgot={() => setMode("reset")} />}
      {mode === "signup" && <SignUpForm />}
      {mode === "reset" && <ResetForm onBack={() => setMode("signin")} />}
    </div>
  );
}

function SignInForm({ next, onForgot }: { next?: string; onForgot: () => void }) {
  const [state, dispatch, pending] = useActionState(signIn, undefined);
  const onSubmit = useFormSubmit(dispatch);
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <input type="hidden" name="next" value={next ?? ""} />
      <Field label="Email" htmlFor="email">
        <input id="email" name="email" type="email" autoComplete="email" required className={inputClass} />
      </Field>
      <Field label="Password" htmlFor="password">
        <input id="password" name="password" type="password" autoComplete="current-password" required className={inputClass} />
      </Field>
      <FormMessage state={state} />
      <SubmitButton className="w-full" pending={pending} pendingText="Signing in…">
        Sign in
      </SubmitButton>
      <button type="button" onClick={onForgot} className="w-full text-center text-sm text-slate-500 hover:text-slate-800">
        Forgot your password?
      </button>
    </form>
  );
}

function SignUpForm() {
  const [state, dispatch, pending] = useActionState(signUp, undefined);
  const onSubmit = useFormSubmit(dispatch);
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <Field label="Full name" htmlFor="full_name">
        <input id="full_name" name="full_name" autoComplete="name" required className={inputClass} />
      </Field>
      <Field label="Email" htmlFor="signup-email" hint="Use your institutional email address.">
        <input id="signup-email" name="email" type="email" autoComplete="email" required className={inputClass} />
      </Field>
      <Field label="Password" htmlFor="signup-password" hint="At least 8 characters.">
        <input id="signup-password" name="password" type="password" autoComplete="new-password" minLength={8} required className={inputClass} />
      </Field>
      <FormMessage state={state} />
      <SubmitButton className="w-full" pending={pending} pendingText="Creating account…">
        Create account
      </SubmitButton>
      <p className="text-center text-xs text-slate-500">New accounts must be approved by an administrator before they can be used.</p>
    </form>
  );
}

function ResetForm({ onBack }: { onBack: () => void }) {
  const [state, dispatch, pending] = useActionState(requestPasswordReset, undefined);
  const onSubmit = useFormSubmit(dispatch);
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <p className="text-sm text-slate-600">Enter your email and we&apos;ll send you a link to choose a new password.</p>
      <Field label="Email" htmlFor="reset-email">
        <input id="reset-email" name="email" type="email" autoComplete="email" required className={inputClass} />
      </Field>
      <FormMessage state={state} />
      <SubmitButton className="w-full" pending={pending} pendingText="Sending…">
        Send reset link
      </SubmitButton>
      <button type="button" onClick={onBack} className="w-full text-center text-sm text-slate-500 hover:text-slate-800">
        ← Back to sign in
      </button>
    </form>
  );
}
