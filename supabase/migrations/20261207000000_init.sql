-- =============================================================================
-- Physics Research — initial schema
--
-- Run this once on a fresh Supabase project:
--   * Supabase dashboard → SQL Editor → paste this file → Run, or
--   * `npx supabase db push` (after `npx supabase link`).
--
-- Security model
--   * Every table has Row Level Security (RLS) enabled.
--   * Roles live in public.profiles.role:
--       pending  – signed up, waiting for an admin to approve (no access)
--       member   – can view everything, log maintenance, take trainings
--       admin    – can edit everything and manage users
--   * The FIRST account that signs up becomes admin automatically.
--   * Quiz answer keys are only readable by admins; members submit answers to
--     public.submit_quiz(), which grades them inside the database.
-- =============================================================================

create schema if not exists private;

-- -----------------------------------------------------------------------------
-- Profiles & roles
-- -----------------------------------------------------------------------------
create type public.app_role as enum ('pending', 'member', 'admin');

create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text not null,
  full_name   text,
  role        public.app_role not null default 'pending',
  created_at  timestamptz not null default now()
);
alter table public.profiles enable row level security;

create or replace function public.is_member()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(
    (select p.role in ('member', 'admin') from public.profiles p where p.id = auth.uid()),
    false
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(
    (select p.role = 'admin' from public.profiles p where p.id = auth.uid()),
    false
  );
$$;

-- New auth user → profile. The very first user becomes admin.
create or replace function private.handle_new_user()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    coalesce(new.email, ''),
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    case when exists (select 1 from public.profiles) then 'pending' else 'admin' end::public.app_role
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Accounts created before this migration ran get a profile too (oldest = admin).
insert into public.profiles (id, email, full_name, role)
select
  u.id,
  coalesce(u.email, ''),
  nullif(trim(u.raw_user_meta_data ->> 'full_name'), ''),
  case when row_number() over (order by u.created_at) = 1 then 'admin' else 'pending' end::public.app_role
from auth.users u
on conflict (id) do nothing;

create policy "profiles: members see everyone, others see themselves"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_member()));

create policy "profiles: users update their own row"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Users may only change their own name; roles change through set_user_role().
revoke update on public.profiles from authenticated, anon;
grant update (full_name) on public.profiles to authenticated;

create or replace function public.set_user_role(p_user_id uuid, p_role public.app_role)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only admins can change roles';
  end if;
  if p_role <> 'admin'
     and (select role from public.profiles where id = p_user_id) = 'admin'
     and (select count(*) from public.profiles where role = 'admin') <= 1 then
    raise exception 'There must be at least one admin';
  end if;
  update public.profiles set role = p_role where id = p_user_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Shared helpers
-- -----------------------------------------------------------------------------
create or replace function private.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Training (defined first: machines can require a training module)
-- -----------------------------------------------------------------------------
create table public.training_modules (
  id            uuid primary key default gen_random_uuid(),
  title         text not null,
  description   text not null default '',
  is_published  boolean not null default false,
  pass_score    integer not null default 100 check (pass_score between 0 and 100),
  valid_months  integer check (valid_months is null or valid_months > 0),
  sort_order    integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table public.training_parts (
  id          uuid primary key default gen_random_uuid(),
  module_id   uuid not null references public.training_modules (id) on delete cascade,
  title       text not null,
  content     text not null default '',
  video_url   text,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index on public.training_parts (module_id, sort_order);

create table public.quiz_questions (
  id          uuid primary key default gen_random_uuid(),
  part_id     uuid not null references public.training_parts (id) on delete cascade,
  prompt      text not null,
  kind        text not null default 'single' check (kind in ('single', 'multiple')),
  options     jsonb not null default '[]'::jsonb check (jsonb_typeof(options) = 'array'),
  image_path  text,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now()
);
create index on public.quiz_questions (part_id, sort_order);

-- Answer keys are kept apart so members can never read them.
create table public.quiz_answer_keys (
  question_id  uuid primary key references public.quiz_questions (id) on delete cascade,
  correct      jsonb not null default '[]'::jsonb check (jsonb_typeof(correct) = 'array'),
  explanation  text
);

create table public.training_progress (
  user_id       uuid not null references public.profiles (id) on delete cascade,
  part_id       uuid not null references public.training_parts (id) on delete cascade,
  score         integer,
  completed_at  timestamptz not null default now(),
  primary key (user_id, part_id)
);

create table public.quiz_attempts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles (id) on delete cascade,
  part_id     uuid not null references public.training_parts (id) on delete cascade,
  score       integer not null,
  passed      boolean not null,
  answers     jsonb not null,
  created_at  timestamptz not null default now()
);
create index on public.quiz_attempts (user_id, part_id);

-- One row each time a user finishes every part of a module (the formal record).
create table public.training_completions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (id) on delete cascade,
  module_id     uuid not null references public.training_modules (id) on delete cascade,
  completed_at  timestamptz not null default now(),
  signed_off_by uuid references public.profiles (id) on delete set null,
  note          text
);
create index on public.training_completions (user_id, module_id, completed_at desc);

