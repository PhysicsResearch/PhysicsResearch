import type { CustomField } from "./types";

/** State returned by Server Actions used with useActionState. */
export type FormState = { error?: string; success?: string } | undefined;

export class FormError extends Error {}

export function errorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  if (error && typeof error === "object" && "message" in error) return String(error.message);
  return "Something went wrong.";
}

/** Trimmed text, or null when empty. */
export function text(formData: FormData, name: string): string | null {
  const value = formData.get(name);
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

export function requiredText(formData: FormData, name: string, label: string): string {
  const value = text(formData, name);
  if (!value) throw new FormError(`${label} is required.`);
  return value;
}

export function numberOrNull(formData: FormData, name: string, label: string): number | null {
  const value = text(formData, name);
  if (value === null) return null;
  const parsed = Number(value.replace(",", "."));
  if (!Number.isFinite(parsed)) throw new FormError(`${label} must be a number.`);
  return parsed;
}

export function dateOrNull(formData: FormData, name: string, label: string): string | null {
  const value = text(formData, name);
  if (value === null) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new FormError(`${label} must be a valid date.`);
  return value;
}

/** Accepts "example.com/page" as well as full URLs. */
export function urlOrNull(formData: FormData, name: string, label: string): string | null {
  const value = text(formData, name);
  if (value === null) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error();
    return url.toString();
  } catch {
    throw new FormError(`${label} must be a valid web address.`);
  }
}

export function checkbox(formData: FormData, name: string) {
  return formData.get(name) === "on";
}

export function customFields(formData: FormData, name = "custom_fields"): CustomField[] {
  const raw = text(formData, name);
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => ({
        key: String(item?.key ?? "").trim(),
        value: String(item?.value ?? "").trim(),
      }))
      .filter((field) => field.key !== "");
  } catch {
    throw new FormError("Custom fields could not be read.");
  }
}

/** Only allow redirects to paths on this site. */
export function safeNextPath(next: string | null | undefined, fallback = "/realizelab") {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}
