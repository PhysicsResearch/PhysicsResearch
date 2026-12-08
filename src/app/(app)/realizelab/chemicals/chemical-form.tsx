"use client";

import Link from "next/link";
import { useActionState } from "react";
import { CustomFieldsEditor } from "@/components/custom-fields-editor";
import { FileUpload } from "@/components/file-upload";
import { FormMessage, SubmitButton, useFormSubmit } from "@/components/form-controls";
import { buttonClass, Card, Field, inputClass } from "@/components/ui";
import { chemicalCategories, chemicalStatuses, chemicalUseFrequencies, forbiddenReasonField, hazards, site, units } from "@/lib/config";
import type { Chemical } from "@/lib/types";
import { saveChemical } from "./actions";

export function ChemicalForm({ chemical }: { chemical?: Chemical }) {
  const [state, dispatch, pending] = useActionState(saveChemical.bind(null, chemical?.id ?? null), undefined);
  const onSubmit = useFormSubmit(dispatch);
  const c = chemical;

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <Card title="Chemical">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" htmlFor="name" required className="sm:col-span-2" hint="Product or chemical name as on the label.">
            <input id="name" name="name" required defaultValue={c?.name} className={inputClass} />
          </Field>
          <Field label="CAS number" htmlFor="cas_number" hint="e.g. 67-63-0">
            <input id="cas_number" name="cas_number" defaultValue={c?.cas_number ?? ""} className={`${inputClass} font-mono`} />
          </Field>
          <Field label="Formula" htmlFor="formula">
            <input id="formula" name="formula" defaultValue={c?.formula ?? ""} className={inputClass} />
          </Field>
          <Field label="Category" htmlFor="category">
            <input id="category" name="category" list="chemical-categories" defaultValue={c?.category ?? ""} className={inputClass} />
            <datalist id="chemical-categories">
              {chemicalCategories.map((v) => (
                <option key={v} value={v} />
              ))}
            </datalist>
          </Field>
          <Field label="Status" htmlFor="status">
            <select id="status" name="status" defaultValue={c?.status ?? "in_stock"} className={inputClass}>
              {chemicalStatuses.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </Card>

      <Card title="Use">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field
            label="Intended use"
            htmlFor="intended_use"
            className="sm:col-span-2"
            hint="What it is used for in the lab: the process, experiment or project, and who uses it."
          >
            <textarea id="intended_use" name="intended_use" rows={3} defaultValue={c?.intended_use ?? ""} className={inputClass} />
          </Field>
          <Field label="Frequency of use" htmlFor="use_frequency">
            <select id="use_frequency" name="use_frequency" defaultValue={c?.use_frequency ?? ""} className={inputClass}>
              <option value="">Not specified</option>
              {chemicalUseFrequencies.map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </Card>

      <Card title="Safety">
        <div className="space-y-5">
          <fieldset>
            <legend className="mb-2 text-sm font-medium text-slate-700">GHS hazard pictograms</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {hazards.map((h) => (
                <label key={h.value} className="flex items-center gap-2 text-sm text-slate-700">
                  <input type="checkbox" name="hazards" value={h.value} defaultChecked={c?.hazards.includes(h.value)} className="h-4 w-4 rounded border-slate-300" />
                  <span>
                    {h.label} <span className="text-xs text-slate-400">{h.code}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Safety data sheet (file)" hint="PDF of the SDS. Stored privately; only signed-in members can open it.">
              <FileUpload bucket="sds" name="sds_path" initialPath={c?.sds_path} accept=".pdf,application/pdf,image/*" />
            </Field>
            <Field label="Safety data sheet (link)" htmlFor="sds_url" hint="Optional: the supplier's online SDS.">
              <input id="sds_url" name="sds_url" type="text" inputMode="url" placeholder="https://" defaultValue={c?.sds_url ?? ""} className={inputClass} />
            </Field>
          </div>
        </div>
      </Card>

      <Card title="Supplier & stock">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Supplier" htmlFor="supplier">
            <input id="supplier" name="supplier" defaultValue={c?.supplier ?? ""} className={inputClass} />
          </Field>
          <Field label="Catalog / product number" htmlFor="catalog_number">
            <input id="catalog_number" name="catalog_number" defaultValue={c?.catalog_number ?? ""} className={inputClass} />
          </Field>
          <Field label="Product page" htmlFor="product_url" className="sm:col-span-2">
            <input id="product_url" name="product_url" type="text" inputMode="url" placeholder="https://" defaultValue={c?.product_url ?? ""} className={inputClass} />
          </Field>
          <div className="flex gap-2">
            <Field label="Quantity" htmlFor="quantity" className="flex-1">
              <input id="quantity" name="quantity" type="number" step="any" min="0" defaultValue={c?.quantity ?? ""} className={inputClass} />
            </Field>
            <Field label="Unit" htmlFor="unit" className="w-32">
              <input id="unit" name="unit" list="units" defaultValue={c?.unit ?? ""} className={inputClass} />
              <datalist id="units">
                {units.map((u) => (
                  <option key={u} value={u} />
                ))}
              </datalist>
            </Field>
          </div>
          <Field label={`Price (${site.currency})`} htmlFor="cost">
            <input id="cost" name="cost" type="number" step="0.01" min="0" defaultValue={c?.cost ?? ""} className={inputClass} />
          </Field>
          <Field label="Storage location" htmlFor="location" hint="Cabinet, shelf, fridge…">
            <input id="location" name="location" defaultValue={c?.location ?? ""} className={inputClass} />
          </Field>
          <Field label="Received on" htmlFor="received_on">
            <input id="received_on" name="received_on" type="date" defaultValue={c?.received_on ?? ""} className={inputClass} />
          </Field>
          <Field label="Expiry date" htmlFor="expires_on">
            <input id="expires_on" name="expires_on" type="date" defaultValue={c?.expires_on ?? ""} className={inputClass} />
          </Field>
        </div>
      </Card>

      <Card title="Notes">
        <div className="grid gap-4">
          <Field label="Notes" htmlFor="notes" hint="Handling instructions, approval details… Markdown is supported.">
            <textarea id="notes" name="notes" rows={4} defaultValue={c?.notes ?? ""} className={inputClass} />
          </Field>
          <Field label="Extra fields">
            <CustomFieldsEditor
              initial={c?.custom_fields ?? []}
              suggestions={["Lot number", "Approved by", "Approval date", "Disposal method", "Opened on", forbiddenReasonField]}
            />
          </Field>
        </div>
      </Card>

      <FormMessage state={state} />
      <div className="flex gap-3">
        <SubmitButton pending={pending} pendingText="Saving…">
          {c ? "Save changes" : "Add chemical"}
        </SubmitButton>
        <Link href={c ? `/realizelab/chemicals/${c.id}` : "/realizelab/chemicals"} className={buttonClass.secondary}>
          Cancel
        </Link>
      </div>
    </form>
  );
}
