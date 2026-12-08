-- =============================================================================
-- Usage log: members register what they take out of the chemical and filament stock.
--
-- Members cannot edit the stock tables themselves, so a withdrawal is recorded
-- through public.record_withdrawal(), which also updates the stock:
--   * the quantity goes down when the unit matches the stock unit
--     (chemicals: their own unit; filaments: "spools");
--   * "running low" / "used up" set the status;
--   * the first withdrawal of an item that was still "ordered" marks it received.
-- Admins can correct or delete entries; that does not change the stock back.
-- =============================================================================
create table public.withdrawals (
  id             uuid primary key default gen_random_uuid(),
  chemical_id    uuid references public.chemicals (id) on delete cascade,
  filament_id    uuid references public.filaments (id) on delete cascade,
  amount         numeric(12, 3) not null check (amount > 0),
  unit           text,
  purpose        text not null check (length(btrim(purpose)) > 0),
  project        text,
  taken_on       date not null default current_date,
  material_left  text not null check (material_left in ('yes', 'low', 'none')),
  user_id        uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at     timestamptz not null default now(),
  constraint withdrawals_one_item check (num_nonnulls(chemical_id, filament_id) = 1)
);

create index withdrawals_chemical_idx on public.withdrawals (chemical_id, taken_on desc);
create index withdrawals_filament_idx on public.withdrawals (filament_id, taken_on desc);
create index withdrawals_user_idx on public.withdrawals (user_id);

alter table public.withdrawals enable row level security;

create policy "withdrawals: members read"
  on public.withdrawals for select to authenticated using ((select public.is_member()));
create policy "withdrawals: admins correct"
  on public.withdrawals for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "withdrawals: admins delete"
  on public.withdrawals for delete to authenticated using ((select public.is_admin()));
-- No insert policy: new entries only come from public.record_withdrawal().

grant select, update, delete on public.withdrawals to authenticated;
revoke all on public.withdrawals from anon;

create or replace function public.record_withdrawal(
  p_item_type     text,     -- 'chemical' or 'filament'
  p_item_id       uuid,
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
  v_purpose    text := nullif(btrim(coalesce(p_purpose, '')), '');
  v_project    text := nullif(btrim(coalesce(p_project, '')), '');
  v_unit       text := nullif(btrim(coalesce(p_unit, '')), '');
  v_taken_on   date := coalesce(p_taken_on, current_date);
  v_status     text;
  v_qty        numeric;
  v_stock_unit text;
  v_new_qty    numeric;
  v_new_status text;
  v_id         uuid;
begin
  if not public.is_member() then
    raise exception 'Not authorized' using errcode = '42501';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Enter how much you took (more than 0).';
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

  if p_item_type = 'chemical' then
    select status, quantity, unit into v_status, v_qty, v_stock_unit
    from public.chemicals where id = p_item_id for update;
    if not found then
      raise exception 'Chemical not found.';
    end if;
    if v_status = 'forbidden' then
      raise exception 'This chemical is forbidden in the lab.';
    end if;
    if v_status = 'disposed' then
      raise exception 'This chemical has been disposed of.';
    end if;

    v_new_qty := v_qty;
    if v_qty is not null and v_unit is not null and lower(v_unit) = lower(coalesce(v_stock_unit, '')) then
      v_new_qty := greatest(v_qty - p_amount, 0);
    end if;
    if p_material_left = 'none' and v_qty is not null then
      v_new_qty := 0;
    end if;
    v_new_status := case p_material_left
      when 'none' then 'empty'
      when 'low' then 'low'
      else case when v_status in ('ordered', 'empty') then 'in_stock' else v_status end
    end;

    update public.chemicals
    set quantity = v_new_qty,
        status = v_new_status,
        received_on = case when v_status = 'ordered' then coalesce(received_on, v_taken_on) else received_on end
    where id = p_item_id;

    insert into public.withdrawals (chemical_id, amount, unit, purpose, project, taken_on, material_left, user_id)
    values (p_item_id, p_amount, coalesce(v_unit, v_stock_unit), v_purpose, v_project, v_taken_on, p_material_left, auth.uid())
    returning id into v_id;

  elsif p_item_type = 'filament' then
    select status, quantity into v_status, v_qty
    from public.filaments where id = p_item_id for update;
    if not found then
      raise exception 'Filament not found.';
    end if;
    v_stock_unit := 'spools';

    v_new_qty := v_qty;
    if lower(coalesce(v_unit, '')) in ('spool', 'spools') then
      if p_amount <> trunc(p_amount) then
        raise exception 'Whole spools only (or use grams for part of a spool).';
      end if;
      v_unit := 'spools';
      if v_qty is not null then
        v_new_qty := greatest(v_qty - p_amount::integer, 0);
      end if;
    end if;
    if p_material_left = 'none' and v_qty is not null then
      v_new_qty := 0;
    end if;
    v_new_status := case p_material_left
      when 'none' then 'used_up'
      when 'low' then 'low'
      else case when v_status in ('ordered', 'used_up') then 'in_stock' else v_status end
    end;

    update public.filaments
    set quantity = v_new_qty,
        status = v_new_status,
        received_on = case when v_status = 'ordered' then coalesce(received_on, v_taken_on) else received_on end
    where id = p_item_id;

    insert into public.withdrawals (filament_id, amount, unit, purpose, project, taken_on, material_left, user_id)
    values (p_item_id, p_amount, coalesce(v_unit, 'g'), v_purpose, v_project, v_taken_on, p_material_left, auth.uid())
    returning id into v_id;

  else
    raise exception 'Unknown item type.';
  end if;

  return jsonb_build_object(
    'id', v_id,
    'unit', v_stock_unit,
    'quantity_before', v_qty,
    'quantity_after', v_new_qty,
    'status_before', v_status,
    'status_after', v_new_status
  );
end;
$$;

revoke execute on function public.record_withdrawal(text, uuid, numeric, text, text, text, date, text) from public, anon;
grant execute on function public.record_withdrawal(text, uuid, numeric, text, text, text, date, text) to authenticated;
