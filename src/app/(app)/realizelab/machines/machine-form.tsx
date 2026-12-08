"use client";

import Link from "next/link";
import { useActionState } from "react";
import { CustomFieldsEditor } from "@/components/custom-fields-editor";
import { FormMessage, SubmitButton, useFormSubmit } from "@/components/form-controls";
import { buttonClass, Card, Field, inputClass } from "@/components/ui";
import { machineCategories, machineStatuses, site } from "@/lib/config";
import type { Machine, TrainingModule } from "@/lib/types";
import { saveMachine } from "./actions";

export function MachineForm({
  machine,
  modules,
}: {
  machine?: Machine;
  modules: Pick<TrainingModule, "id" | "title">[];
}) {
  const [state, dispatch, pending] = useActionState(saveMachine.bind(null, machine?.id ?? null), undefined);
  const onSubmit = useFormSubmit(dispatch);
  const m = machine;

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <Card title="Machine">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" htmlFor="name" required className="sm:col-span-2" hint="How people in the lab call it, e.g. “Prusa MK4 #2”.">
            <input id="name" name="name" required defaultValue={m?.name} className={inputClass} />
          </Field>
          <Field label="Category" htmlFor="category">
            <input id="category" name="category" list="machine-categories" defaultValue={m?.category ?? ""} className={inputClass} />
            <datalist id="machine-categories">
              {machineCategories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </Field>
          <Field label="Status" htmlFor="status">
            <select id="status" name="status" defaultValue={m?.status ?? "operational"} className={inputClass}>
              {machineStatuses.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Manufacturer" htmlFor="manufacturer">
            <input id="manufacturer" name="manufacturer" defaultValue={m?.manufacturer ?? ""} className={inputClass} />
          </Field>
          <Field label="Model" htmlFor="model">
            <input id="model" name="model" defaultValue={m?.model ?? ""} className={inputClass} />
          </Field>
          <Field label="Serial number" htmlFor="serial_number">
            <input id="serial_number" name="serial_number" defaultValue={m?.serial_number ?? ""} className={`${inputClass} font-mono`} />
          </Field>
          <Field label="Location" htmlFor="location" hint="Room, bench or cabinet.">
            <input id="location" name="location" defaultValue={m?.location ?? ""} className={inputClass} />
          </Field>
        </div>
      </Card>

      <Card title="Purchase">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Acquisition date" htmlFor="acquisition_date">
            <input id="acquisition_date" name="acquisition_date" type="date" defaultValue={m?.acquisition_date ?? ""} className={inputClass} />
          </Field>
          <Field label={`Cost (${site.currency})`} htmlFor="cost">
            <input id="cost" name="cost" type="number" step="0.01" min="0" defaultValue={m?.cost ?? ""} className={inputClass} />
          </Field>
          <Field label="Vendor / supplier" htmlFor="vendor">
            <input id="vendor" name="vendor" defaultValue={m?.vendor ?? ""} className={inputClass} />
          </Field>
          <Field label="Funding source" htmlFor="funding_source" hint="Grant, project or budget code.">
            <input id="funding_source" name="funding_source" defaultValue={m?.funding_source ?? ""} className={inputClass} />
          </Field>
          <Field label="Warranty until" htmlFor="warranty_until">
            <input id="warranty_until" name="warranty_until" type="date" defaultValue={m?.warranty_until ?? ""} className={inputClass} />
          </Field>
          <Field label="Manual / documentation link" htmlFor="manual_url">
            <input id="manual_url" name="manual_url" type="text" inputMode="url" placeholder="https://" defaultValue={m?.manual_url ?? ""} className={inputClass} />
          </Field>
        </div>
      </Card>

      <Card title="Safety & notes">
        <div className="grid gap-4">
          <Field label="Required training" htmlFor="required_module_id" hint="Users see whether they have completed this training before using the machine.">
            <select id="required_module_id" name="required_module_id" defaultValue={m?.required_module_id ?? ""} className={inputClass}>
              <option value="">None</option>
              {modules.map((mod) => (
                <option key={mod.id} value={mod.id}>
                  {mod.title}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Notes" htmlFor="notes" hint="Markdown is supported (lists, **bold**, links…).">
            <textarea id="notes" name="notes" rows={5} defaultValue={m?.notes ?? ""} className={inputClass} />
          </Field>
          <Field label="Extra fields" hint="Anything else worth recording: nozzle size, build volume, firmware version, IP address…">
            <CustomFieldsEditor
              initial={m?.custom_fields ?? []}
              suggestions={["Build volume", "Nozzle size", "Firmware version", "IP address", "Asset tag", "Power", "Supported materials"]}
            />
          </Field>
        </div>
      </Card>

      <FormMessage state={state} />
      <div className="flex gap-3">
        <SubmitButton pending={pending} pendingText="Saving…">{m ? "Save changes" : "Add machine"}</SubmitButton>
        <Link href={m ? `/realizelab/machines/${m.id}` : "/realizelab/machines"} className={buttonClass.secondary}>
          Cancel
        </Link>
      </div>
    </form>
  );
}
