# HANDOFF.md

_Last updated: Stages 0–2 code complete and tested locally against live Neon + Gemini (10 Dec 2026). Not yet deployed._

## Status
Everything below was run end to end on `next start` with the real `.env.local`. The ACCEPTANCE boxes count only on the deployed URL, which doesn't exist yet: see "Next step".

- **Stage 0, verified locally:**
  - Neon: `schema.sql` run (`node --env-file=.env.local scripts/run-schema.mjs`). All 11 tables exist.
  - LLM: `/api/llm-test` → Gemini OK. `GEMINI_MODEL` is now **`gemini-3.5-flash`**, because `gemini-2.5-flash` returns 404 "no longer available to new users".
- **Stage 0, not verified:**
  - The Groq fallback: `GROQ_API_KEY` is empty, so `/api/llm-test?force=groq` reports "GROQ_API_KEY not set".
  - The Vercel deploy.
- **Stage 1, verified locally:**
  - URL analyse on `sbl.so/questions/safest-linkedin-outreach-tool-avoid-ban/`: summary, awareness stage, 3 quotable facts, each with its verbatim source sentence.
  - Plan: 8 channels in tiers 3/3/2. Historic ROI and cost show "no data yet" until sample data is loaded (Stage 4).
  - Inspire me: 36 live signals and 5 ideas with real source links. Only 2 of 11 competitor feeds respond (expandi.io, aisdr.com); the rest 404 on `/feed`.
- **Stage 2, verified locally:**
  - `/api/generate` makes 2 Gemini calls (emails, then social) and writes only the tier's channels: 9 assets for Standard on that campaign, in about 55s.
  - Previews: email client, LinkedIn post + first comment, X thread with per-post counts, blog + FAQ + copy HTML/markdown/JSON-LD, video phone frame + storyboard, 3 ad frames.
  - The checks panel runs per asset.
  - The number check flags real unverified claims (for example "$5,000" and "100%"). The model's own `format_notes` are excluded from it.
  - Edit re-runs the checks.
  - Regenerate with feedback replaces one asset and keeps its last 3 versions in `meta.history`.
  - Approve creates `/r/<code>` links with all 4 UTM parameters and swaps them in: LinkedIn's goes in the first comment. Reject works.
  - Branded `/api/og/{quote,ad,cover,carousel}.png` images render in Schibsted Grotesk.
  - Pollinations works through the `/api/media/p/<id>-<seed>.jpg` proxy. It is watermarked until `POLLINATIONS_TOKEN` is set.

## Not done / known issues
- **Not deployed:** no Vercel project exists yet, so every stage's boxes are unchecked until the import.
- **Groq sign-up fails** (console.groq.com shows "Something went wrong"). The backup is now Gemini Flash-Lite, which has its own free quota: `/api/llm-test?force=groq` → `gemini-3.5-flash-lite` OK. Groq is still tried first whenever `GROQ_API_KEY` is set.
- **Pollinations without a key** allows 1 image per 45 seconds per IP. Vercel's IP is shared, so set `POLLINATIONS_TOKEN` before the demo.
- **HUBSPOT_TOKEN missing.** Needed for Stage 4. Since 28 Sep 2026 HubSpot no longer lets new accounts create private apps; use a **Service Key** instead (Settings → Integrations → Service Keys). It works as the same Bearer token.
- **Neon cold starts:** connections sometimes time out after a long LLM call. `lib/db.ts` now retries once on connection errors. If you see "Database error … fetch failed", retry.
- **Generated text can include invented anecdotes** ("I watched an agency owner…"). The number check catches numbers, not stories, so read before approving.
- The SEO asset often lands just outside its length checks (for example 696 words or a 139-character meta). The checks show this honestly; fix it with Edit or Regenerate.
- No mobile nav below the `lg` breakpoint (1024px). Calendar, Results, Dashboard, Leads and Reports are placeholders until their stages.