create trigger training_modules_updated_at before update on public.training_modules
  for each row execute function private.set_updated_at();
create trigger training_parts_updated_at before update on public.training_parts
  for each row execute function private.set_updated_at();

alter table public.training_modules     enable row level security;
alter table public.training_parts       enable row level security;
alter table public.quiz_questions       enable row level security;
alter table public.quiz_answer_keys     enable row level security;
alter table public.training_progress    enable row level security;
alter table public.quiz_attempts        enable row level security;
alter table public.training_completions enable row level security;

create policy "modules: members read published, admins read all"
  on public.training_modules for select to authenticated
  using ((select public.is_admin()) or ((select public.is_member()) and is_published));
create policy "modules: admins write"
  on public.training_modules for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "parts: members read published, admins read all"
  on public.training_parts for select to authenticated
  using (
    (select public.is_admin())
    or ((select public.is_member()) and exists (
      select 1 from public.training_modules m where m.id = module_id and m.is_published))
  );
create policy "parts: admins write"
  on public.training_parts for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "questions: members read published, admins read all"
  on public.quiz_questions for select to authenticated
  using (
    (select public.is_admin())
    or ((select public.is_member()) and exists (
      select 1 from public.training_parts p
      join public.training_modules m on m.id = p.module_id
      where p.id = part_id and m.is_published))
  );
create policy "questions: admins write"
  on public.quiz_questions for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "answer keys: admins only"
  on public.quiz_answer_keys for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- Progress, attempts and completions are written only by the functions below.
create policy "progress: own rows or admin"
  on public.training_progress for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "progress: admins delete"
  on public.training_progress for delete to authenticated
  using ((select public.is_admin()));

create policy "attempts: own rows or admin"
  on public.quiz_attempts for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

create policy "completions: own rows or admin"
  on public.training_completions for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
create policy "completions: admins sign off"
  on public.training_completions for insert to authenticated
  with check ((select public.is_admin()));
create policy "completions: admins delete"
  on public.training_completions for delete to authenticated
  using ((select public.is_admin()));

-- --- training logic ----------------------------------------------------------

-- Raises unless the current user may work on this part (member, module
-- published or user is admin, and every earlier part already completed).
create or replace function private.assert_part_unlocked(p_part_id uuid)
returns uuid  -- the module id
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_part public.training_parts;
  v_published boolean;
begin
  if auth.uid() is null or not public.is_member() then
    raise exception 'Not authorized';
  end if;

  select * into v_part from public.training_parts where id = p_part_id;
  if not found then
    raise exception 'Training part not found';
  end if;

  select is_published into v_published from public.training_modules where id = v_part.module_id;
  if not v_published and not public.is_admin() then
    raise exception 'This training is not published';
  end if;

  if exists (
    select 1 from public.training_parts p
    where p.module_id = v_part.module_id
      and (p.sort_order, p.created_at, p.id) < (v_part.sort_order, v_part.created_at, v_part.id)
      and not exists (
        select 1 from public.training_progress tp
        where tp.part_id = p.id and tp.user_id = auth.uid())
  ) then
    raise exception 'Complete the previous parts first';
  end if;

  return v_part.module_id;
end;
$$;

-- Marks a part complete; when it was the last missing part, records a completion.
create or replace function private.record_part_completion(p_user uuid, p_part_id uuid, p_score integer)
returns boolean  -- true when the whole module is now complete
language plpgsql security definer set search_path = ''
as $$
declare
  v_module uuid;
  v_inserted integer;
  v_remaining integer;
begin
  select module_id into v_module from public.training_parts where id = p_part_id;

  insert into public.training_progress (user_id, part_id, score)
  values (p_user, p_part_id, p_score)
  on conflict (user_id, part_id) do nothing;
  get diagnostics v_inserted = row_count;

  select count(*) into v_remaining
  from public.training_parts p
  where p.module_id = v_module
    and not exists (
      select 1 from public.training_progress tp
      where tp.part_id = p.id and tp.user_id = p_user);

  if v_inserted > 0 and v_remaining = 0 then
    insert into public.training_completions (user_id, module_id) values (p_user, v_module);
  end if;

  return v_remaining = 0;
