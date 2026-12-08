"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { FormMessage, SubmitButton, useFormSubmit } from "@/components/form-controls";
import { Field, inputClass } from "@/components/ui";
import { machineStatuses, maintenanceKinds, site } from "@/lib/config";
import { addMaintenanceLog } from "../actions";

export function MaintenanceForm({
  machineId,
  defaultPerformer,
  today,
}: {
  machineId: string;
  defaultPerformer: string;
  today: string;
}) {
  const [state, dispatch, pending] = useActionState(addMaintenanceLog.bind(null, machineId), undefined);
  const onSubmit = useFormSubmit(dispatch);
  const [kind, setKind] = useState("routine");
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.success) {
      formRef.current?.reset();
    }
  }, [state]);

  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Date" htmlFor="performed_on" required>
          <input id="performed_on" name="performed_on" type="date" required defaultValue={today} className={inputClass} />
        </Field>
        <Field label="Type" htmlFor="kind">
          <select id="kind" name="kind" value={kind} onChange={(e) => setKind(e.target.value)} className={inputClass}>
            {maintenanceKinds.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Done by" htmlFor="performed_by">
          <input id="performed_by" name="performed_by" defaultValue={defaultPerformer} className={inputClass} />
        </Field>
      </div>
      <Field label="What was done / observed" htmlFor="description" required>
        <textarea
          id="description"
          name="description"
          rows={3}
          required
          placeholder={kind === "issue" ? "Describe the problem…" : "e.g. Replaced nozzle, cleaned and lubricated rods, re-calibrated Z offset"}
          className={inputClass}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={`Cost (${site.currency})`} htmlFor="log-cost">
          <input id="log-cost" name="cost" type="number" step="0.01" min="0" className={inputClass} />
        </Field>
        <Field label="Next maintenance due" htmlFor="next_due" hint="Shows up on the overview when it gets close.">
          <input id="next_due" name="next_due" type="date" className={inputClass} />
        </Field>
        <Field label="Change machine status" htmlFor="set_status">
          <select
            id="set_status"
            name="set_status"
            defaultValue={kind === "issue" ? "out_of_service" : ""}
            key={kind}
            className={inputClass}
          >
            <option value="">Keep current status</option>
            {machineStatuses.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <FormMessage state={state} />
      <SubmitButton pending={pending} pendingText="Saving…">Add entry</SubmitButton>
    </form>
  );
}
