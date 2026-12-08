-- Price paid for a chemical (in the currency set in src/lib/config.ts).
alter table public.chemicals add column if not exists cost numeric(12, 2);