end;
$$;

create or replace function private.int_set(p jsonb)
returns integer[]
language sql immutable
as $$
  select coalesce(
    (select array_agg(distinct x::integer order by x::integer)
     from jsonb_array_elements_text(case when jsonb_typeof(p) = 'array' then p else '[]'::jsonb end) as x),
    '{}'::integer[]);
$$;

-- Complete a reading/video part (parts that have no quiz).
create or replace function public.complete_part(p_part_id uuid)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_module_done boolean;
begin
  perform private.assert_part_unlocked(p_part_id);
  if exists (select 1 from public.quiz_questions where part_id = p_part_id) then
    raise exception 'This part is completed by passing its quiz';
  end if;
  v_module_done := private.record_part_completion(auth.uid(), p_part_id, null);
  return jsonb_build_object('module_completed', v_module_done);
end;
$$;

-- Grade a quiz. p_answers = {"<question id>": [selected option indexes], ...}
-- Correct answers and explanations are only returned once the quiz is passed.
create or replace function public.submit_quiz(p_part_id uuid, p_answers jsonb)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_module_id uuid;
  v_module public.training_modules;
  v_total integer := 0;
  v_correct integer := 0;
  v_score integer;
  v_passed boolean;
  v_ok boolean;
  v_results jsonb := '[]'::jsonb;
  v_module_done boolean := false;
  q record;
begin
  v_module_id := private.assert_part_unlocked(p_part_id);
  select m.* into v_module from public.training_modules m where m.id = v_module_id;

  for q in
    select qq.id, coalesce(k.correct, '[]'::jsonb) as correct, k.explanation
    from public.quiz_questions qq
    left join public.quiz_answer_keys k on k.question_id = qq.id
    where qq.part_id = p_part_id
    order by qq.sort_order, qq.created_at, qq.id
  loop
    v_total := v_total + 1;
    v_ok := private.int_set(coalesce(p_answers -> q.id::text, '[]'::jsonb)) = private.int_set(q.correct);
    if v_ok then
      v_correct := v_correct + 1;
    end if;
    v_results := v_results || jsonb_build_array(jsonb_build_object(
      'question_id', q.id, 'correct', v_ok, 'answer', q.correct, 'explanation', q.explanation));
  end loop;

  if v_total = 0 then
    raise exception 'This part has no quiz';
  end if;

  v_score := round(100.0 * v_correct / v_total);
  v_passed := v_score >= v_module.pass_score;

  insert into public.quiz_attempts (user_id, part_id, score, passed, answers)
  values (auth.uid(), p_part_id, v_score, v_passed, coalesce(p_answers, '{}'::jsonb));

  if v_passed then
    v_module_done := private.record_part_completion(auth.uid(), p_part_id, v_score);
  else
    -- Only say which questions were wrong, not what the right answers are.
    select coalesce(jsonb_agg(r - 'answer' - 'explanation'), '[]'::jsonb) into v_results
    from jsonb_array_elements(v_results) as r;
  end if;

  return jsonb_build_object(
    'score', v_score, 'passed', v_passed, 'correct', v_correct, 'total', v_total,
    'pass_score', v_module.pass_score, 'module_completed', v_module_done, 'results', v_results);
end;
$$;

