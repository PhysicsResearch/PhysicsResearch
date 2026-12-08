-- =============================================================================
-- Chemicals: intended use and how often the chemical is used.
-- (Table-level grants and row level security already cover new columns.)
-- =============================================================================
alter table public.chemicals
  add column if not exists intended_use  text,  -- what it is used for, in which process or project
  add column if not exists use_frequency text;  -- daily, weekly, monthly, occasionally, once (see src/lib/config.ts)
