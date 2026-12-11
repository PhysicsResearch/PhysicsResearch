"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { FormMessage, SubmitButton, useFormSubmit } from "@/components/form-controls";
import { buttonClass, Field, inputClass } from "@/components/ui";
import { materialLeftOptions } from "@/lib/config";
import type { Withdrawal } from "@/lib/types";
import { type ItemType, recordWithdrawal, updateWithdrawal } from "./actions";

type FieldOptions = {
  /** Suggestions for the unit. */
  units: string[];
  /** Shown under the amount: how the amount affects the stock. */
  unitHint: string;
  /** Projects used before, offered as suggestions. */
  projects: string[];
  /** Today's date (YYYY-MM-DD) in the lab's time zone. */
  today: string;
};

type Defaults = Partial<Pick<Withdrawal, "amount" | "unit" | "taken_on" | "purpose" | "project" | "material_left">>;

function WithdrawalFields({ listKey, units, unitHint, projects, today, defaults }: FieldOptions & { listKey: string; defaults: Defaults }) {
  const unitListId = `${listKey}-units`;
  const projectListId = `${listKey}-projects`;

  return (
    <>
      <div>
        <div className="flex gap-2">
          <Field label="How much" htmlFor="amount" required className="min-w-0 flex-1">
            <input
              id="amount"
              name="amount"
              type="number"
              step="any"
              min="0"
              required
              defaultValue={defaults.amount}
              className={inputClass}
            />
          </Field>
          <Field label="Unit" htmlFor="unit" className="w-28 shrink-0">
            <input id="unit" name="unit" list={unitListId} defaultValue={defaults.unit ?? ""} className={inputClass} />
            <datalist id={unitListId}>
              {units.map((u) => (
                <option key={u} value={u} />
              ))}
            </datalist>
          </Field>
        </div>
        <p className="mt-1 text-xs text-slate-500">{unitHint}</p>
      </div>

      <Field label="Date" htmlFor="taken_on" required>
        <input
          id="taken_on"
          name="taken_on"
          type="date"
          required
          defaultValue={defaults.taken_on ?? today}
          max={today}
          className={inputClass}
        />
      </Field>

      <Field label="Purpose" htmlFor="purpose" required hint="What you are using it for (experiment, print job, test…).">
        <textarea id="purpose" name="purpose" rows={2} required defaultValue={defaults.purpose} className={inputClass} />
      </Field>

      <Field label="Project" htmlFor="project" hint="If known.">
        <input id="project" name="project" list={projectListId} defaultValue={defaults.project ?? ""} className={inputClass} />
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
              <input
                type="radio"
                name="material_left"
                value={o.value}
                required
                defaultChecked={defaults.material_left === o.value}
                className="h-4 w-4 border-slate-300"
              />
              {o.label}
            </label>
          ))}
        </div>
      </fieldset>
    </>
  );
}

/** "Take from stock": register a new usage-log entry. */
export function WithdrawalForm({
  itemType,
  itemId,
  defaultUnit,
  ...options
}: FieldOptions & {
  itemType: ItemType;
  itemId: string;
  defaultUnit: string;
}) {
  const [state, dispatch, pending] = useActionState(recordWithdrawal.bind(null, itemType, itemId), undefined);
  const onSubmit = useFormSubmit(dispatch);
  const formRef = useRef<HTMLFormElement>(null);

  // Start with an empty form after a successful registration.
  useEffect(() => {
    if (state?.success) formRef.current?.reset();
  }, [state]);

  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-4">
      <WithdrawalFields listKey={`${itemType}-${itemId}`} defaults={{ unit: defaultUnit }} {...options} />
      <FormMessage state={state} />
      <SubmitButton pending={pending} pendingText="Registering…">
        Register
      </SubmitButton>
    </form>
  );
}

/** Correct an existing usage-log entry, then go back to `back`. */
export function EditWithdrawalForm({ withdrawal, back, ...options }: FieldOptions & { withdrawal: Withdrawal; back: string }) {
  const [state, dispatch, pending] = useActionState(updateWithdrawal.bind(null, withdrawal.id, back), undefined);
  const onSubmit = useFormSubmit(dispatch);

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <WithdrawalFields listKey={`withdrawal-${withdrawal.id}`} defaults={withdrawal} {...options} />
      <FormMessage state={state} />
      <div className="flex gap-2">
        <SubmitButton pending={pending} pendingText="Saving…">
          Save
        </SubmitButton>
        <Link href={back} className={buttonClass.secondary}>
          Cancel
        </Link>
      </div>
    </form>
  );
}
