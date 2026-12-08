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
