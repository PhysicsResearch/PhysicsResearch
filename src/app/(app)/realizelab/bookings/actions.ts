"use server";

import { revalidatePath } from "next/cache";
import { displayName, requireMember } from "@/lib/auth";
import { addDays, labInstant, today } from "@/lib/format";
import { dateOrNull, errorMessage, FormError, type FormState, text } from "@/lib/forms";
import { createClient } from "@/lib/supabase/server";
import { isUuid } from "@/lib/utils";
import { bookingPeriod, bookingSelect, type BookingRow, effectiveEnd } from "./data";

function timeOrNull(formData: FormData, name: string, label: string) {
  const value = text(formData, name);
  if (value === null) return null;
  const match = /^([01]\d|2[0-3]):([0-5]\d)(:\d{2})?$/.exec(value);
  if (!match) throw new FormError(`${label} must be a valid time.`);
  return `${match[1]}:${match[2]}`;
}

/** Dates and times are the lab's local time. Empty times mean whole days. */
function periodFromForm(formData: FormData) {
  const startDate = dateOrNull(formData, "start_date", "From");
  if (!startDate) throw new FormError("Choose the day the booking starts.");
  const endDate = dateOrNull(formData, "end_date", "Until") ?? startDate;
  if (endDate < startDate) throw new FormError("“Until” cannot be before “From”.");
  const startTime = timeOrNull(formData, "start_time", "Start time");
  const endTime = timeOrNull(formData, "end_time", "End time");

  const startsAt = labInstant(startDate, startTime ?? "00:00");
  const endsAt = endTime ? labInstant(endDate, endTime) : labInstant(addDays(endDate, 1));
  if (endsAt <= startsAt) throw new FormError("The booking must end after it starts.");
  if (startDate < today()) throw new FormError("A booking cannot start on a day in the past.");
  if (endsAt.getTime() <= Date.now()) throw new FormError("That time has already passed.");
  if (startDate > addDays(today(), 366)) throw new FormError("You can book up to one year ahead.");
  return { starts_at: startsAt.toISOString(), ends_at: endsAt.toISOString(), note: text(formData, "note") };
}

/** Book a machine. Members book for themselves; admins can choose the person (user_id). */
export async function createBooking(_prev: FormState, formData: FormData): Promise<FormState> {
  const profile = await requireMember();
  let period;
  try {
    period = periodFromForm(formData);
  } catch (error) {
    return { error: errorMessage(error) };
  }
  const machineId = text(formData, "machine_id");
  if (!machineId || !isUuid(machineId)) return { error: "Choose a machine." };

  let userId = profile.id;
  const chosen = text(formData, "user_id");
  if (profile.role === "admin" && chosen) {
    if (!isUuid(chosen)) return { error: "Choose a person." };
    userId = chosen;
  }

  const supabase = await createClient();
  if (profile.role !== "admin") {
    const { data: allowed, error } = await supabase.rpc("may_book_machine", { p_machine_id: machineId });
    if (error) return { error: error.message };
    if (!allowed) {
      return { error: "You can only book machines you have been given access to and that are not out of service. Ask an admin for access." };
    }
  }

  const { error } = await supabase.from("machine_bookings").insert({ ...period, machine_id: machineId, user_id: userId });
  if (error) {
    if (error.code === "23P01") {
      const { data } = await supabase
        .from("machine_bookings")
        .select(bookingSelect)
        .eq("machine_id", machineId)
        .lt("starts_at", period.ends_at)
        .gt("ends_at", period.starts_at)
        .order("starts_at");
      const clashes = ((data ?? []) as BookingRow[]).filter((b) => effectiveEnd(b) > period.starts_at);
      if (clashes.length === 0) return { error: "This machine is already booked at that time." };
      return {
        error: `Already booked at that time: ${clashes.map((b) => `${displayName(b.person)} (${bookingPeriod(b.starts_at, b.ends_at)})`).join("; ")}.`,
      };
    }
    return { error: error.message };
  }

  revalidatePath("/", "layout");
  return { success: `Booked: ${bookingPeriod(period.starts_at, period.ends_at)}.` };
}

/**
 * Cancel a booking (own bookings; admins: any). Before it starts it is removed;
 * after it has started it is kept, marked as cancelled, and the machine is free from now on.
 */
export async function cancelBooking(bookingId: string) {
  await requireMember();
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_booking", { p_booking_id: bookingId });
  // P0001: already cancelled or already over (e.g. clicked twice): nothing left to do.
  if (error && error.code !== "P0001") throw new Error(error.message);
  revalidatePath("/", "layout");
}

/** Admins only (enforced by the database): remove a booking completely, e.g. one entered by mistake. */
export async function deleteBooking(bookingId: string) {
  await requireMember();
  const supabase = await createClient();
  const { error } = await supabase.from("machine_bookings").delete().eq("id", bookingId);
  if (error) throw new Error(error.message);
  revalidatePath("/", "layout");
}
