-- =============================================================================
-- Correcting the usage log.
--
-- * Members can correct or delete their own entries; admins can do this for any
--   entry. Both go through public.update_withdrawal() and
--   public.delete_withdrawal(), which also fix the stock.
-- * The stock follows the change: when the amount goes down (for example, part
--   of it was brought back unused) the difference goes back into the stock, and
--   the other way round. Deleting an entry puts its whole amount back. As when
--   taking material, only amounts in the stock unit count (chemicals: their own
--   unit; filaments: spools).
-- * "Is there any material left?" changes the item's status only when the entry
--   is the latest one for that item, so correcting an old entry does not
--   overwrite newer information.
-- * withdrawals.edited_at / edited_by show that an entry was changed, and by whom.
-- =============================================================================
alter table public.withdrawals
  add column if not exists edited_at timestamptz,
  add column if not exists edited_by uuid
    constraint withdrawals_edited_by_fkey references public.profiles (id) on delete set null;

-- How much of an entry counts against the stock (0 when the unit is not the stock unit).
create or replace function private.withdrawal_stock_amount(
  p_item_type  text,
  p_amount     numeric,
  p_unit       text,
  p_stock_unit text
)
returns numeric
language sql immutable set search_path = ''
as $$
  select case
    when p_item_type = 'filament' then
      case when lower(coalesce(p_unit, '')) in ('spool', 'spools') then p_amount else 0 end
    when p_stock_unit is not null and lower(coalesce(p_unit, '')) = lower(p_stock_unit) then p_amount
    else 0
  end;
$$;

create or replace function public.update_withdrawal(
  p_id            uuid,
  p_amount        numeric,
  p_unit          text,
  p_purpose       text,
  p_project       text,
  p_taken_on      date,
  p_material_left text      -- 'yes', 'low' or 'none'
)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_old        public.withdrawals;
  v_purpose    text := nullif(btrim(coalesce(p_purpose, '')), '');
  v_project    text := nullif(btrim(coalesce(p_project, '')), '');
  v_unit       text := nullif(btrim(coalesce(p_unit, '')), '');
  v_taken_on   date := coalesce(p_taken_on, current_date);
  v_item_type  text;
  v_item_id    uuid;
  v_status     text;
  v_qty        numeric;
  v_stock_unit text;
  v_new_qty    numeric;
  v_new_status text;
  v_latest     boolean;
begin
  if not public.is_member() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  select * into v_old from public.withdrawals where id = p_id for update;
  if not found then
    raise exception 'This entry no longer exists.' using errcode = 'P0002';
  end if;
  if not public.is_admin() and v_old.user_id is distinct from auth.uid() then
    raise exception 'You can only change your own entries.' using errcode = '42501';
  end if;

  if p_amount is null or p_amount <= 0 then
    raise exception 'Enter how much you took (more than 0). If nothing was used, delete the entry instead.';
  end if;
  if v_purpose is null then
    raise exception 'Enter what you are using it for.';
  end if;
  if p_material_left is null or p_material_left not in ('yes', 'low', 'none') then
    raise exception 'Say whether there is any material left.';
  end if;
  if v_taken_on > current_date + 1 then
    raise exception 'The date cannot be in the future.';
  end if;

  if v_old.chemical_id is not null then
    v_item_type := 'chemical';
    v_item_id := v_old.chemical_id;
    select status, quantity, unit into v_status, v_qty, v_stock_unit
    from public.chemicals where id = v_item_id for update;
    v_unit := coalesce(v_unit, v_stock_unit);
  else
    v_item_type := 'filament';
    v_item_id := v_old.filament_id;
    select status, quantity into v_status, v_qty
    from public.filaments where id = v_item_id for update;
    v_stock_unit := 'spools';
    if lower(coalesce(v_unit, '')) in ('spool', 'spools') then
      if p_amount <> trunc(p_amount) then
        raise exception 'Whole spools only (or use grams for part of a spool).';
      end if;
      v_unit := 'spools';
    end if;
    v_unit := coalesce(v_unit, 'g');
  end if;

  -- Is this entry (with its new date) the latest one for the item?
  v_latest := not exists (
    select 1 from public.withdrawals w
    where w.id <> p_id
      and (w.chemical_id = v_item_id or w.filament_id = v_item_id)
      and (w.taken_on, w.created_at) > (v_taken_on, v_old.created_at)
  );

  v_new_qty := v_qty;
  if v_qty is not null then
    v_new_qty := greatest(
      v_qty
        + private.withdrawal_stock_amount(v_item_type, v_old.amount, v_old.unit, v_stock_unit)
        - private.withdrawal_stock_amount(v_item_type, p_amount, v_unit, v_stock_unit),
      0
    );
    if v_latest and p_material_left = 'none' then
      v_new_qty := 0;
    end if;
  end if;

  v_new_status := v_status;
  if v_latest
     and p_material_left <> v_old.material_left
     and v_status not in ('ordered', 'forbidden', 'disposed') then
    v_new_status := case p_material_left
      when 'none' then case when v_item_type = 'chemical' then 'empty' else 'used_up' end
      when 'low' then 'low'
      else 'in_stock'
    end;
  end if;

  if v_item_type = 'chemical' then
    update public.chemicals set quantity = v_new_qty, status = v_new_status where id = v_item_id;
  else
    update public.filaments set quantity = v_new_qty, status = v_new_status where id = v_item_id;
  end if;

  update public.withdrawals
  set amount = p_amount,
      unit = v_unit,
      purpose = v_purpose,
      project = v_project,
      taken_on = v_taken_on,
      material_left = p_material_left,
      edited_at = now(),
      edited_by = auth.uid()
  where id = p_id;

  return jsonb_build_object(
    'id', p_id,
    'unit', v_stock_unit,
    'quantity_before', v_qty,
    'quantity_after', v_new_qty,
    'status_before', v_status,
    'status_after', v_new_status
  );
