-- =============================================================================
-- User guide: pages shown with a contents tree on the side (used by Computing &
-- Data; the section column allows a RealizeLab guide later).
--
-- * Pages can sit inside other pages (parent_id); the database refuses loops,
--   parents from another section, and deleting a page that still has sub-pages.
-- * The page with slug 'introduction' is the guide's start page.
-- * Members read published pages; admins read and edit everything.
-- * Ends with the first outline: placeholder pages to be written.
-- =============================================================================
create table public.guide_pages (
  id            uuid primary key default gen_random_uuid(),
  section       text not null default 'computing'
                constraint guide_pages_section_check check (section in ('realizelab', 'computing')),
  parent_id     uuid references public.guide_pages (id) on delete restrict,
  slug          text not null
                constraint guide_pages_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and slug <> 'new'),
  title         text not null constraint guide_pages_title_check check (length(trim(title)) > 0),
  content       text not null default '',
  sort_order    integer not null default 0,
  is_published  boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  updated_by    uuid default auth.uid()
                constraint guide_pages_updated_by_fkey references public.profiles (id) on delete set null,
  constraint guide_pages_slug_unique unique (section, slug)
);

create index guide_pages_parent_idx on public.guide_pages (parent_id);

create trigger guide_pages_updated_at before update on public.guide_pages
  for each row execute function private.set_updated_at();

-- A page's parent must be in the same section and must not be the page itself or one of its sub-pages.
create or replace function private.check_guide_parent()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.parent_id is null then
    return new;
  end if;
  if new.parent_id = new.id then
    raise exception 'A page cannot be placed inside itself.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.guide_pages p where p.id = new.parent_id and p.section = new.section) then
    raise exception 'The parent page does not exist in this section.' using errcode = 'P0001';
  end if;
  if exists (
    with recursive up as (
      select p.id, p.parent_id from public.guide_pages p where p.id = new.parent_id
      union
      select p.id, p.parent_id from public.guide_pages p join up on p.id = up.parent_id
    )
    select 1 from up where up.id = new.id
  ) then
    raise exception 'A page cannot be placed inside one of its own sub-pages.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

create trigger guide_pages_check_parent before insert or update of parent_id, section on public.guide_pages
  for each row execute function private.check_guide_parent();

alter table public.guide_pages enable row level security;

create policy "guide: members read published, admins read all"
  on public.guide_pages for select to authenticated
  using ((select public.is_admin()) or ((select public.is_member()) and is_published));
create policy "guide: admins add"
  on public.guide_pages for insert to authenticated with check ((select public.is_admin()));
create policy "guide: admins edit"
  on public.guide_pages for update to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "guide: admins delete"
  on public.guide_pages for delete to authenticated using ((select public.is_admin()));

grant select, insert, update, delete on public.guide_pages to authenticated;
revoke all on public.guide_pages from anon;

-- --- first outline (placeholders) ---------------------------------------------
do $outline$
declare
  v_remote  uuid;
  v_storage uuid;
