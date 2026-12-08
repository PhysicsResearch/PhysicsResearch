-- =============================================================================
-- Chemicals: who worked with which chemical, during which period, with a note.
-- Members record their own periods; admins can record them for anyone.
-- =============================================================================
create table public.chemical_work_records (
  id           uuid primary key default gen_random_uuid(),
  chemical_id  uuid not null references public.chemicals (id) on delete cascade,
  user_id      uuid not null default auth.uid()
               constraint chemical_work_records_user_fkey references public.profiles (id) on delete cascade,
  started_on   date not null,
  ended_on     date,                 -- empty = still working with it
  note         text,
  created_by   uuid default auth.uid()
               constraint chemical_work_records_created_by_fkey references public.profiles (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint chemical_work_records_period check (ended_on is null or ended_on >= started_on)
);

create index chemical_work_records_chemical_idx on public.chemical_work_records (chemical_id, started_on desc);
create index chemical_work_records_user_idx on public.chemical_work_records (user_id);

create trigger chemical_work_records_updated_at before update on public.chemical_work_records
  for each row execute function private.set_updated_at();

alter table public.chemical_work_records enable row level security;

create policy "chemical work: members read"
  on public.chemical_work_records for select to authenticated using ((select public.is_member()));
create policy "chemical work: members add their own, admins anyone's"
  on public.chemical_work_records for insert to authenticated
  with check (
    (select public.is_admin())
    or ((select public.is_member()) and user_id = (select auth.uid()) and created_by = (select auth.uid()))
  );
create policy "chemical work: own entries or admin edit"
  on public.chemical_work_records for update to authenticated
  using ((select public.is_admin()) or ((select public.is_member()) and user_id = (select auth.uid())))
  with check ((select public.is_admin()) or ((select public.is_member()) and user_id = (select auth.uid())));
create policy "chemical work: own entries or admin delete"
  on public.chemical_work_records for delete to authenticated
  using ((select public.is_admin()) or ((select public.is_member()) and user_id = (select auth.uid())));

revoke all on public.chemical_work_records from anon, authenticated;
grant select, insert, delete on public.chemical_work_records to authenticated;
-- Only the period and the note can be changed afterwards (not who, which chemical or who recorded it).
grant update (started_on, ended_on, note) on public.chemical_work_records to authenticated;
