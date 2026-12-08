"use client";

import { useState } from "react";
import { buttonClass, inputClass } from "./ui";
import type { CustomField } from "@/lib/types";

/**
 * Free-form "label: value" pairs (e.g. "Nozzle size: 0.4 mm"), so new kinds of
 * information can be recorded without changing the database.
 */
export function CustomFieldsEditor({
  name = "custom_fields",
  initial = [],
  suggestions = [],
}: {
  name?: string;
  initial?: CustomField[];
  suggestions?: string[];
}) {
  const [fields, setFields] = useState<CustomField[]>(initial);
  const listId = `${name}-suggestions`;

  const update = (index: number, patch: Partial<CustomField>) =>
    setFields((current) => current.map((field, i) => (i === index ? { ...field, ...patch } : field)));

  return (
    <div className="space-y-2">
      <input type="hidden" name={name} value={JSON.stringify(fields)} />
      {suggestions.length > 0 && (
        <datalist id={listId}>
          {suggestions.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      )}
      {fields.length === 0 && <p className="text-sm text-slate-500">No extra fields yet.</p>}
      {fields.map((field, index) => (
        <div key={index} className="flex gap-2">
          <input
            className={`${inputClass} sm:max-w-56`}
            placeholder="Label (e.g. Nozzle size)"
            list={suggestions.length ? listId : undefined}
            value={field.key}
            onChange={(e) => update(index, { key: e.target.value })}
            aria-label="Field label"
          />
          <input
            className={inputClass}
            placeholder="Value"
            value={field.value}
            onChange={(e) => update(index, { value: e.target.value })}
            aria-label="Field value"
          />
          <button
            type="button"
            className={buttonClass.ghost}
            onClick={() => setFields((current) => current.filter((_, i) => i !== index))}
            aria-label="Remove field"
            title="Remove field"
          >
            ✕
          </button>
        </div>
      ))}
      <button
        type="button"
        className={buttonClass.secondary}
        onClick={() => setFields((current) => [...current, { key: "", value: "" }])}
      >
        + Add field
      </button>
    </div>
  );
}
