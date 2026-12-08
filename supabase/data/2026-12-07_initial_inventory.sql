-- =============================================================================
-- RealizeLab initial inventory: printers, chemicals and filament orders.
--
-- Run AFTER every file in supabase/migrations (SQL Editor → paste → Run).
-- Safe to run twice: rows whose name already exists are skipped.
--
-- Fill in later in the website: serial numbers, locations, acquisition dates and
-- prices of the printers, and the safety data sheets of the chemicals.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Printers. Every printer requires the lab safety training (if it exists).
-- Specs: CreatBot from creatbot.com; Bambu Lab from Bambu's launch information
-- (only figures that several sources agree on).
-- -----------------------------------------------------------------------------
insert into public.machines (name, category, manufacturer, model, status, manual_url, required_module_id, custom_fields)
select v.name, 'FDM 3D printer', v.manufacturer, v.model, 'operational', v.manual_url,
       (select id from public.training_modules where title = 'REALIZE Lab — Safety and Usage Rules' limit 1),
       v.custom_fields::jsonb
from (values
  ('Bambu Lab H2D', 'Bambu Lab', 'H2D', 'https://bambulab.com/en-eu/h2d', $j$[
    {"key": "Nozzles", "value": "2 (dual nozzle)"},
    {"key": "Build volume (single nozzle)", "value": "325 × 320 × 325 mm"},
    {"key": "Build volume (dual nozzle)", "value": "300 × 320 × 325 mm"},
    {"key": "Max nozzle temperature", "value": "350 °C"},
    {"key": "Max bed temperature", "value": "120 °C"},
    {"key": "Chamber", "value": "Actively heated, up to 65 °C"},
    {"key": "Filament diameter", "value": "1.75 mm"}
  ]$j$),
  ('Bambu Lab H2C', 'Bambu Lab', 'H2C', 'https://us.store.bambulab.com/products/h2c', $j$[
    {"key": "Hotend system", "value": "Vortek hotend changer (up to 7 materials)"},
    {"key": "Build volume (dual nozzle)", "value": "300 × 320 × 325 mm"},
    {"key": "Max nozzle temperature", "value": "350 °C"},
    {"key": "Chamber", "value": "Actively heated, up to 65 °C"},
    {"key": "Filament diameter", "value": "1.75 mm"}
  ]$j$),
  ('Bambu Lab H3C', 'Bambu Lab', 'H3C', 'https://bambulab.com/en-us/h3c', $j$[
    {"key": "Tools", "value": "9-tool tool changer (Swaptek)"},
    {"key": "Filament diameter", "value": "8 tools 1.75 mm, 1 tool 2.85 mm"},
    {"key": "Chamber", "value": "Active dual-zone heating, up to 65 °C"},
    {"key": "Height with top-mounted AMS", "value": "1306 mm"}
  ]$j$),
  ('Bambu Lab X2D', 'Bambu Lab', 'X2D', 'https://wiki.bambulab.com/en/x2d/manual/x2d-faq', $j$[
    {"key": "Nozzles", "value": "2 (main direct drive + auxiliary)"},
    {"key": "Build volume (single nozzle)", "value": "256 × 256 × 260 mm"},
    {"key": "Max nozzle temperature", "value": "300 °C"},
    {"key": "Chamber", "value": "Actively heated, up to 65 °C"},
    {"key": "Air filtration", "value": "G3 pre-filter + HEPA H12 + activated carbon"},
    {"key": "Filament diameter", "value": "1.75 mm"}
  ]$j$),
  ('CreatBot D600 Pro3 HS', 'CreatBot', 'D600 Pro3 HS', 'https://www.creatbot.com/d600-pro3-hs', $j$[
    {"key": "Nozzles", "value": "2 (auto-rising, with nozzle shutter)"},
    {"key": "Build volume (single extrusion)", "value": "620 × 620 × 620 mm"},
    {"key": "Build volume (dual extrusion)", "value": "565 × 620 × 620 mm"},
    {"key": "Max nozzle temperature", "value": "420 °C"},
    {"key": "Max bed temperature", "value": "120 °C"},
    {"key": "Chamber", "value": "Actively heated, up to 80 °C"},
    {"key": "Nozzle diameter", "value": "0.4 mm (0.3, 0.6, 0.8, 1.0 mm optional)"},
    {"key": "Filament diameter", "value": "1.75 mm"},
    {"key": "Filament dryer", "value": "0–70 °C (timed)"},
    {"key": "Power", "value": "240 V, printer 2500 W + chamber 3000 W"},
    {"key": "Size / weight", "value": "1150 × 950 × 1250 mm, 270 kg"}
  ]$j$)
) as v(name, manufacturer, model, manual_url, custom_fields)
where not exists (select 1 from public.machines m where m.name = v.name);

