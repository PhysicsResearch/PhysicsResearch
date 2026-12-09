"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { FormMessage, SubmitButton, useFormSubmit } from "@/components/form-controls";
import { inputClass } from "@/components/ui";
import type { FormState } from "@/lib/forms";
import { assignTraining, grantChemicalAccess, grantMachineAccess } from "./access-actions";

/** One thing to tick. `hint` is shown as a small warning under it (e.g. "required training not done"). */
export type AccessOption = { value: string; label: string; group?: string; hint?: string };

type AccessField = "user_id" | "machine_id" | "chemical_id" | "module_id";

const kinds = {
  machine: { action: grantMachineAccess, verb: "Give access", to: "Give access to", noteExample: "“after practical intro”" },
  chemical: { action: grantChemicalAccess, verb: "Give access", to: "Give access to", noteExample: "“only in the fume hood”" },
  training: { action: assignTraining, verb: "Assign", to: "Assign", noteExample: "“complete before 1 February”" },
};

/**
 * Checklist to give access to machines or chemicals, or to assign trainings, in one go: on a user's page you tick machines/chemicals,
 * on a machine's or chemical's page you tick people. `fixed` is the side that is already known
 * (e.g. { name: "user_id", value: "…" }); the ticked boxes are sent as `selectName`.
 */
export function GrantAccessForm({
  kind = "machine",
  fixed,
  selectName,
  options,
  noun,
}: {
  kind?: keyof typeof kinds;
  fixed: { name: AccessField; value: string };
  selectName: AccessField;
  options: AccessOption[];
  /** What the boxes are, e.g. { one: "machine", many: "machines" }. */
  noun: { one: string; many: string };
}) {
  const { action, verb, to, noteExample } = kinds[kind];
  const [state, dispatch, pending] = useActionState(action, undefined);
  const onSubmit = useFormSubmit(dispatch);
  const formRef = useRef<HTMLFormElement>(null);
  const [filter, setFilter] = useState("");
  // Ticks belong to the result they were made after: once access has been given, they start empty again.
  const [ticks, setTicks] = useState<{ ids: Set<string>; after: FormState }>({ ids: new Set(), after: undefined });
  const selected = ticks.after === state || !state?.success ? ticks.ids : new Set<string>();

  useEffect(() => {
    if (state?.success) formRef.current?.reset(); // clears the note
  }, [state]);

  if (options.length === 0) return <p className="text-sm text-slate-500">Nothing left to add.</p>;

  const needle = filter.trim().toLowerCase();
  const matches = (o: AccessOption) => !needle || `${o.label} ${o.group ?? ""}`.toLowerCase().includes(needle);
  const visible = options.filter(matches);
  const groups = [...new Set(options.map((o) => o.group ?? ""))];
  const toggle = (values: string[], on: boolean) => {
    const ids = new Set(selected);
    for (const v of values) {
      if (on) ids.add(v);
      else ids.delete(v);
    }
    setTicks({ ids, after: state });
  };
  const allVisibleTicked = visible.length > 0 && visible.every((o) => selected.has(o.value));
  const count = selected.size;

  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-3">
      <input type="hidden" name={fixed.name} value={fixed.value} />
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
          <input
            type="checkbox"
            checked={allVisibleTicked}
            onChange={(e) => toggle(visible.map((o) => o.value), e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-indigo-600"
          />
          Select all{needle ? " shown" : ""} ({visible.length})
        </label>
        {count > 0 && (
          <button
            type="button"
            onClick={() => setTicks({ ids: new Set(), after: state })}
            className="text-xs text-slate-500 hover:text-slate-800 hover:underline"
          >
            Clear selection
          </button>
        )}
        {options.length > 8 && (
          <input
            type="search"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder={`Filter ${noun.many}…`}
            aria-label={`Filter ${noun.many}`}
            className={`${inputClass} ml-auto w-auto min-w-48 !py-1.5`}
          />
        )}
      </div>

      <div className="max-h-80 overflow-y-auto rounded-md border border-slate-200 p-3">
        {visible.length === 0 && (
          <p className="text-sm text-slate-500">
            No {noun.many} match “{filter}”.
          </p>
        )}
        <div className="space-y-3">
          {groups.map((group) => {
            const inGroup = options.filter((o) => (o.group ?? "") === group);
            const shown = inGroup.filter(matches);
            const groupTicked = shown.length > 0 && shown.every((o) => selected.has(o.value));
            return (
              <fieldset key={group || "all"} className={shown.length === 0 ? "hidden" : undefined}>
                {group && (
                  <legend className="mb-1">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      <input
                        type="checkbox"
                        checked={groupTicked}
                        onChange={(e) => toggle(shown.map((o) => o.value), e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600"
                      />
                      {group}
                    </label>
                  </legend>
                )}
                <div className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
                  {inGroup.map((o) => (
                    // Boxes hidden by the filter stay in the form, so ticked ones are still sent.
                    <label
                      key={o.value}
                      className={`flex items-start gap-2 rounded px-1 py-0.5 text-sm text-slate-800 hover:bg-slate-50 ${matches(o) ? "" : "hidden"}`}
                    >
                      <input
                        type="checkbox"
                        name={selectName}
                        value={o.value}
                        checked={selected.has(o.value)}
                        onChange={(e) => toggle([o.value], e.target.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-indigo-600"
                      />
                      <span className="min-w-0">
                        {o.label}
                        {o.hint && <span className="block text-xs text-amber-700">{o.hint}</span>}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <input
          name="note"
          placeholder={`Note for all ticked (optional), e.g. ${noteExample}`}
          className={`${inputClass} w-auto min-w-56 flex-1`}
        />
        <SubmitButton pending={pending} pendingText="Saving…" disabled={count === 0}>
          {count === 0
            ? verb
            : `${kind === "training" && selectName === "user_id" ? "Assign to" : to} ${count} ${count === 1 ? noun.one : noun.many}`}
        </SubmitButton>
      </div>
      <FormMessage state={state} />
    </form>
  );
}
