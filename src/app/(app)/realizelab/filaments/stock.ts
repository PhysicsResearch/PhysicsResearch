import type { Filament } from "@/lib/types";

/** Total filament weight in grams, or null when unknown. */
export function totalWeight(f: Pick<Filament, "spool_weight_g" | "quantity">) {
  return f.spool_weight_g !== null && f.quantity !== null ? f.spool_weight_g * f.quantity : null;
}

/** Total value (spools × price per spool), or null when unknown. */
export function totalValue(f: Pick<Filament, "unit_price" | "quantity">) {
  return f.unit_price !== null && f.quantity !== null ? Number(f.unit_price) * f.quantity : null;
}

/** "1 kg", "750 g", "2.5 kg". */
export function formatWeight(grams: number | null) {
  if (grams === null) return "—";
  if (grams >= 1000) return `${Number((grams / 1000).toFixed(2))} kg`;
  return `${grams} g`;
}
