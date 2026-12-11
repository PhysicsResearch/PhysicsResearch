-- =============================================================================
-- Deleting users, and rejecting requests to join the site.
--
-- * public.delete_user() removes the person's login account (auth.users). Their
--   profile goes with it, and so do their training progress, quiz results,
--   training completions and assignments, machine and chemical access, chemical
--   work records and machine bookings.
-- * Records they made for the lab are kept without their name: material taken
--   from stock (usage log), and machines, chemicals, maintenance logs or guide
--   pages they created, changed or signed off.
-- * Rejecting someone who is waiting for approval uses the same function. They
--   can sign up again later with the same email address.
-- * Admins only; never your own account, and there must always be at least one
--   active admin. To keep someone's records, set them inactive instead.
-- =============================================================================
create or replace function public.delete_user(p_user_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_person public.profiles;
begin
  if not public.is_admin() then
    raise exception 'Only admins can delete users' using errcode = '42501';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'You cannot delete your own account.' using errcode = 'P0001';
  end if;

  select * into v_person from public.profiles where id = p_user_id for update;
  if not found then
    raise exception 'This person does not exist.' using errcode = 'P0002';
  end if;
  if v_person.role = 'admin'
     and v_person.left_at is null
     and (select count(*) from public.profiles where role = 'admin' and left_at is null) <= 1 then
    raise exception 'There must be at least one admin';
  end if;

  delete from auth.users where id = p_user_id;
end;
$$;
revoke execute on function public.delete_user(uuid) from public, anon;
grant execute on function public.delete_user(uuid) to authenticated;
