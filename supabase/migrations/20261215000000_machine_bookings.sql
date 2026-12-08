-- =============================================================================
-- Machine bookings: people block a machine for whole days or a time slot;
-- everyone in the lab can see the bookings.
--
-- * Members book machines they have been given access to (machine_authorizations)
--   that are not retired or out of service. Admins can book any machine, for anyone.
-- * Two bookings of the same machine can never overlap (enforced by the database).
-- * Bookings that have started stay as a record of who used the machine when:
--   members can cancel their own bookings only before they start, and change
--   them only until they end. Admins can change or delete any booking.
-- =============================================================================
create extension if not exists btree_gist with schema extensions;

create table public.machine_bookings (
  id          uuid primary key default gen_random_uuid(),
  machine_id  uuid not null references public.machines (id) on delete cascade,
  user_id     uuid not null default auth.uid()
              constraint machine_bookings_user_fkey references public.profiles (id) on delete cascade,
  starts_at   timestamptz not null,
  ends_at     timestamptz not null,
  note        text,
  created_by  uuid default auth.uid()
              constraint machine_bookings_created_by_fkey references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now(),
  constraint machine_bookings_period check (ends_at > starts_at),
  constraint machine_bookings_no_overlap exclude using gist (machine_id with =, tstzrange(starts_at, ends_at) with &&)
);

create index machine_bookings_starts_idx on public.machine_bookings (starts_at);
create index machine_bookings_user_idx on public.machine_bookings (user_id);

-- May the signed-in user book this machine themselves?
create or replace function public.may_book_machine(p_machine_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_admin()
      or (
        public.is_member()
        and exists (
          select 1
          from public.machine_authorizations a
          join public.machines m on m.id = a.machine_id
          where a.user_id = auth.uid()
            and a.machine_id = p_machine_id
            and m.status not in ('retired', 'out_of_service')
        )
      );
$$;
revoke execute on function public.may_book_machine(uuid) from public, anon;
grant execute on function public.may_book_machine(uuid) to authenticated;

alter table public.machine_bookings enable row level security;

create policy "bookings: members read"
  on public.machine_bookings for select to authenticated using ((select public.is_member()));
create policy "bookings: members book machines they may use, admins anything"
  on public.machine_bookings for insert to authenticated
  with check (
    (select public.is_admin())
    or (
      (select public.is_member())
      and user_id = (select auth.uid())
      and created_by = (select auth.uid())
      and public.may_book_machine(machine_id)
    )
  );
create policy "bookings: own until finished, admins always"
  on public.machine_bookings for update to authenticated
  using ((select public.is_admin()) or ((select public.is_member()) and user_id = (select auth.uid()) and ends_at > now()))
  with check ((select public.is_admin()) or ((select public.is_member()) and user_id = (select auth.uid())));
create policy "bookings: own before start, admins always"
  on public.machine_bookings for delete to authenticated
  using ((select public.is_admin()) or ((select public.is_member()) and user_id = (select auth.uid()) and starts_at > now()));

revoke all on public.machine_bookings from anon, authenticated;
grant select, insert, delete on public.machine_bookings to authenticated;
-- Only the period and the note can be changed (not the machine, the person or who booked it).
grant update (starts_at, ends_at, note) on public.machine_bookings to authenticated;
