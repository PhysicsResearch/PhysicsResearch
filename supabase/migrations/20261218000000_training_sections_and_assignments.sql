-- =============================================================================
-- Trainings for every part of the site, and trainings assigned to people.
--
-- 1. Each training belongs to a section: 'realizelab' (the lab) or 'computing'
--    (Computing & Data). Existing trainings become lab trainings.
-- 2. training_assignments: admins assign trainings to people. A person sees the
--    trainings assigned to them; admins see every assignment. Whether an assigned
--    training is done follows from training_completions, so an assignment stays
--    "to do" again when the training expires and has to be renewed.
-- =============================================================================
alter table public.training_modules
  add column section text not null default 'realizelab'
  constraint training_modules_section_check check (section in ('realizelab', 'computing'));

create table public.training_assignments (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null
               constraint training_assignments_user_fkey references public.profiles (id) on delete cascade,
  module_id    uuid not null references public.training_modules (id) on delete cascade,
  note         text,
  assigned_by  uuid default auth.uid()
               constraint training_assignments_assigned_by_fkey references public.profiles (id) on delete set null,
  assigned_at  timestamptz not null default now(),
  constraint training_assignments_unique unique (user_id, module_id)
);

create index training_assignments_module_idx on public.training_assignments (module_id);

alter table public.training_assignments enable row level security;

create policy "training assignments: own rows or admin"
  on public.training_assignments for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "training assignments: admins assign"
  on public.training_assignments for insert to authenticated
  with check ((select public.is_admin()));
create policy "training assignments: admins edit"
  on public.training_assignments for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "training assignments: admins remove"
  on public.training_assignments for delete to authenticated
  using ((select public.is_admin()));

grant select, insert, update, delete on public.training_assignments to authenticated;
revoke all on public.training_assignments from anon;
