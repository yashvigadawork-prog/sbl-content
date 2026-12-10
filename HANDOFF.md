# HANDOFF.md

_Last updated: Stages 0–7 complete (one Stage 5 check needs you, see Next step), verified on the deployed URL **https://sbl-content.vercel.app** (10 Dec 2026)._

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

- **Stage 4 complete (live):**
  - **Lead form** `/l/<campaignId>?code=<tracking code>`: public, without the internal sidebar (`middleware.ts` + `AppShell`). A test lead was submitted:
    - saved as `form` / `live`, with channel `linkedin` taken from the code;
    - Gemini assigned Persona A, ICP score 90;
    - HubSpot got a contact plus a deal "SBL.so | linkedin | Test Lead (demo)" in Appointment Scheduled, associated with the contact (checked through the HubSpot API).
  - **HubSpot errors** are shown, never hidden. A `.example` email was rejected ("Email address … is invalid"). The lead stays saved, and the drawer offers "Retry HubSpot sync".
  - **Sample data** (`POST` / `DELETE /api/seed-sample`, Load / Reload / Clear on `/leads`):
    - 540 history rows, 6 cost rows, a sample campaign with 10 published assets and 20 links, 400 clicks and 60 leads;
    - deterministic: two loads give identical totals;
    - Clear removed only sample rows: the live click and the live lead survived.
  - **`/leads`:** tabs All / Form / Email reply / Comment / DM with counts; persona chip, ICP bar, stage pill (HubSpot's real label for live leads); a side drawer with a HubSpot deal link (live) or "never sent to HubSpot" (sample). Comment and DM tabs state the API limit.
  - **Live / Sample / All:** `/leads` showed 1 / 60 / 61. The Plan page's historic-ROI bars show "no data" in Live, with a note that totals were scored with the history present when the plan ran.

- **Stage 5 complete (live):**
  - **`/dashboard`** in funnel order (Reach → Engagement → Leads → Pipeline → Cost-benefit). Every number has an origin badge, its live / sample split and its formula on hover.
    - Includes CRM leads by source, lead quality by ICP segment, and a cost-benefit table (monthly cost, CPL, cost per SQL, pipeline per $, ROI) with an editable hourly rate.
    - Checked by hand: email $349/mo and 240% ROI.
  - **`/campaigns/[id]/results`:** KPI tiles, the original post (its traffic isn't measured; said plainly), clicks and leads by channel, every tracking link with its clicks and a QR code, Buffer stats per social asset, and leads by channel × source.
  - **Next move** (`/api/recommend`): the four-dials rules plus a cost-per-SQL rule, run in code. Prompt C only words the result.
    - The card shows the rule that fired and the dial; the dial is always the rule's, never the model's.
    - All view: "Published but few clicks" on X, so the dial is Messaging.
    - Live view (1 click): "Not enough data yet", with no AI call.
  - **`/api/sync`** returns 401 without the secret or with a wrong one. With it, it synced 1 HubSpot deal and stored Buffer's metrics (Reactions, Comments) for a test LinkedIn post scheduled 2 days ahead. That post was then removed from Buffer.
  - **`/api/ingest/email`** accepts the exact Apps Script payload:
    - a test reply with ref `SBL-0IPYJ4r` created an `email_reply` lead (Persona A, ICP 90) and a HubSpot deal;
    - the same `messageId` sent again returned `duplicate`.
  - **Every page re-fetches every 60s** while visible and runs the sync, at most once a minute. The top-bar time moved 18:06 → 18:08 without a reload.

- **Stage 6 complete (live):**
  - **`/reports` builder:** audience (Shubham / Marketing team), From/To dates, campaign, Live/Sample/All (shares the top-bar cookie), and six section checkboxes. Every change rebuilds the deck from our tables through the URL, so a report link can be shared.
    - Turning off Cost-benefit took the deck from 7 to 6 slides. Switching to Marketing team swapped the Summary KPIs and added the "Top tracking links" slide.
  - **16:9 deck:** ←/→, PageUp/PageDown, Space, Home and End move between slides, with an animated transition (reduced-motion aware), progress dots and a Present (full-screen) button. Every slide's footer has the origin badge (dashed for sample), the period, the campaign and n / total.
  - **Print / save as PDF:** Chrome's print of the live page gave 8 pages at 960 × 540 pt (13.33 × 7.5 in), one slide per page, with the app's sidebar and top bar hidden.
  - **Download .pptx** (`/api/report/pptx`): native PowerPoint text and tables mirroring the deck. The live file is a valid 8-slide .pptx, and macOS Quick Look opens it.
  - **Email stakeholders** (`/api/report/email`): an HTML + plain-text summary following the same section toggles, with a "Open the full deck" link. It goes to `STAKEHOLDER_EMAIL_TO` only (fixed on the server; no recipient input). From the live site, Gmail accepted "SBL.so distribution report · 12 Sept 2026 – 10 Dec 2026". Each send is saved in `reports(config)`. The "Stakeholder email" tab previews the exact email.
- **Stage 7 complete (stretch, live preview + local render):**
  - **Composition `ShortVideo`** (`remotion/`): 1080×1920, 30fps, length = the sum of the storyboard's scene seconds. Dark cover palette with the short-video rose, Schibsted Grotesk, Story-style progress bars, the on-screen text animating in word by word (numbers in rose, "Rule 1"-style prefixes as an eyebrow), and captions timed to each scene's voiceover.
  - **In-app Player:** the Short video card on Content now plays the storyboard in the phone frame. Checked on the live site: it plays (0:06 / 0:30 was on scene 2).
  - **Local MP4:** `npm run video` rendered the test campaign's storyboard to `out/short-fef96c0d.mp4`: H.264, 1080×1920, 30fps, 900 frames, exactly 30.0s, 1.8 MB.

## Not done / known issues
- **Buffer free plan: no LinkedIn first comment.** Buffer rejects it ("LinkedIn first comment requires a paid plan"). The app retries once with the link at the end of the post and says so in the calendar panel. **Deviation** from the ACCEPTANCE wording "with a first comment".
- **Instagram (short video)** goes out as a Story with the 9:16 cover image, because the MP4 is only rendered locally (Stage 7). Not tested live yet.
- **Emails aren't auto-sent at their calendar time.** The calendar time is the plan; "Send now" sends it. Vercel Hobby has no fine-grained cron.
- **Apps Script not installed yet.** The endpoint is tested with the script's exact payload. The real Gmail round trip (reply from another inbox → script → lead) needs you to install the script, using the steps under Next step. That's the one Stage 5 box not yet ticked by a real reply.
- **Test data in HubSpot:** two test contacts and deals: "Test Lead (demo)" (form) and "Reply Tester (demo)" (email reply).
- **Groq sign-up fails** (console.groq.com shows "Something went wrong"). The fallback is Gemini Flash-Lite on `GEMINI_API_KEY_2`, which has its own quota.
- **Vercel env vars are set for Production only.** Preview deployments won't have keys, which is fine for the demo. `NEXT_PUBLIC_BASE_URL` isn't set on Vercel; `baseUrl()` falls back to `VERCEL_PROJECT_PRODUCTION_URL`.
- **Neon cold starts:** `lib/db.ts` retries once on connection errors.
- **Generated text can include invented anecdotes.** The number check catches numbers, not stories, so read before approving.
- **SEO length:** the asset often lands just under 700 words. The check shows it; fix it with Edit or Regenerate.
- No mobile nav below the `lg` breakpoint (1024px).
- **Test stakeholder email:** one report email was sent to `STAKEHOLDER_EMAIL_TO` while verifying Stage 6.
- **Video has no voiceover audio.** There's no free text-to-speech in the stack, so the voiceover text runs as on-screen captions. The storyboard's "visual" notes (for example "founder on camera") are shooting directions, not rendered footage.
- **The MP4 isn't uploaded anywhere.** It's rendered on the laptop into `out/` (gitignored). Upload it to YouTube Shorts or Instagram Reels by hand. Buffer still gets the cover image as an Instagram Story (Buffer needs a hosted video URL for a Reel).
- **The first render downloads Remotion's headless Chrome** (about 140 MB, once per laptop) and takes a few minutes; later renders take about 30s.

## Assumptions made
- **Video design:** text-on-brand motion graphics rather than stock footage; nothing in the video is added beyond the asset's own storyboard text. The video previews any short-video asset, approved or not; the asset's checks (for example "Unverified claim") still apply on its card.
- **`npm run video`** renders the newest short-video asset with a storyboard, or `npm run video -- <asset id>` for a specific one (the card shows the exact command). It writes `out/props.json` and runs the pack's command, `npx remotion render remotion/index.ts ShortVideo out/short-<id>.mp4 --props=./out/props.json`.
- **Reports use no AI.** "What we learned" lines are computed in code from the same numbers (best and worst lead rate, cheapest and dearest cost per SQL, best ICP segment) plus the rules that fired. "Next steps" shows the stored Next move for that view, or "Not enough data yet".
- **Report period:** from/to are IST calendar days; the default is the last 90 days. Cost-benefit compares the monthly benchmark cost with the period's leads and SQLs scaled to 30 days (× 30 ÷ days).
- **Sample history** (the 540 history rows) is included only when no single campaign is picked, because it isn't tied to a campaign.
- **Marketing-team audience** gets channel-level KPIs (clicks, CTR, leads, lead rate) and an extra "Top tracking links" slide; Shubham gets leads, SQLs, pipeline and cost per SQL.
- **The deck is always light,** even in dark mode, so prints, PDFs and the projector match.
- **.pptx is built on the server:** pptxgenjs doesn't bundle for the browser.
- **`reports` rows** are written when a report is emailed (config + Gmail message id), not on every view.
- **Email-reply dedupe** is stored in `app_state` as `email_msg:<messageId>`; the `leads` table has no message-id column. A reply whose `Ref:` code isn't in `links` is acknowledged and skipped.
- **Live funnel:** posts are published, scheduled or sent assets; clicks come from `clicks`; leads, SQLs and customers come from `leads` (stage from HubSpot). Revenue = customers × $1,188. Live impressions only come from Buffer stats, so they're 0 until a post is sent.
- **Sample assets:** the sample campaign's assets count as sample, even though `assets` has no origin column.
- **Next move:** stored per view (Live / Sample / All) and per campaign in `app_state`. It's computed only when someone clicks; the 60-second refresh doesn't spend AI calls.
- **Cost-benefit rule:** fires when the most expensive channel's cost per SQL is at least 2× the cheapest one's.
- **Rule order:** Messaging, then Value prop, then Channel, then ICP ("cheapest first").
- **"Leads that never activate":** 5 or more leads in a channel and none at SQL.
- **The 60-second refresh runs the full sync** (throttled server-side to once a minute), so the sync time visibly updates in the demo. The Apps Script still runs it every 15 minutes when no one has the app open.
- **Lead scoring prompt:** prompts.md has none, so `lib/leads.ts` uses a short prompt built on icp.md only: persona A–E, an ICP score from 0–100, and a reason. Little information means a low score; it doesn't guess company size.
- **channel_costs stay on Clear:** they're benchmark estimates with sources, and the table has no `origin` column. Load rewrites them.
- **Sample campaign** is tracked in `app_state.sample_campaign` (campaigns have no `origin` column). Its link codes are fixed (`smp0m`, `smp0i`, …).
- **Sample leads' channel mix:** comments and DMs follow LinkedIn's and X's share of history leads. X has 0 sample leads, so all of them land on LinkedIn.
- **Lead form honeypot:** a hidden `website` field; bots that fill it are rejected.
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
All stages (0–7) are built. What's left is up to you:
1. **Install the Gmail reply script** (5 minutes, in the Gmail account the app sends from):
   1. Open https://script.google.com and choose **New project**. Delete the sample code, then paste in all of `scripts/apps-script.gs`.
   2. Click the **gear icon (Project Settings)**, scroll to **Script properties**, then **Add script property** twice:
      - `APP_URL` = `https://sbl-content.vercel.app`
      - `SYNC_SECRET` = the `SYNC_SECRET` value from your `.env.local`
   3. Back in the editor, pick `syncReplies` in the function menu, click **Run**, and approve the Gmail permission prompt. Google warns the app is unverified: click **Advanced**, then **Go to project**.
   4. Click the **clock icon (Triggers)**, then **Add trigger**: function `syncReplies`, **Time-driven**, **Minutes timer**, **Every 15 minutes**. Save.
2. **Test it:** from a different email account, reply to the "Programming LinkedIn Messages" newsletter in your inbox, and keep the "Ref: SBL-…" line in the quoted text. Run `syncReplies` again. The reply appears on `/leads` under Email reply, with a HubSpot deal.
3. **Render the demo video before 6pm:** in the project folder, run `npm run video` and open the MP4 it names in `out/`.
4. **Rehearse the demo** (ACCEPTANCE.md "Demo script"). To ask for a full check, paste into Claude Code:
   > Read CLAUDE.md, ACCEPTANCE.md and HANDOFF.md. Stages 0–7 are done on https://sbl-content.vercel.app. Walk the demo script on the live URL and fix anything that breaks.

## Setup on a new laptop
```
git clone https://github.com/yashvigadawork-prog/sbl-content.git
cd sbl-content && npm install
cp .env.example .env.local   # fill values (ask Yashvi privately)
node --env-file=.env.local scripts/run-schema.mjs   # safe to re-run
npm run dev                   # http://localhost:3000
npm run video                 # optional: renders the newest short video to out/*.mp4
```
- **Env var names:** DATABASE_URL, NEXT_PUBLIC_BASE_URL, GEMINI_API_KEY, GEMINI_MODEL, GROQ_API_KEY, GROQ_MODEL, BUFFER_API_KEY, GMAIL_USER, GMAIL_APP_PASSWORD, TEST_EMAIL_TO, STAKEHOLDER_EMAIL_TO, HUBSPOT_TOKEN, SYNC_SECRET, and optionally BLUESKY_HANDLE, BLUESKY_APP_PASSWORD, POLLINATIONS_TOKEN.
- **Self-checks:** `node --experimental-strip-types scripts/check-checks.ts` and `scripts/check-scoring.ts`.
- **Deployed URL:** https://sbl-content.vercel.app (Vercel project `sbl-content`; every push to `main` deploys).
- **Vercel env vars:** Project → Settings → Environment Variables. Paste the whole `.env.local` into the Key box; it splits into rows by itself.

## Files changed (Stages 1–7)
- **Stage 1:** `app/api/{ideas,analyse,plan,campaigns/[id]}`, `app/campaigns/**`, `components/{create,plan}`, `lib/{personas,http,extract,trends,scoring,verbatim,queries,ui-options,api-client}.ts`.
- **Stage 2:**
  - Routes: `app/api/{generate,assets/[id],assets/approve-all,og/[template],media/image,media/p/[file]}`, `app/campaigns/[id]/content/page.tsx`.
  - Components: `components/content/{ContentBoard,previews}.tsx`.
  - Lib: `lib/{assets,approve,checks,email,pollinations}.ts`.
- **Stage 3:** `app/r/[code]/route.ts`, `app/api/schedule/route.ts`, `app/api/email/send/route.ts`, `app/campaigns/[id]/calendar/page.tsx`, `components/calendar/CalendarBoard.tsx`, `lib/buffer.ts`. Also `lib/integrations.ts` (Groq shows optional).
- **Stage 4:** `middleware.ts`, `app/l/[campaignId]/page.tsx`, `app/api/{leads,hubspot/sync,seed-sample}`, `app/leads/page.tsx`, `components/leads/{LeadForm,LeadsBoard,SampleDataControl}.tsx`, `lib/{hubspot,leads}.ts`, `lib/sample/seed.ts`. Also `components/shell/AppShell.tsx` (public pages skip the shell) and `app/campaigns/[id]/plan/page.tsx` (Live filter).
- **Stage 5:** `lib/{metrics,recommend,sync}.ts`, `lib/buffer.ts` (`postStats`), `lib/leads.ts` (`createLiveLead`), `app/api/{sync,ingest/email,recommend}`, `app/actions/sync.ts`, `app/dashboard/page.tsx`, `app/campaigns/[id]/results/page.tsx`, `components/measure/{NextMove,ChannelBars,CostBenefit,AutoRefresh}.tsx`. Also `AppShell` (auto refresh), `api/hubspot/sync` (now runs the full sync) and `api/schedule` (unschedule clears stats).
- **Stage 6:** `app/reports/page.tsx`, `app/api/report/{email,pptx}/route.ts`, `components/report/{Builder,Deck,Slides}.tsx`, `lib/report/{config,data,slides,pptx,email}.ts`, `lib/mail.ts` (shared Gmail sender; `api/email/send` now uses it), `lib/metrics.ts` (date range + campaign filter). Also `components/shell/{Sidebar,TopBar}.tsx` (hidden when printing) and `package.json` (pptxgenjs).
- **Stage 7:** `remotion/{ShortVideo.tsx,Root.tsx,index.ts}`, `components/content/VideoPlayer.tsx`, `components/content/previews.tsx` (Player in the Short video card), `scripts/render-video.mjs`, `package.json` (`remotion`, `@remotion/player`, `@remotion/google-fonts`, `@remotion/cli`; `npm run video`).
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
- **Leads demo:**
  1. Open `/l/<campaign id>?code=<code>` on a phone, or show the form, and submit.
  2. Open `/leads`: the row appears with its persona and ICP score.
  3. Open the drawer, then "Open the deal in HubSpot".
  4. Flip Live / Sample / All in the top bar and watch the counts change.
- **Measure demo:**
  1. Open the Dashboard on All and click "Get the next move" (about 10s). Point at the "Rule fired" and "Dial changed" lines.
  2. Flip to Live: "Not enough data yet". Flip back.
  3. Hover the Cost-benefit columns for the formulas, and change the hourly rate to show the costs recalculate.
  4. Open a campaign's Results and scan a QR code with a phone: the click shows on the next refresh, within 60s.
- **Report demo:**
  1. Open Reports on All. Use ← → to walk the deck, or click Present for full screen.
  2. Untick Cost-benefit: that slide disappears. Switch to Marketing team: the KPIs change and the Top links slide appears.
  3. Print / save as PDF (choose "Save as PDF"; margins are already none) and Download .pptx; open both.
  4. Open the "Stakeholder email" tab to preview, then Email stakeholders and show it in the stakeholder inbox.
- **Video demo:**
  1. On Content, scroll to the Short video card and press play on the phone preview: the storyboard plays with captions.
  2. Then play the rendered MP4 from `out/` (render it before the demo with `npm run video`) to show the 1080×1920 file is real.
