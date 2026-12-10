-- =============================================================================
-- Inactive users: people who finished (left the group) but whose records stay.
--
-- * profiles.left_at is empty for active people and holds the moment an admin set
--   the person inactive. The role is kept, so reactivating someone gives back the
--   access they had (member or admin).
-- * Inactive people have no access to the site: is_member() and is_admin() are
--   false for them. Their training results, machine and chemical access, bookings
--   and usage stay in the database.
-- * Setting someone inactive removes their bookings that have not started yet, so
--   the machines are free for others.
-- * left_at changes only through public.set_user_active() (admins only; never your
--   own account, and there must always be at least one active admin).
-- =============================================================================
alter table public.profiles add column if not exists left_at timestamptz;

create or replace function public.is_member()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(
    (select p.role in ('member', 'admin') and p.left_at is null from public.profiles p where p.id = auth.uid()),
    false
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(
    (select p.role = 'admin' and p.left_at is null from public.profiles p where p.id = auth.uid()),
    false
  );
$$;

-- Same as before, but only active admins count towards "at least one admin", and
-- an inactive person's role cannot change (reactivate them first).
create or replace function public.set_user_role(p_user_id uuid, p_role public.app_role)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can change roles';
  end if;
  if (select left_at from public.profiles where id = p_user_id) is not null then
    raise exception 'This person is inactive. Reactivate them first.';
  end if;
  if p_role <> 'admin'
     and (select role from public.profiles where id = p_user_id) = 'admin'
     and (select count(*) from public.profiles where role = 'admin' and left_at is null) <= 1 then
    raise exception 'There must be at least one admin';
  end if;
  update public.profiles set role = p_role where id = p_user_id;
end;
$$;

create or replace function public.set_user_active(p_user_id uuid, p_active boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_person public.profiles;
begin
  if not public.is_admin() then
    raise exception 'Only admins can change who is active' using errcode = '42501';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'You cannot change whether your own account is active.' using errcode = 'P0001';
  end if;

  select * into v_person from public.profiles where id = p_user_id for update;
  if not found then
    raise exception 'This person does not exist.' using errcode = 'P0002';
  end if;

  if p_active then
    if v_person.left_at is null then
      return;
    end if;
    update public.profiles set left_at = null where id = p_user_id;
    return;
  end if;

  if v_person.left_at is not null then
    return;
  end if;
  if v_person.role = 'pending' then
    raise exception 'Only approved members can be set inactive.' using errcode = 'P0001';
  end if;
  if v_person.role = 'admin'
     and (select count(*) from public.profiles where role = 'admin' and left_at is null) <= 1 then
    raise exception 'There must be at least one admin';
  end if;

  update public.profiles set left_at = now() where id = p_user_id;
  delete from public.machine_bookings where user_id = p_user_id and starts_at > now();
end;
$$;
revoke execute on function public.set_user_active(uuid, boolean) from public, anon;
grant execute on function public.set_user_active(uuid, boolean) to authenticated;