-- Clear the current user's progress in a module so they can take it again
-- (e.g. when the certification expired). Past completions are kept.
create or replace function public.restart_module(p_module_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_member() then
    raise exception 'Not authorized';
  end if;
  delete from public.training_progress tp
  using public.training_parts p
  where p.id = tp.part_id and p.module_id = p_module_id and tp.user_id = auth.uid();
end;
$$;

-- -----------------------------------------------------------------------------
-- RealizeLab: machines & maintenance
-- -----------------------------------------------------------------------------
create table public.machines (
  id                  uuid primary key default gen_random_uuid(),
  name                text not null,
  category            text,
  manufacturer        text,
  model               text,
  serial_number       text,
  location            text,
  status              text not null default 'operational',
  acquisition_date    date,
  cost                numeric(12, 2),
  vendor              text,
  funding_source      text,
  warranty_until      date,
  manual_url          text,
  required_module_id  uuid references public.training_modules (id) on delete set null,
  notes               text,
  custom_fields       jsonb not null default '[]'::jsonb check (jsonb_typeof(custom_fields) = 'array'),
  created_by          uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create table public.maintenance_logs (
  id            uuid primary key default gen_random_uuid(),
  machine_id    uuid not null references public.machines (id) on delete cascade,
  performed_on  date not null default current_date,
  kind          text not null default 'routine',
  description   text not null,
  performed_by  text,
  cost          numeric(12, 2),
  next_due      date,
  created_by    uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at    timestamptz not null default now()
);
create index on public.maintenance_logs (machine_id, performed_on desc);

create trigger machines_updated_at before update on public.machines
  for each row execute function private.set_updated_at();

alter table public.machines enable row level security;
alter table public.maintenance_logs enable row level security;

create policy "machines: members read"
  on public.machines for select to authenticated using ((select public.is_member()));
create policy "machines: admins write"
  on public.machines for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- Members may change only the status of a machine (e.g. report it out of service).
create or replace function public.set_machine_status(p_machine_id uuid, p_status text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_member() then
    raise exception 'Not authorized';
  end if;
  update public.machines set status = p_status where id = p_machine_id;
end;
$$;

create policy "maintenance: members read"
  on public.maintenance_logs for select to authenticated using ((select public.is_member()));
create policy "maintenance: members add their own entries"
  on public.maintenance_logs for insert to authenticated
  with check ((select public.is_member()) and created_by = (select auth.uid()));
create policy "maintenance: authors and admins edit"
  on public.maintenance_logs for update to authenticated
  using (created_by = (select auth.uid()) or (select public.is_admin()))
  with check (created_by = (select auth.uid()) or (select public.is_admin()));
create policy "maintenance: authors and admins delete"
  on public.maintenance_logs for delete to authenticated
  using (created_by = (select auth.uid()) or (select public.is_admin()));

-- -----------------------------------------------------------------------------
-- RealizeLab: chemicals
-- -----------------------------------------------------------------------------
create table public.chemicals (
  id              uuid primary key default gen_random_uuid(),
  name            text not null,
  cas_number      text,
  formula         text,
  category        text,
  supplier        text,
  catalog_number  text,
  product_url     text,
  quantity        numeric(12, 3),
  unit            text,
  location        text,
  status          text not null default 'in_stock',
  hazards         text[] not null default '{}',
  sds_path        text,
  sds_url         text,
  received_on     date,
  expires_on      date,
  notes           text,
  custom_fields   jsonb not null default '[]'::jsonb check (jsonb_typeof(custom_fields) = 'array'),
  created_by      uuid references public.profiles (id) on delete set null default auth.uid(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create trigger chemicals_updated_at before update on public.chemicals
  for each row execute function private.set_updated_at();

alter table public.chemicals enable row level security;

create policy "chemicals: members read"
  on public.chemicals for select to authenticated using ((select public.is_member()));
create policy "chemicals: admins write"
  on public.chemicals for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- -----------------------------------------------------------------------------
-- File storage (private buckets; files are served through short-lived signed URLs)
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values
  ('sds', 'sds', false, 52428800),                       -- safety data sheets, 50 MB max
  ('training-media', 'training-media', false, 52428800)  -- images used in trainings
on conflict (id) do nothing;

create policy "storage: members read lab files"
  on storage.objects for select to authenticated
  using (bucket_id in ('sds', 'training-media') and (select public.is_member()));
create policy "storage: admins upload lab files"
  on storage.objects for insert to authenticated
  with check (bucket_id in ('sds', 'training-media') and (select public.is_admin()));
create policy "storage: admins update lab files"
  on storage.objects for update to authenticated
  using (bucket_id in ('sds', 'training-media') and (select public.is_admin()));
create policy "storage: admins delete lab files"
  on storage.objects for delete to authenticated
  using (bucket_id in ('sds', 'training-media') and (select public.is_admin()));

-- -----------------------------------------------------------------------------
-- Function permissions: only signed-in users may call the RPCs.
-- -----------------------------------------------------------------------------
revoke execute on function public.set_user_role(uuid, public.app_role) from public, anon;
revoke execute on function public.complete_part(uuid) from public, anon;
revoke execute on function public.submit_quiz(uuid, jsonb) from public, anon;
revoke execute on function public.restart_module(uuid) from public, anon;
revoke execute on function public.set_machine_status(uuid, text) from public, anon;
grant execute on function public.set_machine_status(uuid, text) to authenticated;
grant execute on function public.set_user_role(uuid, public.app_role) to authenticated;
grant execute on function public.complete_part(uuid) to authenticated;
grant execute on function public.submit_quiz(uuid, jsonb) to authenticated;
grant execute on function public.restart_module(uuid) to authenticated;
