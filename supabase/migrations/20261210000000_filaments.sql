-- =============================================================================
-- RealizeLab: filament stock
-- =============================================================================
create table public.filaments (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,                     -- product name as sold
  brand           text,
  material        text,                              -- PLA, PCTG, PET-GF15, TPU 60A…
  color           text,
  diameter_mm     numeric(4, 2) default 1.75,
  spool_weight_g  integer check (spool_weight_g is null or spool_weight_g > 0),
  quantity        integer check (quantity is null or quantity >= 0),  -- number of spools
  unit_price      numeric(12, 2),                    -- price per spool
  supplier        text,
  product_url     text,
  status          text not null default 'in_stock',
  ordered_on      date,
  received_on     date,
  location        text,
  notes           text,
  custom_fields   jsonb not null default '[]'::jsonb check (jsonb_typeof(custom_fields) = 'array'),
  created_by      uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create trigger filaments_updated_at before update on public.filaments
  for each row execute function private.set_updated_at();

alter table public.filaments enable row level security;

create policy "filaments: members read"
  on public.filaments for select to authenticated using ((select public.is_member()));
create policy "filaments: admins write"
  on public.filaments for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

grant select, insert, update, delete on public.filaments to authenticated;
revoke all on public.filaments from anon;
