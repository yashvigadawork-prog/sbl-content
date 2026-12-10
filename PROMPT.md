# Build prompt: one builder, built in stages

Normally you don't paste this file. Paste **START_HERE.md**, which tells Claude Code to read this file and every other one. This file is the stage plan.

---

/frontend-design

You are the lead of a build team for a hackathon demo at 6pm today (it's about 4pm now). Read every pack file in the order given in START_HERE.md (DECISIONS.md has the highest authority). Each stage must meet its checklist in ACCEPTANCE.md. API details are in INTEGRATIONS.md; sample data rules are in SAMPLE_DATA_SPEC.md.

I'm building this alone, so ignore the Person A / Person B ownership in CONTRACT.md; use its schema, routes and env vars. My partner may need to take over on his laptop at any point. So after every stage you must write a handoff file and push (see "After every stage").

Use the subagents in `.claude/agents/`:
- `ux-designer` (frontend-design skill)
- `frontend-engineer`
- `backend-engineer`
- `integrations-engineer` (read each API's official docs first; never guess endpoints)
- `content-strategist`
- `data-analyst`
- `qa-reviewer`

Run independent work in parallel. Give me one short update line per step. Ship each stage working before starting the next. If time runs short, finish the current stage cleanly rather than half-starting the next.

## Stage 0: foundation (target 20 min)
1. Next.js 15 + TypeScript + Tailwind. Packages: `@neondatabase/serverless` `zod` `@google/genai` `nodemailer` `@vercel/og` `@mozilla/readability` `linkedom` `motion` `next-themes` `lucide-react` `qrcode`.
2. `schema.sql` from CONTRACT.md. Run it on Neon. Then `lib/db.ts`, `lib/links.ts`, `types.ts`, and `.env.example`.
3. **Design system per DESIGN_SPEC.md (ux-designer):**
   - light/dark tokens as CSS variables, including the six channel colours;
   - next-themes toggle (light / dark / system);
   - `AppShell` with the four MECE buckets plus Integrations, and the top bar;
   - components: `Stepper` `Card` `Button` `Badge` `Tabs` `Segmented` `Stat` `ScoreBar` `ChannelDot` `EmptyState` `Skeleton` `PipelineSteps`;
   - motion presets in `lib/motion.ts`;
   - a `/styleguide` page.
4. LLM layer `lib/ai/*`: Gemini → retry → Groq fallback, with zod validation. Put the prompts from prompts.md into `lib/prompts.ts`.
5. Git: init, commit, push to my GitHub repo (ask me for the URL if there's no remote). Link the repo to Vercel and deploy.

## Stage 1: Create + Plan
- `/` has three parts: a paste or URL field (with example chips from company.md section 8), persona and objective controls, and an effort control (Lean / Standard / Aggressive).
- **Inspire me:** `/api/ideas` pulls Hacker News Algolia search plus competitor RSS (and optionally Bluesky), runs Prompt E and shows 5 idea cards with sources and a "why now" line.
- `/api/analyse` runs Prompt A. `/api/plan` runs Prompt D plus the scoring in code. Missing history or cost data scores 50 and shows "no data yet".
- **Plan page:**
  - the summary, quotable facts and awareness stage;
  - three tier columns, with each channel's 6 animated score bars, total and reason;
  - the effort switch, with layout animation as channels move between tiers.
- Use the pipeline step animation while the AI runs.

## Stage 2: Content + creatives
- `/api/generate` writes only the channels in the selected tier, per the updated Prompt B: email (newsletter, 3 nurture, SDR snippets), LinkedIn, X thread, SEO blog + AEO, short-video script and storyboard, and 3 paid-ad variants.
- `lib/checks.ts` runs the number check and the per-channel format checks.
- **Content page:**
  - a platform-style preview for each asset;
  - a checks panel: character counts, hashtags, alt text, first comment, best time, flags;
  - Edit, Regenerate (with feedback), Approve and Reject;
  - an approval progress bar.
- Images: `/api/og` for branded cards and carousel slides; `/api/media/image` for Pollinations images. Every image gets alt text.

## Stage 3: Approve → schedule → send → track links
- On approval, `lib/links.ts` creates tracking links and puts them into the asset text.
- **Calendar page:** a week grid, colour-coded by channel, with drag to reschedule and a side panel.
- `/api/schedule`: Buffer GraphQL, exactly as in INTEGRATIONS.md §1 (organization → channels → image upload by URL → `createPost` with metadata). Store `buffer_post_id`, and show Buffer's errors plainly.
- `/api/email/send`: Gmail SMTP through nodemailer, only to the addresses in env.
- `/r/[code]`: log the click, then redirect with UTMs.

## Stage 4: Leads + CRM + sample data
- `/l/[campaignId]`: lead form → `leads` (`source_type='form'`) → Gemini assigns a persona and ICP score → HubSpot contact and deal (`lib/hubspot.ts`, CRM v3, private-app token).
- `/api/seed-sample`:
  - fills `channel_history` (90 days, fixed random seed, posting volume based on SBL.so's real cadence in company.md);
  - fills `channel_costs` (benchmark ranges, each with a source note; the hourly-rate assumption is shown in the UI);
  - adds sample clicks and leads across all four source types.
  - Every row is `origin='sample'`. Add Load and Clear buttons.
- **`/leads`:** a CRM table with source-type tabs, a persona chip, an ICP score bar, the HubSpot stage and a side drawer.
- The Live / Sample / All switch in the top bar filters every number. Show a badge on each number.

## Stage 5: Measure
- **`/campaigns/[id]/results`:**
  - KPI tiles;
  - how the original post did and a channel overview;
  - engagement per asset and per link position (plus Buffer stats if its API provides them; otherwise say so);
  - leads by channel and source;
  - a QR code per link.
- **`/dashboard`:** in funnel order (Reach → Engagement → Leads → Pipeline → Cost-benefit), with historic ROI, cost per lead, cost per SQL, pipeline per dollar (formulas on hover) and lead quality by ICP segment.
- **`/api/recommend`:** the four-dials rules plus the cost-benefit rule, worded by Prompt C, pinned as a "Next move" card. Under 10 clicks, say "Not enough data yet".
- **Live sync:**
  - `/api/ingest/email` and `/api/sync` (HubSpot stages, Buffer stats), both protected by `x-sync-secret`;
  - `scripts/apps-script.gs` already exists in the pack. Make `/api/ingest/email` match its payload (INTEGRATIONS.md §4);
  - pages re-fetch every 60s and show the last sync time.
- The UI says plainly that comments and DMs are sample data because the platforms don't offer free read access.

## Stage 6: Report
- **`/reports`:** a builder with only these inputs:
  - audience (Shubham / marketing team)
  - date range
  - campaign
  - Live / Sample / All
  - section toggles: Summary · Channel performance · Leads & pipeline · Cost-benefit · What we learned · Next steps
- Output: a live 16:9 deck preview, beautiful per DESIGN_SPEC.md, with keyboard navigation and slide transitions. Export to PDF (print) and `.pptx` (`pptxgenjs`).
- "Email stakeholders": an HTML summary sent with `lib/mail.ts`, only to `STAKEHOLDER_EMAIL_TO`.

## Stage 7 (stretch): video
A Remotion composition built from the short-video storyboard (1080×1920, about 30s, brand colours, captions), with a `@remotion/player` preview in the app. Give me the local render command for the demo MP4.

## After every stage (mandatory)
1. Run `npm run build` and fix errors. Have `qa-reviewer` click through what exists and check the hard rules in CLAUDE.md.
2. Overwrite `HANDOFF.md` in the repo root with:
   - **Status:** the stages done, and what works (one line each).
   - **Not done / known issues:** exact and honest.
   - **Assumptions made:** every choice not covered by the pack.
   - **Next step:** the next stage name, plus the exact text to paste into Claude Code to continue (for example, "Read PROMPT.md and HANDOFF.md, then do Stage 4").
   - **Setup on a new laptop:** clone command, `npm install`, which env vars are needed (names only, never values), how to run, and the deployed URL.
   - **Files changed in this stage.**
   - **Demo notes:** what to click in the demo for the features built so far.
3. Commit with the message "Stage N complete" and push. Redeploy to Vercel.
4. Tell me: "Stage N done. HANDOFF.md pushed." Then continue to the next stage unless I say stop.

## Rules
- Follow the hard rules in CLAUDE.md: no invented numbers, sample data always labelled, nothing published or sent without approval, and nothing marked sent or scheduled unless the API confirmed it.
- Never commit `.env.local` or print secret values.
