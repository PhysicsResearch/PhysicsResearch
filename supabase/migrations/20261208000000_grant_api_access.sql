-- =============================================================================
-- Give signed-in users access to the site's tables.
--
-- Supabase projects created with "automatically expose new tables" switched
-- off do not grant the API roles any access to new tables, so every query
-- failed with "permission denied". This grants the access the site needs.
-- Row Level Security (see the first migration) still decides which rows each
-- user can see or change.
--
-- Safe to run more than once.
-- =============================================================================

grant usage on schema public to authenticated;

grant select, insert, update, delete on
  public.profiles,
  public.training_modules,
  public.training_parts,
  public.quiz_questions,
  public.quiz_answer_keys,
  public.training_progress,
  public.quiz_attempts,
  public.training_completions,
  public.machines,
  public.maintenance_logs,
  public.chemicals
to authenticated;

-- Users may only change their own name; roles change through set_user_role().
revoke update on public.profiles from authenticated;
grant update (full_name) on public.profiles to authenticated;

-- Signed-out visitors never read the database directly.
revoke all on
  public.profiles,
  public.training_modules,
  public.training_parts,
  public.quiz_questions,
  public.quiz_answer_keys,
  public.training_progress,
  public.quiz_attempts,
  public.training_completions,
  public.machines,
  public.maintenance_logs,
  public.chemicals
from anon;

-- Used inside the security rules, so signed-in users must be able to call them.
grant execute on function public.is_member() to authenticated;
grant execute on function public.is_admin() to authenticated;
