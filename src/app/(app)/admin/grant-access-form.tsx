"use client";

import { useActionState, useEffect, useRef } from "react";
import { FormMessage, SubmitButton, useFormSubmit } from "@/components/form-controls";
import { inputClass } from "@/components/ui";
import { grantMachineAccess } from "./access-actions";

export type AccessOption = { value: string; label: string; group?: string };

/**
 * Dropdown to give access: on a user's page you pick a machine, on a machine's page you pick a person.
 * `fixed` is the side that is already known (e.g. { name: "user_id", value: "…" }).
 */
export function GrantAccessForm({
  fixed,
  selectName,
  placeholder,
  options,
}: {
  fixed: { name: "user_id" | "machine_id"; value: string };
  selectName: "user_id" | "machine_id";
  placeholder: string;
  options: AccessOption[];
}) {
  const [state, dispatch, pending] = useActionState(grantMachineAccess, undefined);
  const onSubmit = useFormSubmit(dispatch);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.success) formRef.current?.reset();
  }, [state]);

  if (options.length === 0) return <p className="text-sm text-slate-500">Nothing left to add.</p>;

  const groups = [...new Set(options.map((o) => o.group ?? ""))];

  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-2">
      <input type="hidden" name={fixed.name} value={fixed.value} />
      <div className="flex flex-wrap gap-2">
        <select name={selectName} required defaultValue="" aria-label={placeholder} className={`${inputClass} w-auto min-w-56 flex-1`}>
          <option value="" disabled>
            {placeholder}
          </option>
          {groups.map((group) =>
            group ? (
              <optgroup key={group} label={group}>
                {options
                  .filter((o) => o.group === group)
                  .map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
              </optgroup>
            ) : (
              options
                .filter((o) => !o.group)
                .map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))
            ),
          )}
        </select>
        <input name="note" placeholder="Note (optional), e.g. “after practical intro”" className={`${inputClass} w-auto min-w-56 flex-1`} />
        <SubmitButton pending={pending} pendingText="Saving…">
          Give access
        </SubmitButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
