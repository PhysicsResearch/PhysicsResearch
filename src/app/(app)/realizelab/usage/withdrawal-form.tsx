"use client";

import { useActionState, useEffect, useRef } from "react";
import { FormMessage, SubmitButton, useFormSubmit } from "@/components/form-controls";
import { Field, inputClass } from "@/components/ui";
import { materialLeftOptions } from "@/lib/config";
import { type ItemType, recordWithdrawal } from "./actions";

export function WithdrawalForm({
  itemType,
  itemId,
  defaultUnit,
  units,
  unitHint,
  projects,
  today,
}: {
  itemType: ItemType;
  itemId: string;
  defaultUnit: string;
  units: string[];
  unitHint: string;
  /** Projects used before, offered as suggestions. */
  projects: string[];
  /** Today's date (YYYY-MM-DD) in the lab's time zone. */
  today: string;
}) {
  const [state, dispatch, pending] = useActionState(recordWithdrawal.bind(null, itemType, itemId), undefined);
  const onSubmit = useFormSubmit(dispatch);
  const formRef = useRef<HTMLFormElement>(null);

  // Start with an empty form after a successful registration.
  useEffect(() => {
    if (state?.success) formRef.current?.reset();
  }, [state]);

  const unitListId = `${itemType}-${itemId}-units`;
  const projectListId = `${itemType}-${itemId}-projects`;

  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex gap-2">
          <Field label="How much" htmlFor="amount" required className="flex-1">
            <input id="amount" name="amount" type="number" step="any" min="0" required className={inputClass} />
          </Field>
          <Field label="Unit" htmlFor="unit" className="w-28">
            <input id="unit" name="unit" list={unitListId} defaultValue={defaultUnit} className={inputClass} />
            <datalist id={unitListId}>
              {units.map((u) => (
                <option key={u} value={u} />
              ))}
            </datalist>
          </Field>
        </div>
        <Field label="Date" htmlFor="taken_on" required>
          <input id="taken_on" name="taken_on" type="date" required defaultValue={today} max={today} className={inputClass} />
        </Field>
      </div>
      <p className="-mt-2 text-xs text-slate-500">{unitHint}</p>

      <Field label="Purpose" htmlFor="purpose" required hint="What you are using it for (experiment, print job, test…).">
        <textarea id="purpose" name="purpose" rows={2} required className={inputClass} />
      </Field>

      <Field label="Project" htmlFor="project" hint="If known.">
        <input id="project" name="project" list={projectListId} className={inputClass} />
        <datalist id={projectListId}>
          {projects.map((p) => (
            <option key={p} value={p} />
          ))}
        </datalist>
      </Field>

      <fieldset>
        <legend className="mb-2 text-sm font-medium text-slate-700">
          Is there any material left? <span className="text-red-600">*</span>
        </legend>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          {materialLeftOptions.map((o) => (
            <label key={o.value} className="flex items-center gap-2 text-sm text-slate-700">
              <input type="radio" name="material_left" value={o.value} required className="h-4 w-4 border-slate-300" />
              {o.label}
            </label>
          ))}
        </div>
      </fieldset>

      <FormMessage state={state} />
      <SubmitButton pending={pending} pendingText="Registering…">
        Register
      </SubmitButton>
    </form>
  );
}
