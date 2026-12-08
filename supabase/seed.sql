-- =============================================================================
-- Seed: "REALIZE Lab — Safety and Usage Rules" training
--
-- Built from the lab's Google Form quiz. Run it AFTER the migration
-- (Supabase dashboard → SQL Editor → paste → Run). Running it twice does nothing.
--
-- IMPORTANT: the Google Form does not publish its answer key, so the correct
-- answers below are a draft. The module is created UNPUBLISHED. An admin should
-- review every question in Training → Manage, then tick "Published".
-- =============================================================================
do $seed$
declare
  v_module uuid;
  v_part   uuid;
  v_q      uuid;
begin
  if exists (select 1 from public.training_modules where title = 'REALIZE Lab — Safety and Usage Rules') then
    raise notice 'Safety training already exists, skipping seed.';
    return;
  end if;

  insert into public.training_modules (title, description, is_published, pass_score, valid_months, sort_order)
  values (
    'REALIZE Lab — Safety and Usage Rules',
    'Mandatory for everyone who uses the REALIZE Lab facilities (from June 2026). Must be repeated every six months.',
    false, 100, 6, 0)
  returning id into v_module;

  -- Part 1 ------------------------------------------------------------------
  insert into public.training_parts (module_id, title, sort_order, content)
  values (v_module, 'Introduction', 1, $md$
Welcome to the REALIZE Lab safety and usage training.

- This training is **mandatory** for everyone who wants to use the lab facilities from **June 2026** onwards.
- You must **repeat it every six months**, because procedures and rules can change.
- It is meant to raise awareness. It does **not** replace common sense or your own responsibility.
- Completing it is the **formal record** that you were informed of the lab rules. Compliance is monitored and enforced.

Each of the next parts explains a group of rules and ends with a short quiz.
You need to answer every question correctly to complete a part, and you can try again as often as you need.
$md$);

  -- Part 2 ------------------------------------------------------------------
  insert into public.training_parts (module_id, title, sort_order, content)
  values (v_module, 'Using lab equipment', 2, $md$
- Only use equipment for which you have received the **required basic training**. Feeling confident is not enough.
- Some **high-risk equipment must not be operated when you are alone** in the lab.
- Use the lab **during normal working hours** whenever possible.
- A chemical being available in the lab does **not** mean you may use it. Chemicals must be approved first.
- Personal protective equipment (PPE) is needed for many tasks, **not only** when working with hazardous chemicals.
$md$)
  returning id into v_part;

  insert into public.quiz_questions (part_id, prompt, kind, sort_order, options)
  values (v_part, 'Which of the following statements about laboratory equipment use are correct?', 'multiple', 1,
    jsonb_build_array(
      'Anyone may use any equipment if they consider themselves knowledgeable enough.',
      'Only equipment for which the required basic training has been received may be used.',
      'Some high-risk equipment may not be operated when working alone.',
      'Lab use during normal working hours is preferred whenever possible.',
      'Any chemical may be used if it is available in the lab.',
      'PPE is only required when working with hazardous chemicals.'))
  returning id into v_q;
  insert into public.quiz_answer_keys (question_id, correct, explanation)
  values (v_q, '[1, 2, 3]', 'Training is required for every machine, some machines may never be used alone, and normal working hours are preferred. Chemicals need approval and PPE is needed far more often than only for hazardous chemicals.');

  -- Part 3 ------------------------------------------------------------------
  insert into public.training_parts (module_id, title, sort_order, content)
  values (v_module, 'Chemical safety', 3, $md$
- The lab contains chemicals and materials (for example silicone, solvents, UV resin, adhesives and cleaning agents) that can pose **health or safety risks**.
- **Never** directly touch, smell, taste or handle unknown substances, residues or spills without authorization and safety information.
- When you are authorized to work with chemicals, wear the **required PPE**: gloves, safety glasses, masks/respirators and lab coats, as appropriate.
- Clean up spills when it is **safe and within your competence**, and make sure all chemicals and containers are **clearly labeled**.
- **All chemical substances must be approved in advance** before being brought into or used in the lab. This includes commercial and household products, which may still be prohibited at Maastro for safety, environmental or regulatory reasons.
- Safety data sheets of the approved chemicals are in the [Chemicals](/realizelab/chemicals) inventory.
$md$)
  returning id into v_part;

  insert into public.quiz_questions (part_id, prompt, kind, sort_order, options)
  values (v_part, 'Chemical safety awareness — select all statements that apply.', 'multiple', 1,
    jsonb_build_array(
      'I am aware that the lab contains chemicals and materials (e.g. silicone, solvents, UV resin, adhesives, cleaning agents) that may pose health or safety risks.',
      'I will never directly touch, smell, taste or handle unknown substances, residues or spills without authorization and safety information.',
      'When authorized to work with chemicals, I will use the required PPE (gloves, safety glasses, masks/respirators, lab coats) as appropriate.',
      'I will clean up spills when it is safe and within my competence, and make sure all chemicals and containers are clearly labeled.'))
  returning id into v_q;
  insert into public.quiz_answer_keys (question_id, correct) values (v_q, '[0, 1, 2, 3]');

  insert into public.quiz_questions (part_id, prompt, kind, sort_order, options)
  values (v_part, 'All chemical substances must be approved in advance before being brought into or used in the laboratory. This also covers commercial or domestic-use products, which may still be prohibited at Maastro for safety, environmental or regulatory reasons.', 'single', 2,
    jsonb_build_array('True', 'False'))
  returning id into v_q;
  insert into public.quiz_answer_keys (question_id, correct) values (v_q, '[0]');

  -- Part 4 ------------------------------------------------------------------
  insert into public.training_parts (module_id, title, sort_order, content)
  values (v_module, 'Personal protective equipment (PPE)', 4, $md$
- Wear **chemical-resistant gloves** (e.g. nitrile, or latex when appropriate) when handling chemicals, resins, solvents or other hazardous substances.
- **Standard disposable gloves must not be used with hot objects** or heated surfaces: they can melt or fail.
- Use the available **heat-resistant gloves** for hot equipment, heated materials, or parts straight out of manufacturing.
- Choose gloves **for the task** and make sure they **fit**: loose gloves can get caught in moving equipment.
- Generally **do not wear gloves with rotating machinery**, unless specifically required and approved.
- Use **hearing protection** with noisy equipment or prolonged elevated noise.
- Use **respiratory protection** when working with chemicals, resins, solvents, powders, or anything that generates dust, fumes or aerosols.
- **Secure or remove** long hair, loose clothing, jewelry and dangling accessories before operating machinery.
- PPE **reduces** risk, but it does **not eliminate** hazards.
$md$)
  returning id into v_part;

  insert into public.quiz_questions (part_id, prompt, kind, sort_order, options)
  values (v_part, 'Personal Protective Equipment (PPE) awareness — select all statements that apply.', 'multiple', 1,
    jsonb_build_array(
      'Chemical-resistant gloves (e.g. nitrile, or latex when appropriate) should be worn when handling chemicals, resins, solvents or other hazardous substances.',
      'Standard disposable gloves should not be used with hot objects or heated surfaces, as they may melt or fail.',
      'Heat-resistant gloves are available and should be used for hot equipment, heated materials, or parts straight after manufacturing.',
      'Gloves must be chosen for the task and fit correctly; loose gloves can get caught in moving equipment.',
      'Gloves should generally not be worn with rotating machinery unless specifically required and approved.',
      'Hearing protection should be used with noisy equipment or prolonged elevated noise.',
      'Respiratory protection should be used with chemicals, resins, solvents, powders, or activities that generate dust, fumes or aerosols.',
      'Long hair, loose clothing, jewelry and dangling accessories should be secured or removed before operating machinery.',
      'PPE reduces risk but does not eliminate hazards.'))
  returning id into v_q;
  insert into public.quiz_answer_keys (question_id, correct) values (v_q, '[0, 1, 2, 3, 4, 5, 6, 7, 8]');

  -- Part 5 ------------------------------------------------------------------
  insert into public.training_parts (module_id, title, sort_order, content)
  values (v_module, 'Machine rules: circular saw and laser cutter', 5, $md$
### Circular saw

- May only be operated after **specific training and authorization from Murillo or Gabriel**. Experience with similar equipment is not enough.
- Must **never** be operated when you are **alone** in the lab.
- Wear the appropriate PPE: **safety glasses, hearing protection** and any other required PPE.
- Before use, check that **guards, emergency stops and safety mechanisms** work correctly.

### Laser cutter

- **Never leave it unattended** while it is operating: there is a risk of fire, smoke and ignition.
- **Watch the machine continuously** for the entire cutting or engraving job.
- If you need to leave the room, even for a few seconds, **pause or stop** the job first. Phone calls, restroom breaks and fetching materials are not exceptions.
$md$)
  returning id into v_part;

  insert into public.quiz_questions (part_id, prompt, kind, sort_order, options)
  values (v_part, 'Circular saw — select all that apply.', 'multiple', 1,
    jsonb_build_array(
      'Any lab user may operate it if they have previous experience with similar equipment.',
      'It may be operated when working alone, provided the user is careful.',
      'It may only be operated after specific training and authorization from Murillo or Gabriel.',
      'It must NOT be operated when the user is alone in the lab.',
      'Appropriate PPE (safety glasses, hearing protection, other required PPE) must be worn.',
      'Before use, verify that guards, emergency stops and safety mechanisms work correctly.'))
  returning id into v_q;
  insert into public.quiz_answer_keys (question_id, correct) values (v_q, '[2, 3, 4, 5]');

  insert into public.quiz_questions (part_id, prompt, kind, sort_order, options)
  values (v_part, 'Laser cutter safety — select all that apply.', 'multiple', 2,
    jsonb_build_array(
      'The laser cutter may be left unattended briefly if the job is running normally and no problems have been seen.',
      'It must never be left unattended while operating, due to the risk of fire, smoke or ignition.',
      'If leaving the room, even for a few seconds, the cutting process must be paused or stopped first.',
      'Leaving briefly to answer a phone call, use the restroom or fetch materials while it runs is acceptable.',
      'The operator must continuously monitor the machine for the entire cutting or engraving process.'))
  returning id into v_q;
  insert into public.quiz_answer_keys (question_id, correct) values (v_q, '[1, 2, 4]');

  -- Part 6 ------------------------------------------------------------------
  insert into public.training_parts (module_id, title, sort_order, content)
  values (v_module, 'Housekeeping and general safety', 6, $md$
- Dispose of waste, packaging, scrap and trash properly **before you leave** the lab.
- **Clean 3D printers before and after use** (filament, failed prints, support material, debris).
- Keep the **floor clean**: vacuum or clean dust, debris and residues as appropriate.
- Return all tools, equipment, measuring devices and accessories to **storage after use**.
- **Report** missing or damaged tools.
- **No eating or drinking** in the lab.
- Leave the workspace in **at least the condition you found it**.
- Avoid using the lab **outside normal working hours** where possible.
- If out-of-hours access is necessary, **tell another person** that you are there, what you plan to do and when you expect to leave.
- **Power tools, saws, hammers, cutting equipment** and other elevated-risk activities are **not permitted outside normal working hours**.
- Report any unsafe condition, spill, damaged equipment or safety concern **as soon as possible**.
$md$)
  returning id into v_part;

  insert into public.quiz_questions (part_id, prompt, kind, sort_order, options)
  values (v_part, 'Laboratory housekeeping and general safety — select all statements that apply.', 'multiple', 1,
    jsonb_build_array(
      'Waste, packaging, scrap and trash must be disposed of properly before leaving the lab.',
      '3D printers must be cleaned before and after use (filament, failed prints, support material, debris).',
      'The lab floor should be kept clean (vacuum or clean dust, debris and residues as appropriate).',
      'All tools, equipment, measuring devices and accessories must be returned to storage after use.',
      'Missing or damaged tools should be reported.',
      'Eating and drinking are not permitted in the lab.',
      'Users must leave the workspace in at least the condition they found it.',
      'Lab use outside normal working hours should be avoided where possible.',
      'If out-of-hours access is necessary, another person must be told of your presence, planned activities and expected departure time.',
      'Power tools, saws, hammers, cutting equipment or other elevated-risk activities are not permitted outside normal working hours.',
      'Any unsafe condition, spill, damaged equipment or safety concern should be reported as soon as possible.'))
  returning id into v_q;
  insert into public.quiz_answer_keys (question_id, correct) values (v_q, '[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]');
end
$seed$;
