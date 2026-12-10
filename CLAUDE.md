# Quest 4: Content Distribution Engine for SBL.so

An internal GTM tool for SBL.so's marketing team and its founder, Shubham. It turns one piece of content into a multi-channel plan, ready-to-post assets, scheduled distribution, tracked leads in a CRM, and channel ROI reporting.

Read every pack file in the order given in **START_HERE.md**. DECISIONS.md has the highest authority. Summary:
- `company.md`: SBL.so facts, voice, content audit, diagnosis.
- `icp.md`: personas, awareness stages, email segments, words to use and avoid.
- `prompts.md`: the exact LLM prompts (A analyse, B generate, C recommend, D channel planner, E ideas).
- `CONTRACT.md`: schema, routes, env vars (one builder now; ignore the A/B ownership).
- `DECISIONS.md`, `INTEGRATIONS.md`, `DESIGN_SPEC.md`, `SAMPLE_DATA_SPEC.md`, `ACCEPTANCE.md`, `PROMPT.md`.

## The flow
0. **Input:** paste content or a URL, **or** click "Inspire me" to get 5 ideas from live trend sources.
1. **Channel planner:** score each channel on six factors:
   - ICP fit
   - historic ROI (sample data)
   - industry gap: topics the industry and competitors under-cover compared with demand
   - trend
   - competitor activity
   - cost

   The total sets the tier: primary, secondary or experimental. The effort level then decides which tiers you get: **Lean** = primary only, **Standard** = primary + secondary, **Aggressive** = all three. Show the score breakdown and a one-line reason for each channel.
2. **Content planner + creation:** write each asset in that channel's native format, with an edit / regenerate loop.
3. **Approval → schedule / send:** social posts go through Buffer; emails go out through Gmail.
4. **Tracking:**
   - content analytics: clicks per link, plus Buffer post stats where its API provides them;
   - inbound leads: forms, email replies, comments and DMs → HubSpot → stage tracking → leads by channel → cost-benefit per channel.
5. **Outputs:** next steps and recommendations; a customisable report deck; a stakeholder email.

## The six outputs
| Output | Contents |
|---|---|
| Email | newsletter issue + 3-email trial nurture (days 1/3/5) + SDR follow-up snippets |
| LinkedIn post | hook, body, link in first comment, hashtags, image + alt text |
| X thread | 4–7 posts, each ≤280 characters, image + alt text |
| SEO blog + AEO block | title, meta description, H2 outline and body, a 5-question FAQ, and FAQPage JSON-LD |
| Short video (Shorts/Reels) | script, scene-by-scene storyboard, on-screen text, captions, rendered MP4 (stretch) |
| Paid ads | 3 variants (headline, primary text, CTA), each mapped to a persona |

**Every social asset ships "ready to post":**
- caption
- 3–5 relevant hashtags (none on email or blog)
- alt text for every image
- first comment where the platform suits it
- suggested posting time and why
- character counts checked in code
- a tracking link

## Hard rules (the brief and the judges check these)
- **No invented numbers.** UI metrics come from our tables.
  - Every row has `origin` set to `live` or `sample`. Sample data always shows a "Sample" badge, and the dashboards have a Live / Sample / All switch.
  - Costs are labelled "benchmark estimate" and name their source.
- **Facts come from the source.** After generation, code checks that every number in an asset appears in the source or is marked [Checked] in company.md; anything else is flagged "Unverified claim".
- **Nothing goes out without approval.** Social posts go only to our dummy accounts through Buffer. Emails go only to our own inboxes.
- **Rights and spam:** every asset links back to the original; every email has an unsubscribe line.
- **API limits are stated openly in the UI.** For example: "Comments and DMs: LinkedIn, X and Instagram don't offer free read access, so this panel uses sample data. Live form and email-reply leads are real."

## Stack (all free)
- **App:** Next.js 15 (App Router) + TypeScript + Tailwind on Vercel Hobby. Neon Postgres via `@neondatabase/serverless`.
- **LLM:** Gemini free tier via `@google/genai` (`GEMINI_MODEL`).
  - On a 429 response, wait 10s, retry once, then fall back to Groq (`GROQ_MODEL`).
  - Validate every response with zod; on failure, retry once with the error appended.
  - Keep calls few: analyse 1, plan 1, generate 1–2, ideas 1.
- **URL input:** `@mozilla/readability` + `linkedom`.
- **Trend sources (step 0 and the planner's trend score):**
  - Hacker News Algolia API (free, no key)
  - competitor blog RSS where it exists
  - optional Bluesky search (needs an app password)
  - Label each idea with its source links.
- **Images:**
  - `@vercel/og` for branded text graphics: quote cards, carousel slides, ad creatives. Crisp text, on-brand, free.
  - Pollinations (`image.pollinations.ai/prompt/...`) for illustrative images. Anonymous use is rate-limited and may add a watermark; a free token removes both.
  - Every image gets alt text.
- **Video (stretch goal):** Remotion. Its free licence covers teams of up to 3 people.
  - In the app: Remotion `<Player>` preview built from the storyboard.
  - For the demo: render the MP4 locally with `npx remotion render`, rather than on Vercel.
- **Scheduling:** Buffer API.
  - Free plan: 1 key, 3 channels. Connect LinkedIn, X and Instagram dummy accounts.
  - The key comes from publish.buffer.com/settings/api. It's a GraphQL API at `api.buffer.com`.
  - **Read the Buffer developer docs for the exact mutations; don't guess them.**
  - Buffer's API doesn't read or reply to comments.
- **Email:** `nodemailer` with Gmail SMTP and an app password.
- **CRM:** HubSpot free with a private app token (CRM v3 contacts and deals).
- **Email replies:** a Google Apps Script time trigger runs every 15 min. It reads replies in Gmail, posts them to `/api/ingest/email`, then calls `/api/sync`.
  - Vercel Hobby cron runs only once a day, so don't use it for this.
  - Dashboards also re-fetch every 60s while open.
- **Deck:** a slide-style report page in the app (print to PDF), plus a `.pptx` export with `pptxgenjs`.

## Design
**DESIGN_SPEC.md is the source of truth** (MECE navigation, colour code, light/dark, motion, screen layouts). Use the `/frontend-design` skill for every screen. It must look like a premium internal GTM tool, not a template.
- Person A sets the design tokens and the shared components in the first 20 minutes.
- Person B reuses them without restyling.
- The demo flow has to read clearly on a projector.

## Coding notes
- Prompts live in `/lib/prompts.ts` as typed functions; copy the text from prompts.md.
- Load company.md and icp.md at build time and pass them into every prompt.
- Show a loading state for each pipeline step so the demo is easy to follow.
- Never commit `.env.local`.
