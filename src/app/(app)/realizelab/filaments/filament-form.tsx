"use client";

import Link from "next/link";
import { useActionState } from "react";
import { CustomFieldsEditor } from "@/components/custom-fields-editor";
import { FormMessage, SubmitButton, useFormSubmit } from "@/components/form-controls";
import { buttonClass, Card, Field, inputClass } from "@/components/ui";
import { filamentDiameters, filamentMaterials, filamentStatuses, site } from "@/lib/config";
import type { Filament } from "@/lib/types";
import { saveFilament } from "./actions";

export function FilamentForm({ filament }: { filament?: Filament }) {
  const [state, dispatch, pending] = useActionState(saveFilament.bind(null, filament?.id ?? null), undefined);
  const onSubmit = useFormSubmit(dispatch);
  const f = filament;

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <Card title="Filament">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" htmlFor="name" required className="sm:col-span-2" hint="Product name as sold, e.g. “Polymaker PolyLite PLA White”.">
            <input id="name" name="name" required defaultValue={f?.name} className={inputClass} />
          </Field>
          <Field label="Brand" htmlFor="brand">
            <input id="brand" name="brand" defaultValue={f?.brand ?? ""} className={inputClass} />
          </Field>
          <Field label="Material" htmlFor="material">
            <input id="material" name="material" list="filament-materials" defaultValue={f?.material ?? ""} className={inputClass} />
            <datalist id="filament-materials">
              {filamentMaterials.map((v) => (
                <option key={v} value={v} />
              ))}
            </datalist>
          </Field>
          <Field label="Colour" htmlFor="color">
            <input id="color" name="color" defaultValue={f?.color ?? ""} className={inputClass} />
          </Field>
          <Field label="Diameter (mm)" htmlFor="diameter_mm">
            <input
              id="diameter_mm"
              name="diameter_mm"
              type="number"
              step="0.01"
              min="0"
              list="filament-diameters"
              defaultValue={f ? (f.diameter_mm ?? "") : 1.75}
              className={inputClass}
            />
            <datalist id="filament-diameters">
              {filamentDiameters.map((v) => (
                <option key={v} value={v} />
              ))}
            </datalist>
          </Field>
          <Field label="Status" htmlFor="status">
            <select id="status" name="status" defaultValue={f?.status ?? "in_stock"} className={inputClass}>
              {filamentStatuses.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </Card>

      <Card title="Stock & order">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Spool weight (g)" htmlFor="spool_weight_g" hint="Net filament weight of one spool, e.g. 1000.">
            <input id="spool_weight_g" name="spool_weight_g" type="number" step="1" min="1" defaultValue={f?.spool_weight_g ?? ""} className={inputClass} />
          </Field>
          <Field label="Number of spools" htmlFor="quantity">
            <input id="quantity" name="quantity" type="number" step="1" min="0" defaultValue={f?.quantity ?? ""} className={inputClass} />
          </Field>
          <Field label={`Price per spool (${site.currency})`} htmlFor="unit_price">
            <input id="unit_price" name="unit_price" type="number" step="0.01" min="0" defaultValue={f?.unit_price ?? ""} className={inputClass} />
          </Field>
          <Field label="Supplier" htmlFor="supplier">
            <input id="supplier" name="supplier" defaultValue={f?.supplier ?? ""} className={inputClass} />
          </Field>
          <Field label="Product page" htmlFor="product_url" className="sm:col-span-2">
            <input id="product_url" name="product_url" type="text" inputMode="url" placeholder="https://" defaultValue={f?.product_url ?? ""} className={inputClass} />
          </Field>
          <Field label="Ordered on" htmlFor="ordered_on">
            <input id="ordered_on" name="ordered_on" type="date" defaultValue={f?.ordered_on ?? ""} className={inputClass} />
          </Field>
          <Field label="Received on" htmlFor="received_on">
            <input id="received_on" name="received_on" type="date" defaultValue={f?.received_on ?? ""} className={inputClass} />
          </Field>
          <Field label="Storage location" htmlFor="location" hint="Dry box, shelf, cabinet…">
            <input id="location" name="location" defaultValue={f?.location ?? ""} className={inputClass} />
          </Field>
        </div>
      </Card>

      <Card title="Notes">
        <div className="grid gap-4">
          <Field label="Notes" htmlFor="notes" hint="Print settings, drying instructions… Markdown is supported.">
            <textarea id="notes" name="notes" rows={4} defaultValue={f?.notes ?? ""} className={inputClass} />
          </Field>
          <Field label="Extra fields">
            <CustomFieldsEditor
              initial={f?.custom_fields ?? []}
              suggestions={["Nozzle temperature", "Bed temperature", "Drying", "Compatible printers", "Order number"]}
            />
          </Field>
        </div>
      </Card>

      <FormMessage state={state} />
      <div className="flex gap-3">
        <SubmitButton pending={pending} pendingText="Saving…">
          {f ? "Save changes" : "Add filament"}
        </SubmitButton>
        <Link href={f ? `/realizelab/filaments/${f.id}` : "/realizelab/filaments"} className={buttonClass.secondary}>
          Cancel
        </Link>
      </div>
    </form>
  );
}
