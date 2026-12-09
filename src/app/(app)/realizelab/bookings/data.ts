import { displayName } from "@/lib/auth";
import { addDays, formatDay, labClock } from "@/lib/format";
import type { Machine, MachineBooking, Profile } from "@/lib/types";

export type BookingRow = MachineBooking & {
  person: Pick<Profile, "id" | "full_name" | "email"> | null;
  canceller: Pick<Profile, "full_name" | "email"> | null;
  machine?: Pick<Machine, "id" | "name"> | null;
};

export const bookingSelect =
  "*, person:profiles!machine_bookings_user_fkey(id, full_name, email), canceller:profiles!machine_bookings_cancelled_by_fkey(full_name, email)";
export const bookingWithMachineSelect = `${bookingSelect}, machine:machines(id, name)`;

/** Machine statuses that members cannot book (admins still can, e.g. to plan a repair). */
export const unbookableStatuses = ["retired", "out_of_service"];

/** When the machine is free again: the end of the booking, or when it was cancelled. */
export function effectiveEnd(booking: Pick<MachineBooking, "ends_at" | "cancelled_at">) {
  return booking.cancelled_at ?? booking.ends_at;
}

/** "Tue 9 Dec, 09:00–17:00", "Tue 9 Dec – Thu 11 Dec, all day", "Tue 9 Dec 14:00 – Wed 10 Dec 10:00". */
export function bookingPeriod(startsAt: string, endsAt: string) {
  const start = labClock(startsAt);
  const end = labClock(endsAt);
  if (start.time === "00:00" && end.time === "00:00") {
    const lastDay = addDays(end.date, -1);
    return lastDay === start.date ? `${formatDay(start.date)}, all day` : `${formatDay(start.date)} – ${formatDay(lastDay)}, all day`;
  }
  const untilMidnight = end.time === "00:00" && end.date === addDays(start.date, 1);
  if (end.date === start.date || untilMidnight) {
    return `${formatDay(start.date)}, ${start.time}–${untilMidnight ? "24:00" : end.time}`;
  }
  return `${formatDay(start.date)} ${start.time} – ${formatDay(end.date)} ${end.time}`;
}

/** "Cancelled Tue 9 Dec 11:30" (+ "by Alice" when someone else cancelled it), or null. */
export function cancellationText(booking: BookingRow) {
  if (!booking.cancelled_at) return null;
  const at = labClock(booking.cancelled_at);
  const by = booking.cancelled_by && booking.cancelled_by !== booking.user_id ? ` by ${displayName(booking.canceller)}` : "";
  return `Cancelled ${formatDay(at.date)} ${at.time}${by}`;
}

/** The part of one day a booking covers: "All day", "09:00–12:00", "from 14:00", "until 10:00". */
export function partOfDay(booking: Pick<MachineBooking, "starts_at" | "ends_at">, dayStart: Date, dayEnd: Date) {
  const start = new Date(booking.starts_at);
  const end = new Date(booking.ends_at);
  const fromStart = start <= dayStart;
  const toEnd = end >= dayEnd;
  if (fromStart && toEnd) return "All day";
  if (fromStart) return `until ${labClock(end).time}`;
  if (toEnd) return `from ${labClock(start).time}`;
  return `${labClock(start).time}–${labClock(end).time}`;
}