update public.machines
set notes = 'User manual: [PDF on creatbot.com](https://www.creatbot.com/downloads/D600%20pro3%20HS%20User%20Manual.pdf)'
where name = 'CreatBot D600 Pro3 HS' and notes is null;

-- -----------------------------------------------------------------------------
-- Other equipment (bought on Amazon.nl). Specs from the product listings.
-- -----------------------------------------------------------------------------
insert into public.machines (name, category, manufacturer, model, status, vendor, manual_url, required_module_id, notes, custom_fields)
select v.name, v.category, v.manufacturer, v.model, 'operational', 'Amazon.nl', v.url,
       case when v.needs_training
            then (select id from public.training_modules where title = 'REALIZE Lab — Safety and Usage Rules' limit 1)
       end,
       v.notes, v.custom_fields::jsonb
from (values
  ('ONiLAB OS20-S overhead stirrer', 'Mixer / stirrer', 'ONiLAB', 'OS20-S', 'https://www.amazon.nl/dp/B0B5R4JZR2', true,
   $n$Digital overhead stirrer with stand and stirring rod. Clamp the vessel and start at low speed; keep hair, sleeves and gloves away from the rotating shaft.$n$,
   $j$[
    {"key": "Max stirring volume", "value": "20 L (water)"},
    {"key": "Max viscosity", "value": "10,000 mPa·s"},
    {"key": "Speed", "value": "50–2200 rpm"},
    {"key": "Max torque", "value": "40 N·cm"},
    {"key": "Power", "value": "60 W input, 50 W output"},
    {"key": "Construction", "value": "Aluminium alloy, stand included"}
  ]$j$),
  ('Ralcam endoscope inspection camera', 'Inspection / measurement', 'Ralcam', 'F606B', 'https://www.amazon.nl/dp/B0C146GMB3', false,
   $n$Handheld inspection camera, e.g. for looking inside nozzles, hotends and enclosed parts of the printers.$n$,
   $j$[
    {"key": "Probe", "value": "6.2 mm, 360° steerable tip (joystick), 1 m cable"},
    {"key": "Screen", "value": "4.3-inch IPS"},
    {"key": "Resolution", "value": "1280 × 720 (HD 720p)"},
    {"key": "Lighting", "value": "6 adjustable LEDs"},
    {"key": "Water resistance", "value": "IP67 (probe)"}
  ]$j$)
) as v(name, category, manufacturer, model, url, needs_training, notes, custom_fields)
where not exists (select 1 from public.machines m where m.name = v.name);

-- -----------------------------------------------------------------------------
-- Chemicals, print bed adhesives and soldering flux (status "Ordered").
-- Upload each safety data sheet once received.
-- -----------------------------------------------------------------------------
insert into public.chemicals
  (name, cas_number, formula, category, supplier, catalog_number, product_url, quantity, unit, status, cost, hazards, notes, custom_fields)
