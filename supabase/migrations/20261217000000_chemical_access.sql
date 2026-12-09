-- =============================================================================
-- Chemical access: which users may use which chemicals. Admins grant and revoke;
-- every member can see the list. Chemicals that are forbidden in the lab cannot
-- be granted.
-- =============================================================================
create table public.chemical_authorizations (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null
               constraint chemical_authorizations_user_fkey references public.profiles (id) on delete cascade,
  chemical_id  uuid not null references public.chemicals (id) on delete cascade,
  note         text,
  granted_by   uuid default auth.uid()
               constraint chemical_authorizations_granted_by_fkey references public.profiles (id) on delete set null,
  granted_at   timestamptz not null default now(),
  constraint chemical_authorizations_unique unique (user_id, chemical_id)
);

create index chemical_authorizations_chemical_idx on public.chemical_authorizations (chemical_id);

alter table public.chemical_authorizations enable row level security;

create policy "chemical access: members read"
  on public.chemical_authorizations for select to authenticated using ((select public.is_member()));
create policy "chemical access: admins grant (not forbidden chemicals)"
  on public.chemical_authorizations for insert to authenticated
  with check (
    (select public.is_admin())
    and not exists (
      select 1 from public.chemicals c where c.id = chemical_authorizations.chemical_id and c.status = 'forbidden'
    )
  );
create policy "chemical access: admins edit"
  on public.chemical_authorizations for update to authenticated
  using ((select public.is_admin()))
  with check (
    (select public.is_admin())
    and not exists (
      select 1 from public.chemicals c where c.id = chemical_authorizations.chemical_id and c.status = 'forbidden'
    )
  );
create policy "chemical access: admins revoke"
  on public.chemical_authorizations for delete to authenticated using ((select public.is_admin()));

grant select, insert, update, delete on public.chemical_authorizations to authenticated;
revoke all on public.chemical_authorizations from anon;
