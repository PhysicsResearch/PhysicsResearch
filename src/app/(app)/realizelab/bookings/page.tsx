import type { Metadata } from "next";
import Link from "next/link";
import { Badge, ButtonLink, Card, PageHeader, tableClass } from "@/components/ui";
import { displayName, requireMember } from "@/lib/auth";
import { machineStatuses, optionLabel, optionTone } from "@/lib/config";
import { addDays, formatDay, labClock, labInstant, mondayOf, today } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Machine, MachineAuthorization, Profile } from "@/lib/types";
import { cn, isUuid, unwrap } from "@/lib/utils";
import { BookingForm, type BookingMachineOption } from "./booking-form";
import { BookingList } from "./booking-list";
import {
  bookingPeriod,
  bookingSelect,
  bookingWithMachineSelect,
  type BookingRow,
  cancellationText,
  partOfDay,
  unbookableStatuses,
} from "./data";

export const metadata: Metadata = { title: "Bookings" };

type MachineRow = Pick<Machine, "id" | "name" | "category" | "status">;

const isDate = (value: unknown): value is string => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);

export default async function BookingsPage({ searchParams }: PageProps<"/realizelab/bookings">) {
  const profile = await requireMember();
  const isAdmin = profile.role === "admin";
  const params = await searchParams;
  const todayStr = today();
  const monday = mondayOf(isDate(params.week) ? params.week : todayStr);
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const weekStart = labInstant(monday).toISOString();
  const weekEnd = labInstant(addDays(monday, 7)).toISOString();
  const nowDate = new Date();
  const now = nowDate.getTime();

  const supabase = await createClient();
  const [machines, bookings, access, mine, people] = await Promise.all([
    supabase
      .from("machines")
      .select("id, name, category, status")
      .neq("status", "retired")
      .order("category")
      .order("name")
      .then(unwrap<MachineRow[]>),
    supabase
      .from("machine_bookings")
      .select(bookingSelect)
      .lt("starts_at", weekEnd)
      .gt("ends_at", weekStart)
      .order("starts_at")
      .then(unwrap<BookingRow[]>),
    supabase
      .from("machine_authorizations")
      .select("machine_id")
      .eq("user_id", profile.id)
      .then(unwrap<Pick<MachineAuthorization, "machine_id">[]>),
    supabase
      .from("machine_bookings")
      .select(bookingWithMachineSelect)
      .eq("user_id", profile.id)
      .is("cancelled_at", null)
      .gt("ends_at", nowDate.toISOString())
      .order("starts_at")
      .limit(50)
      .then(unwrap<BookingRow[]>),
    isAdmin
      ? supabase
          .from("profiles")
          .select("id, full_name, email")
          .neq("role", "pending")
          .is("left_at", null)
          .then(unwrap<Pick<Profile, "id" | "full_name" | "email">[]>)
      : Promise.resolve([]),
  ]);

  const accessIds = new Set(access.map((a) => a.machine_id));
  const bookable = new Set(
    machines.filter((m) => isAdmin || (accessIds.has(m.id) && !unbookableStatuses.includes(m.status))).map((m) => m.id),
  );
  const machineOptions: BookingMachineOption[] = machines
    .filter((m) => bookable.has(m.id))
    .map((m) => ({ id: m.id, name: m.name, group: m.category ?? "Other" }));
  const personOptions = people.map((p) => ({ id: p.id, name: displayName(p) })).sort((a, b) => a.name.localeCompare(b.name));

  const chosenMachine = typeof params.machine === "string" && isUuid(params.machine) && bookable.has(params.machine) ? params.machine : undefined;
  const chosenDate = isDate(params.date) && params.date >= todayStr ? params.date : undefined;
  const weekHref = (week: string) => `/realizelab/bookings?week=${week}`;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Bookings"
        description="Block a machine for whole days or a time slot. Everyone in the lab can see who booked what."
      />

      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900">
            {formatDay(days[0])} – {formatDay(days[6])}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <ButtonLink href={weekHref(addDays(monday, -7))} variant="secondary">
              ← Previous week
            </ButtonLink>
            {monday !== mondayOf(todayStr) && (
              <ButtonLink href="/realizelab/bookings" variant="secondary">
                This week
              </ButtonLink>
            )}
            <ButtonLink href={weekHref(addDays(monday, 7))} variant="secondary">
              Next week →
            </ButtonLink>
          </div>
        </div>

        {machines.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-sm text-slate-500">
            No machines yet.
          </p>
        ) : (
          <div className={tableClass.wrapper}>
            <table className="min-w-full border-collapse text-sm">
              <thead>
                <tr>
                  <th className={cn(tableClass.th, "sticky left-0 z-10 min-w-44")}>Machine</th>
                  {days.map((d) => (
                    <th
                      key={d}
                      className={cn(tableClass.th, "min-w-32 border-l border-slate-200", d === todayStr && "bg-indigo-50 text-indigo-700")}
                    >
                      {formatDay(d)}
                      {d === todayStr && " · today"}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {machines.map((m) => (
                  <tr key={m.id}>
                    <th scope="row" className="sticky left-0 z-10 bg-white px-4 py-2.5 text-left align-top font-normal">
                      <Link href={`/realizelab/machines/${m.id}`} className="font-medium text-indigo-700 hover:underline">
                        {m.name}
                      </Link>
                      <div className="text-xs text-slate-500">{m.category}</div>
                      {m.status !== "operational" && (
                        <Badge tone={optionTone(machineStatuses, m.status)} className="mt-1">
                          {optionLabel(machineStatuses, m.status)}
                        </Badge>
                      )}
                    </th>
                    {days.map((d) => {
                      const dayStart = labInstant(d);
                      const dayEnd = labInstant(addDays(d, 1));
                      const items = bookings.filter(
                        (b) => b.machine_id === m.id && new Date(b.starts_at) < dayEnd && new Date(b.ends_at) > dayStart,
                      );
                      return (
                        <td
                          key={d}
                          className={cn(
                            "border-l border-slate-100 p-1.5 align-top",
                            d === todayStr && "bg-indigo-50/50",
                            d < todayStr && "bg-slate-50",
                          )}
                        >
                          <div className="space-y-1">
                            {items.map((b) => {
                              const own = b.user_id === profile.id;
                              const cancelled = b.cancelled_at !== null;
                              return (
                                <div
                                  key={b.id}
                                  title={[displayName(b.person), bookingPeriod(b.starts_at, b.ends_at), b.note, cancellationText(b)]
                                    .filter(Boolean)
                                    .join(" · ")}
                                  className={cn(
                                    "rounded px-1.5 py-1 text-xs leading-snug",
                                    cancelled
                                      ? "border border-dashed border-slate-300 bg-white text-slate-500"
                                      : own
                                        ? "bg-indigo-600 text-white"
                                        : "bg-amber-100 text-amber-950",
                                  )}
                                >
                                  <div className="truncate font-medium">{own ? "You" : displayName(b.person)}</div>
                                  <div className={cancelled ? "line-through" : undefined}>{partOfDay(b, dayStart, dayEnd)}</div>
                                  {cancelled && b.cancelled_at && (
                                    <div className="font-medium text-red-700">
                                      Cancelled {labClock(b.cancelled_at).date === d ? labClock(b.cancelled_at).time : ""}
                                    </div>
                                  )}
                                  {b.note && <div className="truncate opacity-80">{b.note}</div>}
                                </div>
                              );
                            })}
                            {bookable.has(m.id) && d >= todayStr && (
                              <Link
                                href={`/realizelab/bookings?week=${monday}&machine=${m.id}&date=${d}#book`}
                                aria-label={`Book ${m.name} on ${formatDay(d)}`}
                                className="block rounded py-0.5 text-center text-xs text-slate-400 hover:bg-indigo-50 hover:text-indigo-700"
                              >
                                + Book
                              </Link>
                            )}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-sm bg-indigo-600" /> Your bookings
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-sm bg-amber-100 ring-1 ring-amber-300" /> Booked by someone else
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-3 w-3 rounded-sm border border-dashed border-slate-400 bg-white" /> Cancelled after it
            started (kept as a record; the machine is free again)
          </span>
          <span>Times are lab time (Amsterdam).</span>
        </p>
      </section>

      <div className="grid gap-6 lg:grid-cols-5">
        <div id="book" className="scroll-mt-6 lg:col-span-2">
        <Card title="Book a machine">
          {machineOptions.length === 0 ? (
            <p className="text-sm text-slate-500">
              You can book the machines you have been given access to. You have no access to any machine yet: ask an admin (see{" "}
              <Link href="/account" className="text-indigo-700 hover:underline">
                your account
              </Link>
              ).
            </p>
          ) : (
            <BookingForm
              key={`${chosenMachine ?? ""}-${chosenDate ?? ""}`}
              machines={machineOptions}
              defaultMachineId={chosenMachine}
              defaultDate={chosenDate}
              people={isAdmin ? personOptions : undefined}
              currentUserId={profile.id}
              today={todayStr}
            />
          )}
        </Card>
        </div>

        <Card title={`Your upcoming bookings (${mine.length})`} className="lg:col-span-3">
          <BookingList rows={mine} me={profile} now={now} showMachine empty="You have no upcoming bookings." />
        </Card>
      </div>
    </div>
  );
}
