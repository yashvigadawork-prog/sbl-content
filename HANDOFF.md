# HANDOFF.md

_Last updated: Stage 0 code complete, waiting on credentials (10 Dec 2026)._

## Status
- **Stage 0, code done:**
  - Next.js 15.5 + TypeScript + Tailwind v4 scaffold and Stage 0 packages.
  - `schema.sql`; `lib/db.ts`, `lib/links.ts`, `types.ts`, `.env.example`.
  - Design system: tokens in `app/globals.css`, light/dark via next-themes, `AppShell` with 4 MECE buckets + Integrations, and a top bar (campaign switcher, Live/Sample/All, sync time, theme).
  - Components in `components/ui/*`; motion presets in `lib/motion.ts`.
  - `/styleguide`; `/integrations` with live checks.
  - LLM layer `lib/ai/llm.ts` (Gemini → 10s retry → Groq, zod-validated); prompts A–E in `lib/prompts.ts`.
  - `npm run build` passes. Pushed to GitHub `main`.
- **Stage 0, not yet verified:**
  - Neon tables: needs `DATABASE_URL`, then `schema.sql` run on it.
  - Vercel deploy: needs the repo imported on vercel.com and the env vars added.
  - Gemini → Groq fallback: needs keys, then call `/api/llm-test?force=groq`.

## Not done / known issues
- `.env.local` values not filled yet, so no live checks have run.
- Below the `lg` breakpoint (1024px) the sidebar is hidden and there's no mobile nav. The demo is on a projector or laptop, so this is deferred.
- Campaigns, Dashboard, Leads and Reports are placeholders until their stages.

## Assumptions made
- **Extra table `app_state`** (key/value): stores the last sync time, cached Buffer org/channel IDs, the HubSpot portal ID and cached integration checks. It isn't in CONTRACT.md; INTEGRATIONS.md §1 allows caching "in memory or the DB".
- **Live/Sample/All** is stored in the cookie `sbl_origin` (default "All") so server components can read it.
- **Font:** Schibsted Grotesk via `next/font`. Chrome is ink and neutrals only, so hue always means channel.
- **Tiers:** 8 channels ranked by total. Ranks 1–3 = primary, 4–6 = secondary, 7–8 = experimental. Email is bumped to secondary if it ranks lower.
- **Instagram:** scheduled from the `short_video` asset as an image `post` using its cover card. The MP4 is rendered locally, so it can't be a reel.
- **HubSpot `closedlost`** → our `lost` stage.
- **Node:** Vercel no longer accepts Node 20 deployments (from 1 Oct 2026), so use Node 22+. Local is 24.
- **Deploys:** via GitHub → Vercel import (your choice), not the Vercel CLI.

## Next step
1. Fill `.env.local` (names listed below).
2. Import `yashvigadawork-prog/sbl-content` on vercel.com and add the same env vars there. Set `NEXT_PUBLIC_BASE_URL` to the Vercel URL.
3. Paste into Claude Code:
   > Read CLAUDE.md, PROMPT.md and HANDOFF.md. Run schema.sql on Neon, verify the Stage 0 boxes in ACCEPTANCE.md on the deployed URL, then continue with Stage 1.

## Setup on a new laptop
```
git clone https://github.com/yashvigadawork-prog/sbl-content.git
cd sbl-content && npm install
cp .env.example .env.local   # fill values (ask Yashvi privately)
npm run dev                   # http://localhost:3000
```
- **Env var names:** DATABASE_URL, NEXT_PUBLIC_BASE_URL, GEMINI_API_KEY, GEMINI_MODEL, GROQ_API_KEY, GROQ_MODEL, BUFFER_API_KEY, GMAIL_USER, GMAIL_APP_PASSWORD, TEST_EMAIL_TO, STAKEHOLDER_EMAIL_TO, HUBSPOT_TOKEN, SYNC_SECRET, and optionally BLUESKY_HANDLE, BLUESKY_APP_PASSWORD, POLLINATIONS_TOKEN.
- **Schema:** run `schema.sql` once in the Neon SQL editor. It's safe to re-run (`create table if not exists`).
- **Deployed URL:** not yet. Pending the Vercel import.

## Files changed (Stage 0)
- `app/`: layout, globals.css, page, styleguide, integrations, placeholder pages, `api/llm-test`
- `components/`: ui, shell, theme
- `lib/`: db, links, state, integrations, channels, motion, format, constants, context, prompts, ai
- `types.ts`, `schema.sql`, `.env.example`, `PRODUCT.md`, `next.config.ts`

## Demo notes
- `/styleguide` shows every component. Switch light/dark from the top-right toggle; light reads better on projectors.
- `/integrations` shows each service as connected, missing or erroring. "Re-check now" bypasses the 10-minute cache.