## Assumptions made
- **Extra table `app_state`** (key/value): last sync time, cached Buffer and HubSpot IDs, integration checks, RSS status. INTEGRATIONS §1 allows caching "in the DB".
- **Live/Sample/All** is stored in the cookie `sbl_origin` (default "All").
- **Font:** Schibsted Grotesk via `next/font`. Chrome is ink and neutrals only, so hue always means channel.
- **Tiers:** 8 channels ranked by total, split 3 / 3 / 2. Email is never below secondary.
- **Instagram:** scheduled from the `short_video` asset as an image `post` with its cover card.
- **HubSpot `closedlost`** → our `lost` stage.
- **Node 22+:** Vercel rejects Node 20 since 1 Oct 2026.
- **Deploys:** via the GitHub → Vercel import, not the CLI.
- **Gemini model:** `gemini-3.5-flash`, picked from the key's own model list.
- **LLM fallback order:** Gemini → (429: wait 10s, retry) → Groq if a key is set → `GEMINI_FALLBACK_MODEL` (default `gemini-3.5-flash-lite`). This replaces the pack's Groq-only fallback because Groq sign-up is failing.
- **Pollinations:** with `POLLINATIONS_TOKEN` (an `sk_` key from enter.pollinations.ai) the app uses `gen.pollinations.ai` with a Bearer header (its current API), falling back to the anonymous endpoint. Stored image URLs never contain the key.
- **Media URLs are stored as paths** (`/api/og/...`), so they survive a host change. `absoluteUrl()` in `lib/links.ts` adds the host for Buffer.
- **Unsubscribe:** the send footer (`lib/email.ts`) always adds `Ref: SBL-<code> · Unsubscribe…`, so the check passes even when the body lacks the line.
- **Bulk approve** skips any draft with a failing check or an unverified number. Single Approve is always allowed after you've read the flags.
- **"Rewrite all"** replaces drafts and approved or rejected assets, never scheduled or sent ones.
- **Trend keywords:** Hacker News is searched with the top 4 words from the analysis plus 6 default keywords, so the trend share isn't always 100%.
- **Inspired campaigns** have no `source_url`. Their source text is the idea's title, angle and source links.

## Next step
1. Add `HUBSPOT_TOKEN` (a HubSpot Service Key) and `POLLINATIONS_TOKEN` (an `sk_` key) to `.env.local`. `GROQ_API_KEY` is optional now.
2. On vercel.com: **Add New → Project → Import `yashvigadawork-prog/sbl-content`**, then paste every `.env.local` variable into Environment Variables, with `NEXT_PUBLIC_BASE_URL` = the Vercel URL. Change `GEMINI_MODEL` to `gemini-3.5-flash` there too. Deploy.
3. Paste into Claude Code:
   > Read CLAUDE.md, PROMPT.md and HANDOFF.md. The Vercel project is imported at <URL>. Verify the Stage 0–2 boxes in ACCEPTANCE.md on that URL, then start Stage 3 (calendar, Buffer scheduling, Gmail send, /r/ redirect).

## Setup on a new laptop
```
git clone https://github.com/yashvigadawork-prog/sbl-content.git
cd sbl-content && npm install
cp .env.example .env.local   # fill values (ask Yashvi privately)
node --env-file=.env.local scripts/run-schema.mjs   # safe to re-run
npm run dev                   # http://localhost:3000
```
- **Env var names:** DATABASE_URL, NEXT_PUBLIC_BASE_URL, GEMINI_API_KEY, GEMINI_MODEL, GROQ_API_KEY, GROQ_MODEL, BUFFER_API_KEY, GMAIL_USER, GMAIL_APP_PASSWORD, TEST_EMAIL_TO, STAKEHOLDER_EMAIL_TO, HUBSPOT_TOKEN, SYNC_SECRET, and optionally BLUESKY_HANDLE, BLUESKY_APP_PASSWORD, POLLINATIONS_TOKEN.
- **Self-checks:** `node --experimental-strip-types scripts/check-checks.ts` and `scripts/check-scoring.ts`.
- **Deployed URL:** none yet.

## Files changed (Stages 1–2)
- **Stage 1:** `app/api/{ideas,analyse,plan,campaigns/[id]}`, `app/campaigns/**`, `components/{create,plan}`, `lib/{personas,http,extract,trends,scoring,verbatim,queries,ui-options,api-client}.ts`.
- **Stage 2:**
  - Routes: `app/api/{generate,assets/[id],assets/approve-all,og/[template],media/image,media/p/[file]}`, `app/campaigns/[id]/content/page.tsx`.
  - Components: `components/content/{ContentBoard,previews}.tsx`.
  - Lib: `lib/{assets,approve,checks,email,pollinations}.ts`.
- **Also edited:** `lib/db.ts` (retry), `tsconfig.json` (excludes `scripts`), `.env.example` (Gemini model).

## Demo notes
- **Flow:** New campaign → paste the sbl.so URL → Plan (switch effort to see channels move) → Content → Write the assets (about 1 minute) → open the LinkedIn card → Approve, so the tracking link appears in the first comment.
- **Good live moments:** the red "Unverified claim" flag on a generated number, and "Regenerate with feedback".
- **Inspire me** takes about 25s. It shows real Hacker News and competitor links.
