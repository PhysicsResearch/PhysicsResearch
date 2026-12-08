import { site } from "./config";

const isDateOnly = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value);

function toDate(value: string) {
  return isDateOnly(value) ? new Date(`${value}T00:00:00Z`) : new Date(value);
}

/** "7 Dec 2026". Works with date columns and timestamps. */
export function formatDate(value: string | Date | null | undefined) {
  if (!value) return "—";
  const dateOnly = typeof value === "string" && isDateOnly(value);
  const date = typeof value === "string" ? toDate(value) : value;
  return new Intl.DateTimeFormat(site.locale, {
    dateStyle: "medium",
    timeZone: dateOnly ? "UTC" : site.timeZone,
  }).format(date);
}

export function formatDateTime(value: string | null | undefined) {
  if (!value) return "—";
  return new Intl.DateTimeFormat(site.locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: site.timeZone,
  }).format(new Date(value));
}

export function formatMoney(value: number | string | null | undefined) {
  if (value === null || value === undefined || value === "") return "—";
  return new Intl.NumberFormat(site.locale, { style: "currency", currency: site.currency }).format(Number(value));
}

export function formatNumber(value: number | string | null | undefined) {
  if (value === null || value === undefined || value === "") return "—";
  return new Intl.NumberFormat(site.locale, { maximumFractionDigits: 3 }).format(Number(value));
}

/** Today's date (YYYY-MM-DD) in the lab's time zone. */
export function today() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: site.timeZone }).format(new Date());
}

/** A date string (YYYY-MM-DD) moved by a number of days. */
export function addDays(date: string, days: number) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** The Monday of the week a date (YYYY-MM-DD) falls in. */
export function mondayOf(date: string) {
  const weekday = toDate(date).getUTCDay(); // 0 = Sunday
  return addDays(date, -((weekday + 6) % 7));
}

/** "Mon 7 Dec" (with the year when it is not this year). */
export function formatDay(date: string) {
  return new Intl.DateTimeFormat(site.locale, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: date.slice(0, 4) === today().slice(0, 4) ? undefined : "numeric",
    timeZone: "UTC",
  }).format(toDate(date));
}

const labClockFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: site.timeZone,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

/** What a clock in the lab shows at an instant: { date: "YYYY-MM-DD", time: "HH:MM" }. */
export function labClock(instant: Date | string) {
  const parts = labClockFormat.formatToParts(new Date(instant));
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "00";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, time: `${get("hour")}:${get("minute")}` };
}

/** The instant at which a clock in the lab shows this date (YYYY-MM-DD) and time (HH:MM); handles summer time. */
export function labInstant(date: string, time = "00:00") {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const wanted = Date.UTC(y, m - 1, d, hh, mm);
  let guess = wanted;
  for (let i = 0; i < 2; i++) {
    const shown = labClock(new Date(guess));
    const [sy, sm, sd] = shown.date.split("-").map(Number);
    const [sh, smin] = shown.time.split(":").map(Number);
    guess += wanted - Date.UTC(sy, sm - 1, sd, sh, smin);
  }
  return new Date(guess);
}

/** Whole days from today until the given date (negative when in the past). */
export function daysUntil(value: string | Date) {
  const target = typeof value === "string" ? toDate(value.slice(0, 10)) : value;
  const now = toDate(today());
  return Math.round((target.getTime() - now.getTime()) / 86_400_000);
}

export function relativeDays(days: number) {
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days === -1) return "yesterday";
  return days > 0 ? `in ${days} days` : `${-days} days ago`;
}
