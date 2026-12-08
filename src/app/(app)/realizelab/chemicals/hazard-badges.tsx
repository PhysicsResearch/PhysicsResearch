import { hazards } from "@/lib/config";

/** Small GHS hazard labels. Unknown values are shown as-is. */
export function HazardBadges({ values }: { values: string[] }) {
  if (values.length === 0) return <span className="text-slate-400">—</span>;
  return (
    <div className="flex flex-wrap gap-1">
      {values.map((value) => {
        const hazard = hazards.find((h) => h.value === value);
        return (
          <span
            key={value}
            title={hazard ? `${hazard.code}: ${hazard.label}` : value}
            className="inline-flex items-center gap-1 rounded border border-red-300 bg-white px-1.5 py-0.5 text-xs font-medium text-red-700"
          >
            <span aria-hidden className="text-[10px]">
              ◆
            </span>
            {hazard?.label ?? value}
          </span>
        );
      })}
    </div>
  );
}
