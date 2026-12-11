# Physics Research — group portal

Internal website for the Physics Research group. Visitors only see the start page; everything else requires an
approved account.

- **RealizeLab** (3D printing / fabrication lab)
  - **Overview**: *My machines* and *My chemicals* list what each person has been allowed to use (admins assign
    them per user on the Users page), with their next booking and quick links. Both sections fold away (click the
    title); each person's choice is remembered.
  - **Machines**: inventory with serial numbers, acquisition date, cost, vendor, funding, warranty, manuals, free-form
    extra fields, and a maintenance log (with "next due" reminders and costs).
  - **Bookings**: a week calendar where people block a machine for whole days or a time slot; everyone sees who
    booked what, and the database refuses overlapping bookings.
  - **Chemicals**: inventory with CAS number, supplier and product links, GHS hazards, storage, expiry dates, and
    uploaded safety data sheets (PDF) or links to them.
  - **User guides**: how-to pages with a contents tree on the side (Slicing software, Printing settings, Laser
    cutting, Resin printing, Silicone moulding, Machine care…), written and arranged by admins in the browser — the
    same guide system as Computing & Data.
- **Computing & Data** (`/computing`): a user guide for the computer cluster and research data, with a contents tree
  on the side (Introduction, Getting access, Remote desktop, Data storage, Software, Monte Carlo, GPU / AI, Dosimetry,
  Help…; pages can have sub-pages). Admins add, edit, move and delete pages in the browser (Markdown text, images,
  drafts). The start page shows the intro video (admins upload or replace it there; it is stored privately and only
  signed-in members can watch it) and the person's Computing & Data trainings.
- **Trainings** (`/training`, a tab of its own): trainings for both RealizeLab and Computing & Data, listed per
  section. Trainings are divided into parts (text, images, and a YouTube/Vimeo link or an uploaded video file); each part can end with a quiz, and parts unlock in
  order. Completions are recorded and can expire (e.g. renew every 6 months). Admins assign trainings to people with
  the same checklist as machines and chemicals; assigned trainings appear at the top of the person's Trainings page
  until they are completed (and again when they expire). Admins see a records overview and can sign people off for
  in-person training.

