# HANDOFF.md

_Last updated: Stages 0–3 complete, verified on the deployed URL **https://sbl-content.vercel.app** (10 Dec 2026)._

## Status
- **Stage 0 complete (live):**
  - `npm run build` passes. GitHub `main` auto-deploys to Vercel.
  - All 11 Neon tables exist.
  - `/styleguide` works in light and dark mode with no flash on reload.
  - Sidebar shows the 4 buckets + Integrations. The top bar has the switcher, Live/Sample/All, sync time and theme.
  - `/integrations` checks: Neon, Gemini, Buffer, Gmail, HubSpot, Competitor RSS and Pollinations connected. Apps Script is not connected yet (it's set up in Stage 5). Groq and Bluesky are optional.
  - LLM: `/api/llm-test` → `gemini-3.5-flash`. `?force=groq` (Gemini forced to fail) → backup `gemini-3.5-flash-lite` on `GEMINI_API_KEY_2`. **Deviation:** the pack says Groq, but Groq sign-up fails for us. Groq is still used first if a key is ever added.
- **Stage 1 complete (live):**
  - URL analyse on the company.md §8 URL `sbl.so/linkedin/program-linkedin-messages-guide/` worked (14s): 3 quotable facts with their source sentences.
  - Plan: 8 channels with 6 bars, a total, a tier and a reason. Email is Primary. Historic ROI and cost show "no data yet".
  - The effort switch animates channels in and out: on Aggressive, Paid ads and Short video join the Experimental column.
  - Inspire me: 5 ideas from 32 live signals, every idea with source links. Choosing an idea created a campaign.
- **Stage 2 complete (live):**
  - On Aggressive, generate wrote 10 assets in 71s, all 6 formats, using only the tier's channels.
  - Emails have 3 subject lines and preview text of 68–97 characters.
  - Social assets have 4 hashtags, alt text and a best time.
  - SEO has 5 FAQs and valid `FAQPage` JSON-LD. Ads have 3 variants. Video has a 5-scene storyboard.
  - The number check flagged "12" in the video script.
  - Approve put `https://sbl-content.vercel.app/r/<code>` into LinkedIn's first comment.
  - Reject, edit (re-checks) and regenerate with feedback (history kept) all work.
  - The branded `/api/og/quote.png` and a keyed Pollinations image (`/api/media/p/...jpg`) both load from the live site, with alt text.

- **Stage 3 complete (live):**
  - **Approve:** creates `/r/<code>` links and swaps them into the text (since Stage 2).
  - **Tracking redirect:** `/r/W0yi4s7` → 302 to the source URL with `utm_source`, `utm_medium`, `utm_campaign` and `utm_content`, and logs 1 row in `clicks`. Link-preview bots (LinkedInBot and similar) are redirected but not counted.
  - **Calendar** (`/campaigns/[id]/calendar`):
    - a 7-day grid in IST with channel colours and status icons, plus a tray of approved assets not yet on the calendar;
    - pointer drag (mouse and touch) with a spring snap; it writes `scheduled_for`;
    - a side panel with the time picker, Schedule / Remove from Buffer, and Gmail send.
  - **Buffer:**
    - From the calendar button, LinkedIn (image + link) and an X thread (6 posts + image) both returned `PostActionSuccess` and appeared in Buffer's queue at the chosen time.
    - Dragging a scheduled post calls `editPost`: Buffer's `dueAt` changed to match.
    - "Remove from Buffer" calls `deletePost`. The test posts were removed afterwards, so nothing publishes unattended.
    - Errors show Buffer's own message, for example the paid-plan message below.
  - **Gmail:** the newsletter was sent to `GMAIL_USER` (Gmail accepted it). Subject from the chosen subject line, `X-SBL-Ref: SBL-0IPYJ4r` header, `Ref: SBL-0IPYJ4r · Unsubscribe` footer. Recipients come from a dropdown of env inboxes only; addresses never reach the browser.

## Not done / known issues
- **Buffer free plan: no LinkedIn first comment.** Buffer rejects it ("LinkedIn first comment requires a paid plan"). The app retries once with the link at the end of the post and says so in the calendar panel. **Deviation** from the ACCEPTANCE wording "with a first comment".
- **Instagram (short video)** goes out as a Story with the 9:16 cover image, because the MP4 is only rendered locally (Stage 7). Not tested live yet.
- **Emails aren't auto-sent at their calendar time.** The calendar time is the plan; "Send now" sends it. Vercel Hobby has no fine-grained cron.
- **Apps Script not installed yet.** It's needed in Stage 5.
- **Groq sign-up fails** (console.groq.com shows "Something went wrong"). The fallback is Gemini Flash-Lite on `GEMINI_API_KEY_2`, which has its own quota.
- **Vercel env vars are set for Production only.** Preview deployments won't have keys, which is fine for the demo. `NEXT_PUBLIC_BASE_URL` isn't set on Vercel; `baseUrl()` falls back to `VERCEL_PROJECT_PRODUCTION_URL`.
- **Neon cold starts:** `lib/db.ts` retries once on connection errors.
- **Generated text can include invented anecdotes.** The number check catches numbers, not stories, so read before approving.
- **SEO length:** the asset often lands just under 700 words. The check shows it; fix it with Edit or Regenerate.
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
- **Gemini model:** `gemini-3.5-flash`, picked from the key's own model list. `GEMINI_API_KEY_2` (optional) is used for the Flash-Lite fallback.
- **HubSpot auth:** a Service Key (HubSpot dropped private-app creation for new accounts on 28 Sep 2026), sent as the same Bearer token.
- **Groq row on /integrations** shows "optional" when a Gemini backup exists.
- **LLM fallback order:** Gemini → (429: wait 10s, retry) → Groq if a key is set → `GEMINI_FALLBACK_MODEL` (default `gemini-3.5-flash-lite`). This replaces the pack's Groq-only fallback because Groq sign-up is failing.
- **Pollinations:** with `POLLINATIONS_TOKEN` (an `sk_` key from enter.pollinations.ai) the app uses `gen.pollinations.ai` with a Bearer header (its current API), falling back to the anonymous endpoint. Stored image URLs never contain the key.
- **Media URLs are stored as paths** (`/api/og/...`), so they survive a host change. `absoluteUrl()` in `lib/links.ts` adds the host for Buffer.
- **Unsubscribe:** the send footer (`lib/email.ts`) always adds `Ref: SBL-<code> · Unsubscribe…`, so the check passes even when the body lacks the line.
- **Bulk approve** skips any draft with a failing check or an unverified number. Single Approve is always allowed after you've read the flags.
- **"Rewrite all"** replaces drafts and approved or rejected assets, never scheduled or sent ones.
- **Trend keywords:** Hacker News is searched with the top 4 words from the analysis plus 6 default keywords, so the trend share isn't always 100%.
- **Inspired campaigns** have no `source_url`. Their source text is the idea's title, angle and source links.
- **Buffer schema (checked by introspection on 10 Dec 2026):** `CreatePostInput` also requires `needsApproval` and `assets`, and images attach as `{ image: { id, metadata: { altText } } }`. INTEGRATIONS §1 doesn't list these.
- **Calendar default time** is 09:30 IST when an asset is dropped on a day for the first time. Times are shown and entered in IST.
- **Sent emails** sit on the calendar on the day they were sent.

## Next step
1. Check your inbox (`GMAIL_USER`) for the newsletter "subject line 1" email with the `Ref: SBL-…` footer.
2. Paste into Claude Code:
   > Read CLAUDE.md, PROMPT.md and HANDOFF.md. Stages 0–3 are done on https://sbl-content.vercel.app. Start Stage 4 (lead form, HubSpot, sample data, /leads) and verify it on the live URL.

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
- **Deployed URL:** https://sbl-content.vercel.app (Vercel project `sbl-content`; every push to `main` deploys).
- **Vercel env vars:** Project → Settings → Environment Variables. Paste the whole `.env.local` into the Key box; it splits into rows by itself.

## Files changed (Stages 1–3)
- **Stage 1:** `app/api/{ideas,analyse,plan,campaigns/[id]}`, `app/campaigns/**`, `components/{create,plan}`, `lib/{personas,http,extract,trends,scoring,verbatim,queries,ui-options,api-client}.ts`.
- **Stage 2:**
  - Routes: `app/api/{generate,assets/[id],assets/approve-all,og/[template],media/image,media/p/[file]}`, `app/campaigns/[id]/content/page.tsx`.
  - Components: `components/content/{ContentBoard,previews}.tsx`.
  - Lib: `lib/{assets,approve,checks,email,pollinations}.ts`.
- **Stage 3:** `app/r/[code]/route.ts`, `app/api/schedule/route.ts`, `app/api/email/send/route.ts`, `app/campaigns/[id]/calendar/page.tsx`, `components/calendar/CalendarBoard.tsx`, `lib/buffer.ts`. Also `lib/integrations.ts` (Groq shows optional).
- **Also edited:** `lib/db.ts` (retry), `tsconfig.json` (excludes `scripts`), `.env.example` (Gemini model).

## Demo notes
- **Flow:** New campaign → paste the sbl.so URL → Plan (switch effort to see channels move) → Content → Write the assets (about 1 minute) → open the LinkedIn card → Approve, so the tracking link appears in the first comment.
- **Good live moments:** the red "Unverified claim" flag on a generated number, and "Regenerate with feedback".
- **Inspire me** takes about 25s. It shows real Hacker News and competitor links.
- **Calendar demo:**
  1. Approve LinkedIn and X on Content.
  2. Open Calendar and drag each card onto a day.
  3. Click Schedule in Buffer: the paper-plane animation plays.
  4. Open publish.buffer.com to show the post in the queue.
  5. Drag the card to another day: Buffer's time changes too.
  6. Click Remove from Buffer afterwards.
- **Email demo:** pick the Newsletter card → "Our inbox" → Send now → show the email in Gmail with the Ref footer.

