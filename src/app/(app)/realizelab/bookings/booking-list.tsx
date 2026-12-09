import Link from "next/link";
import { SubmitButton } from "@/components/form-controls";
import { Badge } from "@/components/ui";
import { displayName } from "@/lib/auth";
import type { Profile } from "@/lib/types";
import { cn } from "@/lib/utils";
import { cancelBooking, deleteBooking } from "./actions";
import { bookingPeriod, type BookingRow, cancellationText } from "./data";

/** Bookings with Cancel (owner or admin) and Delete (admin) buttons. Cancelled bookings are marked as such. */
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
        const cancelled = b.cancelled_at !== null;
        const started = new Date(b.starts_at).getTime() <= now;
        const over = new Date(b.ends_at).getTime() <= now;
        const ongoing = started && !over && !cancelled;
        const canCancel = (own || isAdmin) && !cancelled && !over;
        const canDelete = isAdmin && started;
        const details = [
          showMachine && b.machine ? (
            <Link key="machine" href={`/realizelab/machines/${b.machine.id}`} className="font-medium text-indigo-700 hover:underline">
              {b.machine.name}
            </Link>
          ) : null,
          showPerson ? (own ? "You" : displayName(b.person)) : null,
          b.note,
        ].filter(Boolean);
        return (
          <li key={b.id} className="flex flex-wrap items-start justify-between gap-2 py-2.5">
            <div className="min-w-0 text-sm">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span className={cn("font-medium", cancelled ? "text-slate-500 line-through" : "text-slate-900")}>
                  {bookingPeriod(b.starts_at, b.ends_at)}
                </span>
                {cancelled && <Badge tone="red">Cancelled</Badge>}
                {ongoing && <Badge tone="green">Now</Badge>}
              </div>
              {details.length > 0 && (
                <p className="text-xs text-slate-500">
                  {details.map((d, i) => (
                    <span key={i}>
                      {i > 0 && " · "}
                      {d}
                    </span>
                  ))}
                </p>
              )}
              {cancelled && <p className="text-xs font-medium text-red-700">{cancellationText(b)}</p>}
            </div>
            {(canCancel || canDelete) && (
              <div className="flex gap-1">
                {canCancel && (
                  <form action={cancelBooking.bind(null, b.id)}>
                    <SubmitButton
                      variant="ghost"
                      className="!px-2 !py-1 text-xs"
                      confirm={
                        started
                          ? "Cancel this booking? It has already started, so it stays in the records marked as cancelled, and the machine is free from now on."
                          : "Cancel this booking?"
                      }
                    >
                      Cancel
                    </SubmitButton>
                  </form>
                )}
                {canDelete && (
                  <form action={deleteBooking.bind(null, b.id)}>
                    <SubmitButton
                      variant="dangerGhost"
                      className="!px-2 !py-1 text-xs"
                      confirm="Delete this booking completely? It will no longer show who used the machine. Use this only for bookings entered by mistake."
                    >
                      Delete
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