select v.name, v.cas, v.formula, v.category, v.supplier, v.catalog, v.url, v.quantity, v.unit, 'ordered', v.cost, v.hazards, v.notes, v.custom_fields::jsonb
from (values
  ('Sodium alginate', '9005-38-3', '(C6H7NaO6)n', 'Gelling agent', 'Sigma-Aldrich', 'W201502',
   'https://www.sigmaaldrich.com/NL/en/product/aldrich/w201502', 1::numeric, 'kg', 138.00::numeric, '{}'::text[],
   $n$Not classified as hazardous under GHS (no signal word). Combustible solid (storage class 11); avoid creating dust.
Recommended PPE for the powder (Sigma-Aldrich): dust mask, safety glasses, gloves.$n$,
   $j$[{"key": "Ordered on", "value": "7 Dec 2026"}, {"key": "Delivery", "value": "Ships immediately"}]$j$),
  ('Glucono-delta-lactone (GDL)', '90-80-2', 'C6H10O6', 'Acidifier', 'Sigma-Aldrich', 'G4750',
   'https://www.sigmaaldrich.com/NL/en/product/sigma/g4750', 500::numeric, 'g', 156.00::numeric, '{}'::text[],
   $n$Not classified as hazardous under GHS. Combustible solid (storage class 11); fine dust can form an explosive mixture with air.
Recommended PPE for the powder (Sigma-Aldrich): dust mask, safety glasses, gloves.$n$,
   $j$[{"key": "Ordered on", "value": "7 Dec 2026"}, {"key": "Delivery", "value": "Ships immediately"}]$j$),
  ('Sodium laureth sulfate 70% (SLES 70)', '68891-38-3', null, 'Surfactant', 'Handymade', null,
   'https://www.handymade.store/sodium-laureth-sulfate-70-500-g/', 500::numeric, 'g', 6.99::numeric, '{corrosive}'::text[],
   $n$**Danger** — usual classification of SLES 70%: H315 causes skin irritation, H318 causes serious eye damage, H412 harmful to aquatic life with long-lasting effects.
Always wear **safety glasses and gloves**. Do not pour down the drain undiluted.
Check this against the supplier's safety data sheet when the product arrives, and upload the SDS here.$n$,
   $j$[{"key": "Ordered on", "value": "7 Dec 2026"}, {"key": "Delivery", "value": "Expected next week"}]$j$),
  ('Sodium alginate (for biochemistry)', '9005-38-3', '(C6H7NaO6)n', 'Gelling agent', 'Laboratoriumdiscounter', '9180.1 (250 g) / 9180.2 (1 kg)',
   'https://www.laboratoriumdiscounter.nl/en/sodium-alginate.html', null, null, null, '{}'::text[],
   $n$From brown algae, for biochemistry. Pack sizes on the supplier page: 250 g €57.00 and 1 kg €160.20 (excl. VAT); delivery 3–4 days. **Fill in the pack size and price that were ordered.**
No GHS hazard classification shown (water hazard class WGK 1). Avoid creating dust; wear safety glasses and gloves when handling the powder. The supplier sends the SDS on request.$n$,
   '[]'),
  ('Magnesium oxide 98+% Ph. Eur., light', '1309-48-4', 'MgO', 'Inorganic powder', 'Laboratoriumdiscounter', 'MGO53',
   'https://www.laboratoriumdiscounter.nl/en/magnesium-oxide-98-ph-eur-light.html', null, null, null, '{}'::text[],
   $n$Pack sizes on the supplier page: 500 g €24.09 (MGO53.1), 1 kg €35.31 (MGO53.2), 10 kg €198.55 (MGO53.3), excl. VAT. **Fill in the pack size and price that were ordered.**
Safety data sheet (v1.0, 10/03/2023): **not classified** under CLP — no pictogram or signal word. Avoid dust (exposure limit 10 mg/m³ inhalable, 4 mg/m³ respirable); recommended PPE: P1 dust mask, nitrile gloves, safety glasses. Store at 15–25 °C in the original packaging, away from strong acids, bases, oxidising and reducing agents.$n$,
   '[]'),
  ('Calcium carbonate ≥98.5%, powdered', '471-34-1', 'CaCO3', 'Inorganic powder', 'Laboratoriumdiscounter', '6230',
   'https://www.laboratoriumdiscounter.nl/en/calcium-carbonate-985-powdered.html', null, null, null, '{}'::text[],
   $n$Pack sizes on the supplier page: 1 kg €25.47 (6230.1), 2.5 kg €38.40 (6230.3), 5 kg €66.94 (6230.2), excl. VAT; delivery 3–4 days. **Fill in the pack size and price that were ordered.**
No GHS hazard label on the supplier page (water hazard class WGK 1); calcium carbonate is normally not classified. Avoid creating dust; wear safety glasses and gloves when handling the powder. Reacts with acids (releases CO₂). The supplier sends the SDS on request.$n$,
   '[]'),
  ('Titanium(IV) oxide ≥98%, extra pure', '13463-67-7', 'TiO2', 'Inorganic powder', 'Laboratoriumdiscounter', 'TDO065',
   'https://www.laboratoriumdiscounter.nl/en/titaniumiv-oxide-98-extra-pure-120685895.html', null, null, null, '{}'::text[],
   $n$Pack sizes on the supplier page: 100 g €5.31 (TDO065.1), 500 g €15.49 (.2), 1 kg €21.12 (.3), 5 kg €70.21 (.4), 25 kg €275.25 (.5), excl. VAT. **Fill in the pack size and price that were ordered.**
Safety data sheet (v1.0, 23/02/2023): **not classified** under CLP — no pictogram or signal word — but labelled **EUH212: hazardous respirable dust may be formed when used. Do not breathe dust.** Weigh and handle the powder with ventilation and a dust mask; wear safety glasses and gloves. Clean up spills wet, not by dry sweeping. Store at 15–25 °C, away from strong acids, bases, oxidising and reducing agents. Not for food use.$n$,
   '[]'),
  ('Hydroxylapatite 99.9+%', '1306-06-5', 'Ca5(OH)(PO4)3', 'Inorganic powder', 'Laboratoriumdiscounter', '37126',
   'https://www.laboratoriumdiscounter.nl/en/hydroxylapatite.html', null, null, null, '{}'::text[],
   $n$Pack sizes on the supplier page: 25 g €42.48, 100 g €58.55, 1 kg €87.91, 2.5 kg €174.31, 25 kg €1,500.80 (excl. VAT); delivery 1–2 weeks. **Fill in the pack size and price that were ordered.**
No hazard information on the supplier page. Most safety data sheets for this substance (e.g. Sigma-Aldrich) say it is not hazardous, but one supplier classifies it as an irritant (skin, eyes, airways: H315/H319/H335). Until the supplier's SDS is here: avoid dust, wear a dust mask, safety glasses and gloves. The supplier sends the SDS on request.$n$,
   '[]'),

  -- Resins for resin (SLA/DLP/LCD) printing
  ('Anycubic standard UV resin', null, null, 'UV resin', 'Anycubic', null,
   null, null, null, null, '{irritant,environment}'::text[],
   $n$Photopolymer resin for resin printers (colour and bottle size not recorded yet). Usual classification of Anycubic Standard Resin: **Warning** — H315 skin irritation, H317 may cause an allergic skin reaction, H319 serious eye irritation, H411 toxic to aquatic life with long-lasting effects.
Always wear **nitrile gloves and safety glasses**, work with ventilation, keep uncured resin off skin (sensitisation builds up with repeated contact). Never pour resin or contaminated IPA/water down the drain: cure it in the sun or under UV first and dispose of it as chemical waste.
Anycubic SDS (check it matches the bottle, then upload it): [Standard Resin V2, EN](https://cdn.shopify.com/s/files/1/0245/5519/2380/files/EN_SDS_Standard_Resin_V2___SDS_SGS_GHS_ANNEXII_CLP_2023818_SGS-SHENZHEN-24_Shenzhen_Anycubic_Technology_Co._Ltd.pdf)$n$,
   '[]'),
  ('Elegoo water-washable resin', null, null, 'UV resin', 'Elegoo', null,
   'https://www.elegoo.com/en-gb/products/elegoo-water-washable-resin', null, null, null, '{irritant}'::text[],
   $n$Photopolymer resin that can be washed with water instead of IPA (colour and bottle size not recorded yet). Usual classification: **Warning** — H315 skin irritation, H317 may cause an allergic skin reaction, H319 serious eye irritation. No official Elegoo SDS was found online; ask the seller for it and check the hazards against it.
"Water-washable" does not mean safe: wear **nitrile gloves and safety glasses**, work with ventilation. The wash water contains resin — never pour it down the drain; cure it under UV, filter, and dispose of the residue as chemical waste.$n$,
   '[]'),

  ('Formfutura Dental LCD Series Model resin', null, null, 'UV resin', 'Formfutura', null,
   null, null, null, null, '{irritant}'::text[],
   $n$Photopolymer resin for dental models (DLP/LCD printers). Formfutura's SDS is linked; its hazard section was not checked — related Formfutura LCD resins are **Warning**: skin and eye irritation and allergic skin reaction (H315/H317/H319). Check section 2 of the SDS and correct the hazards if needed.
Wear **nitrile gloves and safety glasses**, work with ventilation; never pour resin or wash liquid down the drain — cure it under UV first and dispose of it as chemical waste.$n$,
   '[]'),
  ('Liqcreate Premium Model resin', null, null, 'UV resin', 'Liqcreate', null,
   'https://www.3djake.com/liqcreate/premium-model?sai=6347', null, null, null, '{irritant}'::text[],
   $n$Photopolymer resin for models (DLP/LCD printers). Not tested for biocompatibility. The retailer lists **H317: may cause an allergic skin reaction**; no Liqcreate SDS was found online — download it from liqcreate.com or ask the supplier, and check the hazards against it.
Wear **nitrile gloves and safety glasses**, work with ventilation; never pour resin or wash liquid down the drain — cure it under UV first and dispose of it as chemical waste.$n$,
   '[]'),
  ('Liqcreate Dental Model Pro Grey resin', null, null, 'UV resin', 'Liqcreate', null,
   null, null, null, null, '{irritant}'::text[],
   $n$Grey photopolymer resin for dental models (DLP/LCD printers). Not tested for biocompatibility — not for use inside the body. **No SDS was found online**: the hazards shown are those usual for model resins (skin and eye irritation, allergic skin reaction). Get the SDS from liqcreate.com or the supplier and correct the hazards if needed.
Wear **nitrile gloves and safety glasses**, work with ventilation; never pour resin or wash liquid down the drain — cure it under UV first and dispose of it as chemical waste.$n$,
   '[]'),
  ('Phrozen Aqua 8K Grey resin', null, null, 'UV resin', 'Phrozen', null,
   null, null, null, null, '{corrosive,irritant,health_hazard}'::text[],
   $n$Grey photopolymer resin for 8K LCD printers. Phrozen's SDS (Aqua-Gray 8K): **Danger** — H302 harmful if swallowed, H317 may cause an allergic skin reaction, **H318 causes serious eye damage**, H373 may cause damage to organs through prolonged or repeated exposure; harmful to aquatic life (chronic category 3).
Always wear **nitrile gloves and safety glasses or goggles**, work with ventilation; never pour resin or wash liquid down the drain — cure it under UV first and dispose of it as chemical waste.$n$,
   '[]'),

  -- Print bed adhesives
  ('3DLac spray', null, null, 'Print bed adhesive', '3DJake', null,
   'https://www.3djake.nl/3dlac/spray-2?sai=692', null, null, null, '{flammable,irritant}'::text[],
   $n$**Warning** — aerosol. Usual classification of 3DLac spray: H222 extremely flammable aerosol, H229 pressurised container (may burst if heated), H319 causes serious eye irritation, H336 may cause drowsiness or dizziness.
Spray only on a **cold, removed** build plate, away from the printers and any heat source, in a ventilated place. Check this against the supplier's safety data sheet and upload it here.$n$,
   '[]'),
  ('Magigoo PC glue stick', null, null, 'Print bed adhesive', '3DJake', null,
   'https://www.3djake.nl/magigoo/3d-lijmstift-voor-pc?sai=4392', null, null, null, '{}'::text[],
   $n$Bed adhesive for polycarbonate (PC) filament. The Magigoo safety data sheets found online list no hazardous components (not verified for the PC version). Confirm with the Magigoo (Thought3D) SDS and upload it here.$n$,
   '[]'),
  ('Magigoo Pro PA glue stick (nylon)', null, null, 'Print bed adhesive', 'Amazon.nl', 'MPA2019',
   'https://www.amazon.nl/dp/B07N1DB8NR', 50, 'mL', null, '{}'::text[],
   $n$Bed adhesive for polyamide (nylon) filament, made by Thought3D. The Magigoo safety data sheets found online list no hazardous components (not verified for the PA version). Confirm with the Magigoo (Thought3D) SDS and upload it here.$n$,
   '[]'),

  -- Glues
  ('WoldoClean super glue, extra strong (cyanoacrylate)', null, null, 'Adhesive', 'Amazon.nl', null,
   'https://www.amazon.nl/dp/B09XY2HCRZ', 25, 'g', null, '{irritant}'::text[],
   $n$Cyanoacrylate instant glue. The listing's safety information: causes skin and serious eye irritation. Typical for cyanoacrylates: may irritate the airways (H335) and **bonds skin and eyes in seconds** (EUH202).
Wear safety glasses and nitrile gloves, use with ventilation, keep away from children. Upload the SDS when available.$n$,
   '[]'),
  ('Cyanboard super glue, medium viscosity (cyanoacrylate)', null, null, 'Adhesive', 'Amazon.nl', null,
   'https://www.amazon.nl/dp/B09YVRWT1Z', 3, 'pcs', null, '{irritant}'::text[],
   $n$Pack of 3 × 50 g, medium viscosity, for model making and repairs. The listing's safety information: causes skin and serious eye irritation. Typical for cyanoacrylates: may irritate the airways (H335) and **bonds skin and eyes in seconds** (EUH202).
Wear safety glasses and nitrile gloves, use with ventilation. Upload the SDS when available.$n$,
   '[]'),

  ('Reschimica R PRO FAST mould-making silicone (1:1)', null, null, 'Silicone', 'Amazon.nl', null,
   'https://www.amazon.nl/dp/B07H9HG2F3', 500, 'g', null, '{}'::text[],
   $n$Two-component platinum-cure silicone rubber, mixed 1:1 by weight, for moulds (resin, wax, plaster casting). Working time about 5 minutes, cured in about 30–35 minutes; about 35 Shore A. Sold as non-toxic; no hazard classification was found.
Use **nitrile** gloves: latex, sulfur-containing clays and tin-cure silicones stop platinum silicone from curing. Upload the SDS when available.$n$,
   '[]'),
  ('Reschimica R PRO 10 soft mould silicone (1:1)', null, null, 'Silicone', 'Amazon.nl', null,
   'https://www.amazon.nl/dp/B07H5PLZ5H', 1, 'kg', null, '{}'::text[],
   $n$Two-component platinum-cure silicone rubber, mixed 1:1 by weight, for soft, flexible moulds (about 12 Shore A). Working time about 40–45 minutes, sets in about 3 hours at room temperature. Sold as non-toxic and odourless; no hazard classification was found.
Use **nitrile** gloves: latex, sulfur-containing clays and tin-cure silicones stop platinum silicone from curing. Upload the SDS when available.$n$,
   '[]'),
  ('Reschimica R PRO 10 soft mould silicone (1:1), Reschimica shop', null, null, 'Silicone', 'Reschimica', null,
   'https://www.reschimica.com/gb/silicone-rubbers/121-227-r-pro-10-liquid-silicone-rubber-for-soft-molds.html#/107-packaging-1_kg_500_gr_a_500_gr_b', 1, 'kg', null, '{}'::text[],
   $n$Same product as the Amazon.nl order, bought directly from Reschimica: 1 kg kit (500 g part A + 500 g part B). Two-component platinum-cure silicone rubber, mixed 1:1 by weight, for soft, flexible moulds (about 10–12 Shore A). Working time about 40–45 minutes, sets in about 3 hours at room temperature. Sold as non-toxic and odourless; no hazard classification was found.
Use **nitrile** gloves: latex, sulfur-containing clays and tin-cure silicones stop platinum silicone from curing. Add the price, and upload the SDS when available.$n$,
   '[]'),
  ('Reschimica R PRO GLASS translucent mould silicone (1:1)', null, null, 'Silicone', 'Reschimica', null,
   'https://www.reschimica.com/gb/silicone-rubbers/1694-1134-r-pro-glass-crystal-clear-liquid-silicone-rubber-for-soft-flexible-molds.html#/107-packaging-1_kg_500_gr_a_500_gr_b', 1, 'kg', null, '{}'::text[],
   $n$1 kg kit (500 g part A + 500 g part B). Translucent two-component silicone rubber, mixed 1:1 by weight, for soft, flexible moulds you can see through (resin, wax, plaster, concrete); about 12 Shore A. Working time about 40–45 minutes, cured in about 3 hours at 23 °C. Can be tinted with silicone pigments. Sold as non-toxic and odourless; no hazard classification was found.
Like the other 1:1 R PRO silicones, use **nitrile** gloves: latex, sulfur-containing clays and tin-cure silicones can stop it from curing. Add the price, and upload the SDS when available.$n$,
   '[]'),
  ('INBUS 79560 threadlocker, medium strength', null, null, 'Threadlocker', 'Amazon.nl', '79560',
   'https://www.amazon.nl/dp/B0BX441D3Y', 40, 'g', null, '{irritant}'::text[],
   $n$Blue, medium-strength anaerobic threadlocker for M6–M36 metal threads (removable with hand tools); made by INBUS Werkzeug GmbH. **No safety data sheet was found for this product**: medium-strength methacrylate threadlockers are usually classified "Warning" — may cause an allergic skin reaction (H317). Wear nitrile gloves, ask the seller for the SDS and correct the hazards if needed.$n$,
   '[]'),

  -- Lubricants
  ('Singer sewing machine oil', null, null, 'Lubricant', 'Amazon.nl', null,
   'https://www.amazon.nl/dp/B0788XJRJF', 125, 'mL', null, '{health_hazard}'::text[],
   $n$Light mineral oil (Singer brand, made by Couling). The listing's safety information: **Danger — may be fatal if swallowed and enters airways** (H304, aspiration hazard). If swallowed, do NOT induce vomiting; get medical help.
Use sparingly on rods and bearings; wipe off excess so it does not collect dust. Upload the SDS when available.$n$,
   '[]'),

  -- Soldering
  ('TOWOT liquid solder flux (no-clean)', null, null, 'Soldering flux', 'Amazon.nl', 'YD-LF-30',
   'https://www.amazon.nl/dp/B0FL219MPW', 30, 'mL', null, '{flammable,irritant}'::text[],
   $n$Lead-free, no-clean rosin flux for electronics. **No safety data sheet was found for this product**: the hazards shown are those of similar rosin/isopropanol liquid fluxes — highly flammable liquid (H225), eye irritation (H319), rosin fumes can cause skin or breathing allergies (H317/H334).
Keep away from the soldering iron when open; solder with fume extraction. Ask the seller for the SDS and correct the hazards if needed.$n$,
   '[]'),
  ('WIVIE solder paste flux (no-clean)', null, null, 'Soldering flux', 'Amazon.nl', null,
   'https://www.amazon.nl/dp/B0CNXLXFHY', 4, 'tubes', null, '{}'::text[],
   $n$Lead-free, no-clean flux paste for SMD/PCB/BGA repair; pack of 4 tubes of 10 cc. **No safety data sheet was found for this product**: rosin-based fluxes can cause skin allergies, and their fumes irritate the airways. Solder with fume extraction, ask the seller for the SDS and add any hazards here.$n$,
   '[]')
) as v(name, cas, formula, category, supplier, catalog, url, quantity, unit, cost, hazards, notes, custom_fields)
where not exists (select 1 from public.chemicals c where c.name = v.name);

-- -----------------------------------------------------------------------------
-- Forbidden in the lab: shown in the red "Forbidden" section of the chemicals page.
-- The reason is kept in the "Why forbidden" extra field.
-- -----------------------------------------------------------------------------
insert into public.chemicals (name, cas_number, formula, category, status, hazards, notes, custom_fields)
select v.name, v.cas, v.formula, v.category, 'forbidden', v.hazards, v.notes,
       jsonb_build_array(jsonb_build_object('key', 'Why forbidden', 'value', v.reason))
from (values
  ('D-limonene', '5989-27-5', 'C10H16', 'Solvent', '{flammable,irritant,health_hazard,environment}'::text[],
   'Not allowed in the lab.',
   $n$Citrus terpene solvent (e.g. for dissolving HIPS supports). Usual classification: **Warning** — H226 flammable liquid and vapour, H304 may be fatal if swallowed and enters airways, H315 skin irritation, H317 may cause an allergic skin reaction, H410 very toxic to aquatic life with long-lasting effects.$n$),
  ('3DJake High-Detail resin, light grey RAL 7035', null, null, 'UV resin', '{health_hazard,irritant}'::text[],
   'Contains a CMR substance (carcinogenic, mutagenic or toxic for reproduction).',
   $n$Photopolymer resin. Marked **CMR** by the lab. Use an approved resin instead.$n$),
  ('3DJake Tough resin, black', null, null, 'UV resin', '{health_hazard,irritant}'::text[],
   'Contains a CMR substance (carcinogenic, mutagenic or toxic for reproduction).',
   $n$Photopolymer resin. Marked **CMR** by the lab. Use an approved resin instead.$n$),
  ('Phrozen Aqua 4K Grey resin', null, null, 'UV resin', '{corrosive,irritant,health_hazard}'::text[],
   'Contains a CMR substance: suspected of damaging the unborn child (H361d).',
   $n$Photopolymer resin. Phrozen's SDS (Aqua-Gray 4K) lists, among others: H317 may cause an allergic skin reaction, H318 causes serious eye damage, H361d suspected of damaging the unborn child, H373 may cause damage to organs through prolonged or repeated exposure. Use an approved resin instead (e.g. the Aqua **8K** Grey, which is allowed).$n$)
) as v(name, cas, formula, category, hazards, reason, notes)
where not exists (select 1 from public.chemicals c where c.name = v.name);

-- Supplier safety data sheets that are available online (upload a PDF copy as well if you like).
update public.chemicals c
set sds_url = v.sds_url
from (values
  ('Magnesium oxide 98+% Ph. Eur., light', 'https://sds.laboratoriumdiscounter.nl/MSDS_Magnesium_Oxide_GB.pdf'),
  ('Titanium(IV) oxide ≥98%, extra pure', 'https://sds.laboratoriumdiscounter.nl/MSDS_Titanium(IV)_oxide_GB.pdf'),
  ('Formfutura Dental LCD Series Model resin', 'https://cdn.shopify.com/s/files/1/0367/1723/2266/files/SDS_Formfutura_Dental_LCD_Series_-_Model_Resin_EN_v26-11-2019.pdf'),
  ('Phrozen Aqua 8K Grey resin', 'https://cdn.shopify.com/s/files/1/0436/6965/1618/files/SDS_AquaGray_8K.pdf'),
  ('Phrozen Aqua 4K Grey resin', 'https://cdn.shopify.com/s/files/1/0436/6965/1618/files/SDS_AquaGray_4K.pdf')
) as v(name, sds_url)
where c.name = v.name and c.sds_url is null;

-- -----------------------------------------------------------------------------
-- Filament orders (November 2026). "Supplier stock" is what the shop showed
-- on the order date.
-- -----------------------------------------------------------------------------
insert into public.filaments
  (name, brand, material, color, diameter_mm, spool_weight_g, quantity, unit_price, supplier, product_url, status, ordered_on, custom_fields)
select v.name, v.brand, v.material, v.color, 1.75, v.weight, v.quantity, v.price, v.supplier, v.url, 'ordered', v.ordered_on::date,
       jsonb_build_array(jsonb_build_object('key', 'Supplier stock when ordered', 'value', v.stock))
from (values
  ('colorFabb LW-BVOH', 'colorFabb', 'BVOH', null, 900, 14, 57.16, 'colorFabb', 'In stock', '2026-11-24', 'https://colorfabb.com/lw-bvoh'),
  ('Fiberlogy PCTG Red', 'Fiberlogy', 'PCTG', 'Red', 750, 15, 18.54, '3DJake', '13 left', '2026-11-24', 'https://www.3djake.nl/fiberlogy/pctg-red'),
  ('Fiberlogy PCTG White', 'Fiberlogy', 'PCTG', 'White', 1000, 15, 22.74, '3DJake', '28 left', '2026-11-24', 'https://www.3djake.nl/fiberlogy/pctg-white'),
  ('Fiberlogy PCTG Navy Blue Transparent', 'Fiberlogy', 'PCTG', 'Navy Blue Transparent', 1000, 15, 22.74, '3DJake', '10 left', '2026-11-24', 'https://www.3djake.nl/fiberlogy/pctg-navy-blue-transparent?sai=44319'),
  ('Polymaker Fiberon PET-GF15 Dark Grey', 'Polymaker', 'PET-GF15', 'Dark Grey', 1000, 15, 22.86, '3DJake', '132 left', '2026-11-24', 'https://www.3djake.nl/polymaker/fiberon-pet-gf15-dark-grey'),
  ('Polymaker Fiberon PET-GF15 Red', 'Polymaker', 'PET-GF15', 'Red', 1000, 10, 22.86, '3DJake', '0, from 1 Dec', '2026-11-24', 'https://www.3djake.nl/polymaker/fiberon-pet-gf15-red'),
  ('Polymaker PolyLite PLA White (3 kg)', 'Polymaker', 'PLA', 'White', 3000, 10, 80.99, '3DJake', '4 left', '2026-11-24', 'https://www.3djake.nl/polymaker/polylite-pla-white?sai=4124'),
  ('Recreus Filaflex 60A Pro White', 'Recreus', 'TPU 60A', 'White', 500, 10, 47.96, '3DJake', '10 left', '2026-11-24', 'https://www.3djake.nl/recreus/filaflex-60a-pro-white?sai=10414'),
  ('Recreus Filaflex Foamy Natural', 'Recreus', 'TPU (foaming)', 'Natural', 2500, 3, 130.89, '3DJake', '3 left', '2026-11-24', 'https://www.3djake.nl/recreus/filaflex-foamy-natural?sai=16084'),
  ('Recreus Filaflex Foamy Black', 'Recreus', 'TPU (foaming)', 'Black', 600, 10, 44.16, '3DJake', '0, from 3 Dec', '2026-11-24', 'https://www.3djake.nl/recreus/filaflex-foamy-black?sai=16078'),
  ('Spectrum PCTG Premium Silver Steel', 'Spectrum', 'PCTG', 'Silver Steel', 1000, 15, 25.90, '123-3D', 'Available now', '2026-11-25', 'https://www.123-3d.nl/Spectrum-Filament-PCTG-Premium-1-75-mm-Silver-Steel-1-kg-80658-i11498.html'),
  ('Spectrum PCTG Premium Arctic White', 'Spectrum', 'PCTG', 'Arctic White', 1000, 15, 25.90, '123-3D', 'Available now', '2026-11-25', 'https://www.123-3d.nl/Spectrum-Filament-PCTG-Premium-1-75-mm-Arctic-White-1-kg-80660-i11495.html'),
  ('Spectrum PCTG Premium Iron Grey', 'Spectrum', 'PCTG', 'Iron Grey', 1000, 15, 25.90, '123-3D', 'Available now', '2026-11-25', 'https://www.123-3d.nl/Spectrum-Filament-PCTG-Premium-1-75-mm-Iron-Grey-1-kg-80659-i11497.html'),
  ('Polymaker PolyLite PLA White (5 kg)', 'Polymaker', 'PLA', 'White', 5000, 8, 139.00, '123-3D', 'Sold out', '2026-11-25', 'https://www.123-3d.nl/Polymaker-PolyLite-PLA-filament-1-75-mm-White-5-kg-PM70985-i9871.html')
) as v(name, brand, material, color, weight, quantity, price, supplier, stock, ordered_on, url)
where not exists (select 1 from public.filaments f where f.name = v.name);
