-- =============================================================================
-- Machine bookings: cancelling.
--
-- * Cancelling a booking before it starts removes it (the machine was never used).
-- * Cancelling a booking that has started keeps it for later tracking, marked as
--   cancelled (when and by whom); the machine is free again from that moment.
-- * Cancelling goes through public.cancel_booking(); nobody can set or change
--   cancelled_at / cancelled_by directly.
-- * Members can change their own bookings only before they start (so a started
--   booking cannot be shortened quietly instead of being cancelled).
-- =============================================================================
alter table public.machine_bookings
  add column if not exists cancelled_at timestamptz,
  add column if not exists cancelled_by uuid
    constraint machine_bookings_cancelled_by_fkey references public.profiles (id) on delete set null;

alter table public.machine_bookings
  add constraint machine_bookings_cancelled_while_running
  check (cancelled_at is null or (cancelled_at >= starts_at and cancelled_at < ends_at));

-- A cancelled booking only blocks the machine until it was cancelled.
alter table public.machine_bookings drop constraint machine_bookings_no_overlap;
alter table public.machine_bookings add constraint machine_bookings_no_overlap
  exclude using gist (machine_id with =, tstzrange(starts_at, coalesce(cancelled_at, ends_at)) with &&);

drop policy if exists "bookings: own until finished, admins always" on public.machine_bookings;
create policy "bookings: change own before start, admins always"
  on public.machine_bookings for update to authenticated
  using ((select public.is_admin()) or ((select public.is_member()) and user_id = (select auth.uid()) and starts_at > now()))
  with check ((select public.is_admin()) or ((select public.is_member()) and user_id = (select auth.uid()) and starts_at > now()));

-- Returns 'deleted' (had not started yet) or 'cancelled' (kept, marked as cancelled).
create or replace function public.cancel_booking(p_booking_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  b public.machine_bookings;
begin
  if not public.is_member() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  select * into b from public.machine_bookings where id = p_booking_id for update;
  if not found then
    raise exception 'This booking does not exist.' using errcode = 'P0002';
  end if;
  if b.user_id <> auth.uid() and not public.is_admin() then
    raise exception 'You can only cancel your own bookings.' using errcode = '42501';
  end if;
  if b.cancelled_at is not null then
    raise exception 'This booking was already cancelled.' using errcode = 'P0001';
  end if;

  if b.starts_at > now() then
    delete from public.machine_bookings where id = b.id;
    return 'deleted';
  end if;
  if b.ends_at <= now() then
    raise exception 'This booking is already over.' using errcode = 'P0001';
  end if;

  update public.machine_bookings
  set cancelled_at = now(), cancelled_by = auth.uid()
  where id = b.id;
  return 'cancelled';
end;
$$;
revoke execute on function public.cancel_booking(uuid) from public, anon;
grant execute on function public.cancel_booking(uuid) to authenticated;

-- New bookings cannot arrive already marked as cancelled.
revoke insert on public.machine_bookings from authenticated;
grant insert (machine_id, user_id, starts_at, ends_at, note, created_by) on public.machine_bookings to authenticated;