end;
$$;

create or replace function public.delete_withdrawal(p_id uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_old        public.withdrawals;
  v_item_type  text;
  v_item_id    uuid;
  v_status     text;
  v_qty        numeric;
  v_stock_unit text;
  v_new_qty    numeric;
  v_new_status text;
begin
  if not public.is_member() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;

  select * into v_old from public.withdrawals where id = p_id for update;
  if not found then
    raise exception 'This entry no longer exists.' using errcode = 'P0002';
  end if;
  if not public.is_admin() and v_old.user_id is distinct from auth.uid() then
    raise exception 'You can only delete your own entries.' using errcode = '42501';
  end if;

  if v_old.chemical_id is not null then
    v_item_type := 'chemical';
    v_item_id := v_old.chemical_id;
    select status, quantity, unit into v_status, v_qty, v_stock_unit
    from public.chemicals where id = v_item_id for update;
  else
    v_item_type := 'filament';
    v_item_id := v_old.filament_id;
    select status, quantity into v_status, v_qty
    from public.filaments where id = v_item_id for update;
    v_stock_unit := 'spools';
  end if;

  v_new_qty := v_qty;
  v_new_status := v_status;
  if v_qty is not null then
    v_new_qty := v_qty + private.withdrawal_stock_amount(v_item_type, v_old.amount, v_old.unit, v_stock_unit);
    -- Material came back into an item marked empty: it is in stock again.
    if v_new_qty > 0 and v_status in ('empty', 'used_up') then
      v_new_status := 'in_stock';
    end if;
  end if;

  if v_item_type = 'chemical' then
    update public.chemicals set quantity = v_new_qty, status = v_new_status where id = v_item_id;
  else
    update public.filaments set quantity = v_new_qty, status = v_new_status where id = v_item_id;
  end if;

  delete from public.withdrawals where id = p_id;

  return jsonb_build_object(
    'id', p_id,
    'unit', v_stock_unit,
    'quantity_before', v_qty,
    'quantity_after', v_new_qty,
    'status_before', v_status,
    'status_after', v_new_status
  );
end;
$$;

revoke execute on function public.update_withdrawal(uuid, numeric, text, text, text, date, text) from public, anon;
grant execute on function public.update_withdrawal(uuid, numeric, text, text, text, date, text) to authenticated;
revoke execute on function public.delete_withdrawal(uuid) from public, anon;
grant execute on function public.delete_withdrawal(uuid) to authenticated;
