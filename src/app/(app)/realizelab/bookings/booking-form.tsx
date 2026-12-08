"use client";

import { useActionState, useEffect, useRef } from "react";
import { FormMessage, SubmitButton, useFormSubmit } from "@/components/form-controls";
import { Field, inputClass } from "@/components/ui";
import { createBooking } from "./actions";

export type BookingMachineOption = { id: string; name: string; group: string };

/** Book a machine: pick it from `machines`, or pass `fixedMachineId` (machine page). */
export function BookingForm({
  machines = [],
  fixedMachineId,
  defaultMachineId,
  defaultDate,
  people,
  currentUserId,
  today,
}: {
  machines?: BookingMachineOption[];
  fixedMachineId?: string;
  defaultMachineId?: string;
  defaultDate?: string;
  /** Only for admins: who the booking is for. */
  people?: { id: string; name: string }[];
  currentUserId: string;
  today: string;
}) {
  const [state, dispatch, pending] = useActionState(createBooking, undefined);
  const onSubmit = useFormSubmit(dispatch);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.success) formRef.current?.reset();
  }, [state]);

  const groups = [...new Set(machines.map((m) => m.group))];

  return (
    <form ref={formRef} onSubmit={onSubmit} className="space-y-3">
      {fixedMachineId ? (
        <input type="hidden" name="machine_id" value={fixedMachineId} />
      ) : (
        <Field label="Machine" htmlFor="booking-machine" required>
          <select id="booking-machine" name="machine_id" required defaultValue={defaultMachineId ?? ""} className={inputClass}>
            <option value="" disabled>
              Choose a machine…
            </option>
            {groups.map((group) => (
              <optgroup key={group} label={group}>
                {machines
                  .filter((m) => m.group === group)
                  .map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </Field>
      )}
      {people && (
        <Field label="Booked for" htmlFor="booking-user">
          <select id="booking-user" name="user_id" defaultValue={currentUserId} className={inputClass}>
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
                {p.id === currentUserId ? " (you)" : ""}
              </option>
            ))}
          </select>
        </Field>
      )}
      <div className="grid grid-cols-2 gap-3">
        <Field label="From" htmlFor="booking-start-date" required>
          <input
            id="booking-start-date"
            name="start_date"
            type="date"
            required
            min={today}
            defaultValue={defaultDate ?? today}
            className={inputClass}
          />
        </Field>
        <Field label="Start time" htmlFor="booking-start-time" hint="Empty = start of the day">
          <input id="booking-start-time" name="start_time" type="time" className={inputClass} />
        </Field>
        <Field label="Until" htmlFor="booking-end-date" hint="Empty = same day">
          <input id="booking-end-date" name="end_date" type="date" min={today} className={inputClass} />
        </Field>
        <Field label="End time" htmlFor="booking-end-time" hint="Empty = end of the day">
          <input id="booking-end-time" name="end_time" type="time" className={inputClass} />
        </Field>
      </div>
      <Field label="What for?" htmlFor="booking-note" hint="Optional, e.g. project or print job. Everyone in the lab can see it.">
        <input id="booking-note" name="note" maxLength={200} className={inputClass} />
      </Field>
      <FormMessage state={state} />
      <SubmitButton pending={pending} pendingText="Booking…">
        Book
      </SubmitButton>
    </form>
  );
}
