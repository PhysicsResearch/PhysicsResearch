"use client";

import { useActionState, useEffect, useRef } from "react";
import { FormMessage, SubmitButton, useFormSubmit } from "@/components/form-controls";
import { Field, inputClass } from "@/components/ui";
import type { ChemicalWorkRecord } from "@/lib/types";
import { saveWorkRecord } from "../work-actions";

/** Add a period of work with a chemical, or edit one (pass `record`). */
export function WorkRecordForm({
  chemicalId,
  record,
  people,
  currentUserId,
  today,
}: {
  chemicalId: string;
  record?: ChemicalWorkRecord;
  /** Only for admins adding an entry: who it is for. */
  people?: { id: string; name: string }[];
  currentUserId: string;
  today: string;
}) {
  const [state, dispatch, pending] = useActionState(saveWorkRecord.bind(null, chemicalId, record?.id ?? null), undefined);
  const onSubmit = useFormSubmit(dispatch);
  const formRef = useRef<HTMLFormElement>(null);
  const prefix = record ? `work-${record.id}` : "work-new";

  useEffect(() => {
    if (state?.success && !record) formRef.current?.reset();
  }, [state, record]);

  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-3">
        {people && !record && (
          <Field label="Person" htmlFor={`${prefix}-user`} className="sm:col-span-3">
            <select id={`${prefix}-user`} name="user_id" defaultValue={currentUserId} className={inputClass}>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {p.id === currentUserId ? " (you)" : ""}
                </option>
              ))}
            </select>
          </Field>
        )}
        <Field label="From" htmlFor={`${prefix}-from`} required>
          <input
            id={`${prefix}-from`}
            name="started_on"
            type="date"
            required
            max={today}
            defaultValue={record?.started_on ?? today}
            className={inputClass}
          />
        </Field>
        <Field label="Until" htmlFor={`${prefix}-until`} hint="Leave empty while still working with it.">
          <input id={`${prefix}-until`} name="ended_on" type="date" defaultValue={record?.ended_on ?? ""} className={inputClass} />
        </Field>
        <Field label="Note" htmlFor={`${prefix}-note`} className="sm:col-span-3" hint="e.g. experiment, amounts, ventilation or PPE used.">
          <textarea id={`${prefix}-note`} name="note" rows={2} defaultValue={record?.note ?? ""} className={inputClass} />
        </Field>
      </div>
      <FormMessage state={state} />
      <SubmitButton pending={pending} pendingText="Saving…">
        {record ? "Save" : "Add"}
      </SubmitButton>
    </form>
  );
}