Built with [Next.js](https://nextjs.org) 16, [Supabase](https://supabase.com) (database, login, file storage) and
Tailwind CSS. Designed to be hosted on [Vercel](https://vercel.com).

---

## 1. Set up Supabase (once)

1. Create a free project at <https://supabase.com/dashboard>.
2. **Create the database:** open **SQL Editor → New query**, paste the whole content of the first file in
   [`supabase/migrations`](supabase/migrations) and click **Run**. Repeat for every other file in that folder,
   **in order** (oldest date first):
   1. `20261207000000_init.sql` — tables, security rules, quiz grading, file storage
   2. `20261208000000_grant_api_access.sql` — lets signed-in users reach the tables (needed on new Supabase projects)
   3. `20261209000000_chemical_price.sql` — price field for chemicals
   4. `20261210000000_filaments.sql` — filament stock table
   5. `20261211000000_chemical_use.sql` — intended use and frequency of use for chemicals
   6. `20261212000000_withdrawals.sql` — usage log: members register what they take out of stock
   7. `20261213000000_machine_access.sql` — which users may use which machines
   8. `20261214000000_chemical_work_records.sql` — who worked with which chemical, when, with notes
   9. `20261215000000_machine_bookings.sql` — machine bookings (week calendar; no double bookings)
   10. `20261216000000_booking_cancellation.sql` — bookings cancelled after they started are kept, marked as cancelled
   11. `20261217000000_chemical_access.sql` — which users may use which chemicals
   12. `20261218000000_training_sections_and_assignments.sql` — trainings belong to RealizeLab or Computing & Data;
       admins assign trainings to people
   13. `20261219000000_guide_pages.sql` — the Computing & Data user guide, with a first outline of placeholder pages
   14. `20261220000000_realizelab_guides.sql` — first outline of the RealizeLab user guides (placeholder pages)
   15. `20261221000000_inactive_users.sql` — admins can set people who left inactive (no access, records kept)
   16. `20261222000000_delete_users.sql` — admins can delete users and reject requests to join
   17. `20261223000000_edit_withdrawals.sql` — people can edit or delete their own usage-log entries; the stock is corrected
3. **Add the lab safety training (optional):** in a new query, paste [`supabase/seed.sql`](supabase/seed.sql) and
   **Run**. This creates the "REALIZE Lab — Safety and Usage Rules" training from the lab's Google Form quiz, as an
   **unpublished draft** (see [Reviewing the safety quiz](#reviewing-the-safety-quiz)).
   Then do the same with [`supabase/data/2026-12-07_initial_inventory.sql`](supabase/data/2026-12-07_initial_inventory.sql),
   which fills in the lab's printers and equipment, chemicals and the filament orders, and
   [`supabase/data/2026-12-09_research_data_training.sql`](supabase/data/2026-12-09_research_data_training.sql)
   (run it after migration 12), which creates the "Research data and computing" training (intro video + 10-question
   quiz, unpublished). Upload the intro video on the Computing & Data page, check the training, then publish it. All
   these files are safe to run twice: rows that already exist (same name) are skipped.
4. **Login settings:** open **Authentication → URL Configuration**:
   - *Site URL*: `http://localhost:3000` for now (change it to your Vercel address later).
   - *Redirect URLs*: add `http://localhost:3000/**` (and later `https://<your-site>.vercel.app/**`).
   By default Supabase asks new users to confirm their email address. The built-in email service only sends a few
   emails per hour; for a real deployment configure your own SMTP server under **Authentication → Emails**.
5. **Keys:** open **Project Settings → API Keys** (or the **Connect** button) and copy the *Project URL* and the
   *publishable* key.

## 2. Run the site locally

Requires [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
cp .env.example .env.local      # Windows PowerShell: Copy-Item .env.example .env.local
# edit .env.local and paste the Supabase URL and publishable key
npm run dev
```

Open <http://localhost:3000>, click **Sign in → Create account**.

> **The first account that signs up automatically becomes an administrator.** Create your own account first.
> Everyone after that starts as "waiting for approval" until an admin approves them under **Admin**.

## 3. Put it on GitHub and Vercel

1. Push this folder to a GitHub repository (`.env.local` is ignored by git, so your keys stay private).
2. On <https://vercel.com/new>, import the repository. Vercel detects Next.js automatically.
3. Under **Environment Variables** add `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` and
   `NEXT_PUBLIC_SITE_URL` (your Vercel address, e.g. `https://physics-research.vercel.app`). Deploy.
4. In Supabase, set the *Site URL* to the Vercel address and add `https://<your-site>.vercel.app/**` to *Redirect URLs*.

Every push to the main branch then redeploys the site.

---

## Roles

| Role | Can do |
| --- | --- |
| Waiting for approval | Nothing except see that they are waiting. |
| Member | View machines, chemicals, safety data sheets and filament stock; register material taken out of stock (amount, date, purpose, project, material left); book the machines they have been given access to and cancel their own bookings (a booking cancelled after it started is kept, marked as cancelled); record when they worked with a chemical; add maintenance entries and report a machine out of service; take trainings; read the user guides. |
| Admin | Everything a member can, plus add/edit/delete machines, chemicals and filaments, mark orders as received, choose which machines and chemicals each user may use, assign trainings to people, book any machine for anyone, cancel or delete any booking, see each user's test results, create and edit trainings, view training records, sign people off, write the user guides (RealizeLab and Computing & Data), and approve users / change roles. |

The rules are enforced inside the database (Row Level Security), not only in the web pages. Quiz answers are graded in
the database too, so members can never download the answer key.

## Reviewing the safety quiz

`supabase/seed.sql` turns the Google Form quiz into a training with six parts (introduction, equipment use, chemical
safety, PPE, circular saw and laser cutter, housekeeping). Each part has a short text and the matching quiz questions.
Pass mark is 100% and the training must be renewed every 6 months.

Google Forms does not publish its answer key, so **the correct answers in the seed are a draft**. Before publishing:

1. Sign in as admin → **Trainings → Manage trainings → REALIZE Lab — Safety and Usage Rules**.
2. Open each part, check the text and every question's correct options (and adjust the wording if needed — the option
   texts were lightly edited from the form). Upload the images from the form with the question image field.
3. Tick **Published** in the training settings and save. The site refuses to publish a training that has a question
   without a correct answer.

## Adapting the site

- **Names, lists and options** (machine statuses and categories, maintenance types, chemical units and categories,
  hazard list, filament statuses and materials, currency, date format, warning periods) are all in [`src/lib/config.ts`](src/lib/config.ts). Values are
  stored as text, so adding options needs no database change.
- **Anything else about a machine, chemical or filament** can be recorded with the *Extra fields* section of its form (e.g.
  "Nozzle size: 0.4 mm") without touching the code.
- **New database columns or tables**: add a new SQL file in `supabase/migrations/` (e.g.
  `20270115000000_add_xyz.sql`) and run it in the SQL Editor. Never edit a migration that has already been run.

## Project structure

```
supabase/
  migrations/…_init.sql     database tables, security rules, quiz grading, storage buckets
  migrations/…              later changes (API grants, chemical price, filaments)
  seed.sql                  the lab safety training
  data/…_inventory.sql      the lab's printers, equipment, chemicals and filament orders
src/
  proxy.ts                  runs before every request: refreshes the login session, protects pages
  lib/config.ts             editable names and option lists
  lib/supabase/             Supabase clients (server, browser, proxy)
  lib/auth.ts               current user + requireMember / requireAdmin
  components/               shared UI (buttons, cards, file upload, markdown…)
  components/guide/         user guide system (contents tree, pages, editor), used by both sections
  app/page.tsx              public start page
  app/login/                sign in / create account / reset password
  app/(app)/                pages that need an approved account
    realizelab/machines/    machine inventory + maintenance log
    realizelab/chemicals/   chemical inventory + safety data sheets
    training/               trainings for every section: quizzes, manage/, records/
    realizelab/guides/      RealizeLab user guides
    computing/              Computing & Data: user guide start page with the intro video
    admin/                  user approval and roles
```

## Troubleshooting

| What you see | What to do |
| --- | --- |
| "permission denied for table …" | Run `supabase/migrations/20261208000000_grant_api_access.sql` in the SQL Editor. |
| "The database tables were not found" | Run the files in `supabase/migrations` in order. |
| The confirmation email link opens the start page or fails | Add `http://localhost:3000/**` to **Authentication → URL Configuration → Redirect URLs**, and open the link in the same browser you signed up in. The email address is confirmed anyway, so you can simply sign in. |
| You are signed in but stuck on "waiting for approval" | An admin approves you under **Admin**. To make yourself admin, run in the SQL Editor: `update public.profiles set role = 'admin' where email = 'you@example.com';` |

## Useful commands

```bash
npm run dev      # development server at http://localhost:3000
npm run build    # production build (also type-checks)
npm run lint     # code checks
```
