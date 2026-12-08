-- =============================================================================
-- Machine access: which users may use which machines. Admins grant and revoke;
-- every member can see the list (so people know who may use a machine).
-- =============================================================================
create table public.machine_authorizations (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null
              constraint machine_authorizations_user_fkey references public.profiles (id) on delete cascade,
  machine_id  uuid not null references public.machines (id) on delete cascade,
  note        text,
  granted_by  uuid default auth.uid()
              constraint machine_authorizations_granted_by_fkey references public.profiles (id) on delete set null,
  granted_at  timestamptz not null default now(),
  constraint machine_authorizations_unique unique (user_id, machine_id)
);

create index machine_authorizations_machine_idx on public.machine_authorizations (machine_id);

alter table public.machine_authorizations enable row level security;

create policy "machine access: members read"
  on public.machine_authorizations for select to authenticated using ((select public.is_member()));
create policy "machine access: admins grant"
  on public.machine_authorizations for insert to authenticated with check ((select public.is_admin()));
create policy "machine access: admins edit"
  on public.machine_authorizations for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "machine access: admins revoke"
  on public.machine_authorizations for delete to authenticated using ((select public.is_admin()));

grant select, insert, update, delete on public.machine_authorizations to authenticated;
revoke all on public.machine_authorizations from anon;
