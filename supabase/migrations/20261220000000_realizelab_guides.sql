-- =============================================================================
-- RealizeLab user guides: first outline of placeholder pages, shown under
-- RealizeLab → User guides (same table and rules as the Computing & Data guide,
-- see 20261219000000_guide_pages.sql). Runs only if the lab has no guide pages yet.
-- =============================================================================
do $outline$
declare
  v_slicing  uuid;
  v_settings uuid;
begin
  if exists (select 1 from public.guide_pages where section = 'realizelab') then
    return;
  end if;

  insert into public.guide_pages (section, slug, title, sort_order, content) values
  ('realizelab', 'introduction', 'Introduction', 0, $md$
User guides for the lab's machines, software and materials. Use the contents on the left to find your way around.

Before you use a machine: complete the lab's safety training (see **Trainings**) and make sure you have been given access to the machine (see **My machines** on the Overview). Book the machine under **Bookings**.

> **Placeholder:** these guides are still being written.
$md$);

  insert into public.guide_pages (section, slug, title, sort_order, content)
  values ('realizelab', 'slicing-software', 'Slicing software', 10, $md$
A slicer turns a 3D model (STL, 3MF, STEP…) into instructions for the printer. Each printer brand has its own slicer: see the pages below.

> **Placeholder:** this page still has to be completed.
$md$)
  returning id into v_slicing;

  insert into public.guide_pages (section, parent_id, slug, title, sort_order, content) values
  ('realizelab', v_slicing, 'bambu-studio', 'Bambu Studio (Bambu Lab printers)', 0, $md$
> **Placeholder:** this page still has to be written.

Planned: installing Bambu Studio, the lab's printer and filament profiles, sending a print to a printer, and following it remotely.
$md$),
  ('realizelab', v_slicing, 'prusaslicer', 'PrusaSlicer (Prusa MK4)', 10, $md$
> **Placeholder:** this page still has to be written.

Planned: installing PrusaSlicer, the lab's profiles for the Prusa MK4, and getting the print file to the printer.
$md$),
  ('realizelab', v_slicing, 'creatbot', 'CreatBot D600 Pro3 HS', 20, $md$
> **Placeholder:** this page still has to be written.

Planned: which slicer to use for the CreatBot, its profiles, and tips for large prints.
$md$);

  insert into public.guide_pages (section, slug, title, sort_order, content)
  values ('realizelab', 'printing-settings', 'Printing settings', 20, $md$
Recommended settings for printing in the lab: see the pages below.

> **Placeholder:** this page still has to be completed.
$md$)
  returning id into v_settings;

  insert into public.guide_pages (section, parent_id, slug, title, sort_order, content) values
  ('realizelab', v_settings, 'materials', 'Materials and filaments', 0, $md$
> **Placeholder:** this page still has to be written.

Planned: recommended temperatures, speeds and plates per filament, drying filament, and which filaments are in stock (see the **Filaments** tab).
$md$),
  ('realizelab', v_settings, 'supports-and-adhesion', 'Supports, infill and bed adhesion', 10, $md$
> **Placeholder:** this page still has to be written.

Planned: when to use supports, infill choices, and keeping prints on the plate.
$md$),
  ('realizelab', v_settings, 'troubleshooting', 'Troubleshooting failed prints', 20, $md$
> **Placeholder:** this page still has to be written.

Planned: common problems (warping, stringing, clogs, layer shifts) and how to fix them, and what to do when a machine needs maintenance.
$md$);

  insert into public.guide_pages (section, slug, title, sort_order, content) values
  ('realizelab', 'laser-cutting', 'Laser cutting (LaserCut)', 30, $md$
> **Placeholder:** this page still has to be written.

Planned: preparing a design, the cutting software, cutting and engraving settings per material, which materials are not allowed, and fire safety.
$md$),
  ('realizelab', 'resin-printing', 'Resin printing', 40, $md$
> **Placeholder:** this page still has to be written.

Planned: preparing resin prints, washing and curing, handling uncured resin safely (gloves, ventilation, waste), and the resins in stock (see the **Chemicals** tab).
$md$),
  ('realizelab', 'silicone-moulding', 'Silicone moulding', 50, $md$
> **Placeholder:** this page still has to be written.

Planned: making a mould, mixing ratios and degassing, curing times, and the silicones in stock (see the **Chemicals** tab).
$md$),
  ('realizelab', 'machine-care', 'Machine care and maintenance', 60, $md$
> **Placeholder:** this page still has to be written.

Planned: cleaning after use, changing nozzles and plates, and logging maintenance on the machine's page.
$md$);
end
$outline$;