begin
  if exists (select 1 from public.guide_pages where section = 'computing') then
    return;
  end if;

  insert into public.guide_pages (section, slug, title, sort_order, content) values
  ('computing', 'introduction', 'Introduction', 0, $md$
Welcome to the Computing & Data user guide. Use the contents on the left to find your way around.

New here? Watch the intro video above, then take the Computing & Data training (see **Your training**).

Some basics from the intro video:

- Data and intellectual property generated during your research belong to the institution, not to an individual person.
- You are responsible for processing data in a legal and responsible way, and for keeping things organised and documented.
- Some tutorials are mandatory and listed in your training list; others depend on what you need.

> **Placeholder:** this guide is still being written.
$md$),
  ('computing', 'getting-access', 'Getting access', 10, $md$
> **Placeholder:** this page still has to be written.

Planned: how to get an account for the servers and the NAS, your first login, and who approves access.
$md$);

  insert into public.guide_pages (section, slug, title, sort_order, content)
  values ('computing', 'remote-desktop', 'Remote desktop', 20, $md$
You work on a remote Windows server. How you connect depends on your computer: see the pages below.

> **Placeholder:** this page still has to be completed.
$md$)
  returning id into v_remote;

  insert into public.guide_pages (section, parent_id, slug, title, sort_order, content) values
  ('computing', v_remote, 'institution-laptop', 'From a laptop of the institution', 0, $md$
A laptop from the institution connects directly via **Remote Desktop** on the internal network.

> **Placeholder:** step-by-step instructions to be added.
$md$),
  ('computing', v_remote, 'own-computer', 'From your own computer (Citrix)', 10, $md$
On a private computer (for example as a master or bachelor student): connect to **eduroam** and use **Citrix**, following its instructions.

> **Placeholder:** step-by-step instructions to be added.
$md$),
  ('computing', v_remote, 'shared-server', 'Working on a shared server', 20, $md$
The remote server is shared with other users:

- Never reboot the machine or turn it off: other people are working on it.
- Be mindful of the resources you use, and close programs you are not using.
- Save your work regularly, in case the machine crashes.
- Keep the server tidy: do not store data on it (see [Data storage](/computing/data-storage)).

> **Placeholder:** this page still has to be completed.
$md$);

  insert into public.guide_pages (section, slug, title, sort_order, content)
  values ('computing', 'data-storage', 'Data storage', 30, $md$
Where your data goes, and what is allowed where: see the pages below.

> **Placeholder:** this page still has to be completed.
$md$)
  returning id into v_storage;

  insert into public.guide_pages (section, parent_id, slug, title, sort_order, content) values
  ('computing', v_storage, 'nas', 'Your folder on the NAS', 0, $md$
Store your data in the folder assigned to you on the **NAS**, which has a backup.

Do not store data on the server itself: not on the Desktop, in My Documents or in Downloads.

> **Placeholder:** how to find and request your folder, to be added.
$md$),
  ('computing', v_storage, 'onedrive-and-teams', 'OneDrive and Teams', 10, $md$
- **OneDrive** syncs data between the server and your own computer, but only data that is allowed to be with you.
- Documents shared within the group are stored in **Teams**.

> **Placeholder:** this page still has to be completed.
$md$),
  ('computing', v_storage, 'patient-data', 'Patient data and privacy', 20, $md$
- Patient data cannot be kept on a personal laptop. A laptop from the institution can get an exception, after an individual request and compliance with IT. The simplest option is to work on the research cluster.
- If you notice that data was not anonymised: stop processing it and contact your supervisor as soon as possible.
- You are legally liable for data leaks and improper use of data. When in doubt, discuss it with your supervisor.

> **Placeholder:** this page still has to be completed.
$md$);

  insert into public.guide_pages (section, slug, title, sort_order, content) values
  ('computing', 'software', 'Software', 40, $md$
> **Placeholder:** this page still has to be written.

Planned: which software is installed on the servers, how to request new software, and licences.
$md$),
  ('computing', 'monte-carlo', 'Monte Carlo', 50, $md$
> **Placeholder:** this page still has to be written.

Planned: the Monte Carlo codes that are available, how to set up and run simulations, where to keep results, and example projects.
$md$),
  ('computing', 'gpu-ai', 'GPU / AI', 60, $md$
> **Placeholder:** this page still has to be written.

Planned: the GPUs that are available and how to use them, environments for machine learning, and good practice when sharing GPUs.
$md$),
  ('computing', 'dosimetry', 'Dosimetry', 70, $md$
> **Placeholder:** this page still has to be written.

Planned: tools, data and workflows for dosimetry research, and who to ask.
$md$),
  ('computing', 'help', 'Help and contacts', 80, $md$
> **Placeholder:** this page still has to be written.

Planned: who to contact for access, technical problems and questions about data.
$md$);
end
$outline$;
