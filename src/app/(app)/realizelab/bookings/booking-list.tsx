import Link from "next/link";
import { SubmitButton } from "@/components/form-controls";
import { Badge } from "@/components/ui";
import { displayName } from "@/lib/auth";
import type { Profile } from "@/lib/types";
import { cancelBooking, finishBooking } from "./actions";
import { bookingPeriod, type BookingRow } from "./data";

/** Bookings with Cancel / Finish now buttons for the people allowed to use them. */
export function BookingList({
  rows,
  me,
  now,
  showMachine = false,
  showPerson = false,
  empty,
}: {
  rows: BookingRow[];
  me: Pick<Profile, "id" | "role">;
  /** Current time in milliseconds. */
  now: number;
  showMachine?: boolean;
  showPerson?: boolean;
  empty: string;
}) {
  if (rows.length === 0) return <p className="text-sm text-slate-500">{empty}</p>;
  const isAdmin = me.role === "admin";

  return (
    <ul className="divide-y divide-slate-100">
      {rows.map((b) => {
        const own = b.user_id === me.id;
        const started = new Date(b.starts_at).getTime() <= now;
        const ongoing = started && new Date(b.ends_at).getTime() > now;
        const canFinish = ongoing && (own || isAdmin);
        const canCancel = isAdmin || (own && !started);
        return (
          <li key={b.id} className="flex flex-wrap items-start justify-between gap-2 py-2.5">
            <div className="min-w-0 text-sm">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className="font-medium text-slate-900">{bookingPeriod(b.starts_at, b.ends_at)}</span>
                {ongoing && <Badge tone="green">Now</Badge>}
              </div>
              <p className="text-xs text-slate-500">
                {showMachine && b.machine && (
                  <>
                    <Link href={`/realizelab/machines/${b.machine.id}`} className="font-medium text-indigo-700 hover:underline">
                      {b.machine.name}
                    </Link>
                    {(showPerson || b.note) && " · "}
                  </>
                )}
                {showPerson && (own ? "You" : displayName(b.person))}
                {showPerson && b.note && " · "}
                {b.note}
              </p>
            </div>
            {(canFinish || canCancel) && (
              <div className="flex gap-1">
                {canFinish && (
                  <form action={finishBooking.bind(null, b.id)}>
                    <SubmitButton variant="ghost" className="!px-2 !py-1 text-xs" confirm="End this booking now, so others can use the machine?">
                      Finish now
                    </SubmitButton>
                  </form>
                )}
                {canCancel && (
                  <form action={cancelBooking.bind(null, b.id)}>
                    <SubmitButton
                      variant="dangerGhost"
                      className="!px-2 !py-1 text-xs"
                      confirm={started ? "Delete this booking? It is also the record of who used the machine." : "Cancel this booking?"}
                    >
                      {started ? "Delete" : "Cancel"}
                    </SubmitButton>
                  </form>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
