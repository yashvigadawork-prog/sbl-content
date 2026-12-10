# INTEGRATIONS.md: exact specs for every external service

Checked against official docs on 10 Dec 2026 where marked [Docs]. If a call fails differently from this, read the linked docs page, then note the difference in HANDOFF.md.

## 1. Buffer (social scheduling) [Docs: developers.buffer.com]
- **Endpoint:** `POST https://api.buffer.com`. GraphQL. Headers: `Content-Type: application/json`, `Authorization: Bearer ${BUFFER_API_KEY}`.
- **Free plan:** 1 API key, 3 channels, about 3,000 requests per 30 days. Cache organization and channel IDs in memory or the DB; don't re-query on every render.
- **Get the organization:**
```graphql
query GetOrganizations { account { organizations { id name ownerEmail } } }
```
- **Get the channels:**
```graphql
query GetChannels { channels(input: { organizationId: "ORG_ID" }) { id name displayName service avatar isQueuePaused } }
```
Map `service` to our channel key (linkedin, twitter → x, instagram). Show the connected channels on the Integrations page.
- **Schedule a text post (LinkedIn), with the link in the first comment:**
```graphql
mutation { createPost(input: {
  text: "..."
  channelId: "CH_ID"
  schedulingType: automatic
  mode: customScheduled
  dueAt: "2026-12-11T04:30:00.000Z"
  metadata: { linkedin: { firstComment: "Full guide: https://.../r/abc123" } }
}) { ... on PostActionSuccess { post { id text } } ... on MutationError { message } } }
```
  - `mode`: `customScheduled` (needs `dueAt`, ISO 8601 UTC) or `addToQueue`.
  - LinkedIn `linkAttachment` can't be combined with non-empty `assets`. We use `firstComment` for links, so don't send `linkAttachment`.
- **X thread:** `metadata: { twitter: { thread: [ { text: "post 1" }, { text: "post 2" } ] } }`. Every post, including the first, goes in `thread`, and the top-level `text` must equal the first item's text.
- **Images:**
  1. Upload by URL: `POST https://uploads.buffer.com/uploads/url`, headers `Authorization: Bearer …`, `Content-Type: application/json`, `Prefer: wait=10`. Body: `{"url":"<public direct image URL>","metadata":{"name":"card.png","organizationId":"ORG_ID"}}`.
     - Response `200` gives the asset `id`.
     - Response `202` gives `status: processing`. Poll the `assets` query until `ready`.
  2. Attach the asset: `assets: [{ image: { id: "ASSET_ID" } }]`.
  - The image URL must be public, a direct file link, and end in `.png`, `.jpg` or `.webp`; images are limited to 10 MB.
  - **Implication:** our `/api/og` and Pollinations images must be reachable on the deployed Vercel URL (not localhost) with a file extension. Serve them via a route like `/api/og/card.png?...`, or store a copy in a public route.
  - If you get a `422`, download the image and use the tus file upload (`POST https://uploads.buffer.com/uploads`, `Tus-Resumable: 1.0.0`; see the Hosting Media guide).
- **Instagram:** `metadata: { instagram: { type: <PostType>, shouldShareToFeed: true, firstComment: "..." } }`.
  - Both `type` and `shouldShareToFeed` are required. Check the exact `PostType` enum values at developers.buffer.com/types/PostType.html (expected: post / story / reel).
  - Instagram personal profiles accept only `schedulingType: notification`. Use a professional account.
- **Post metrics:**
```graphql
query { post(input: { id: "POST_ID" }) { id channelId metrics { type name value unit } metricsUpdatedAt } }
```
  - Docs note: available for personal workflows using a personal API key, which is our case.
  - The list of metric types isn't published, so show whatever comes back and store it in `assets.meta.buffer_metrics`.
- **Buffer can't** read or reply to comments, or read DMs. Say so in the UI.
- **Errors:** always surface `MutationError.message` in the UI. Set `scheduled` only on `PostActionSuccess`.

## 2. HubSpot (CRM, free plan)
- **Auth:** private app token, `Authorization: Bearer ${HUBSPOT_TOKEN}`. Base URL `https://api.hubapi.com`. Free-plan limit is about 100 requests per 10 seconds.
- **Scopes:** `crm.objects.contacts.read`, `crm.objects.contacts.write`, `crm.objects.deals.read`, `crm.objects.deals.write`, `crm.schemas.deals.read`.
- **Find a contact by email:** `POST /crm/v3/objects/contacts/search` with body `{"filterGroups":[{"filters":[{"propertyName":"email","operator":"EQ","value":"x@y.com"}]}],"properties":["email","firstname","lastname","company"]}`.
- **Create a contact:** `POST /crm/v3/objects/contacts`, body `{"properties":{"email","firstname","lastname","company","lifecyclestage":"lead"}}`. If one exists, `PATCH /crm/v3/objects/contacts/{id}`.
- **Create a deal associated with the contact:** `POST /crm/v3/objects/deals`
```json
{"properties":{"dealname":"SBL.so | <channel> | <name or email>","pipeline":"default","dealstage":"appointmentscheduled",
  "description":"Source: <source_type> via <channel>. Campaign: <title>. Persona: <persona>. ICP score: <n>."},
 "associations":[{"to":{"id":"<contactId>"},"types":[{"associationCategory":"HUBSPOT_DEFINED","associationTypeId":3}]}]}
```
  - `associationTypeId` 3 = deal → contact.
  - **Don't create custom properties.** Channel and source go into `dealname` and `description`, so nothing breaks on the free plan.
- **Stage sync:** `GET /crm/v3/objects/deals/{id}?properties=dealstage,amount`.
  - Default pipeline stage IDs: `appointmentscheduled`, `qualifiedtobuy`, `presentationscheduled`, `decisionmakerboughtin`, `contractsent`, `closedwon`, `closedlost`.
  - Get the real labels from `GET /crm/v3/pipelines/deals`, cache them, and show the labels.
- **Map stages to our funnel:** `appointmentscheduled` = Lead; `qualifiedtobuy` and later = SQL; `closedwon` = Customer.
- **Deal link in the UI:** `https://app.hubspot.com/contacts/<portalId>/record/0-3/<dealId>`. Get `portalId` once from `GET /account-info/v3/details`.

## 3. Gmail sending (nodemailer)
```ts
nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true,
  auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD } })
```
- **From:** `"Shubham at SBL.so (demo)" <${GMAIL_USER}>`.
- **To:** only `GMAIL_USER`, `TEST_EMAIL_TO` or `STAKEHOLDER_EMAIL_TO`.
- Send both `html` and `text` versions. Add the header `X-SBL-Ref: SBL-<code>` and a footer line `Ref: SBL-<code> · Unsubscribe`.
- The subject is the chosen subject line. Gmail limits a personal account to about 500 sends a day, which is far more than we need.

## 4. Gmail reply reading: Google Apps Script
The ready-made file is `scripts/apps-script.gs`. Setup steps are at the top of that file.
- It runs every 15 minutes under the Gmail account's own permissions. No Google Cloud project or OAuth app is needed.
- It searches `newer_than:2d "Ref: SBL-"`, skips messages sent by the account itself, and POSTs each new reply to `${APP_URL}/api/ingest/email` with header `x-sync-secret`.
- It then calls `${APP_URL}/api/sync`.
- **`/api/ingest/email` body:** `{messageId, threadId, from, name, subject, snippet, date, ref}`.
  - Dedupe on `messageId`.
  - `ref` = `SBL-<code>` → look up `links` to get the asset, channel and campaign.

## 5. Gemini and Groq (LLM)
- **Gemini:** `@google/genai`, `new GoogleGenAI({ apiKey })`.
  - Call `ai.models.generateContent({ model: process.env.GEMINI_MODEL, contents, config: { responseMimeType: 'application/json', temperature: 0.7 } })`.
  - Parse JSON, then validate with zod.
- **Free-tier rate limits are low.** Queue calls one after another (no parallel LLM calls). On a 429: wait 10s, retry once, then use Groq.
- **Groq:** OpenAI-compatible `POST https://api.groq.com/openai/v1/chat/completions`, model `GROQ_MODEL`, `response_format: {type:'json_object'}`. Trim the source to 12,000 characters.
- **Call budget per campaign:** analyse 1, plan 1, generate 2 (emails; then social + SEO + video + ads), plus 1 per regenerate. Recommend 1, ideas 1.
- If both providers fail, show "AI is rate-limited, try again in a minute" with a retry button. Never fill the page with fake content.

## 6. Images
- **Branded graphics:** `@vercel/og` (`ImageResponse`) at `/api/og/[template].png?headline=...&sub=...&channel=...&theme=light|dark`.
  - Templates: `quote` (1200×1200), `carousel` (1080×1350, `?slide=n`), `ad` (1200×628), `cover` (1080×1920 for the video cover).
  - Uses the channel colours and the app fonts.
- **Illustrative images:** Pollinations, `https://image.pollinations.ai/prompt/<url-encoded prompt>?width=1200&height=1200&seed=<n>&model=flux`. If `POLLINATIONS_TOKEN` is set, add `&nologo=true&token=...`.
  - Anonymous use is limited to about 1 request every 15 seconds and may add a watermark. Generate one at a time.
  - Store the final URL in `assets.media`.
  - Prompts describe abstract or office imagery. Never real people, logos or brand marks.
- Every image gets `alt` text (from the LLM's `alt_text`, at most 125 characters).

## 7. Trend sources for "Inspire me" and the planner's trend score
- **Hacker News (free, no key):** `https://hn.algolia.com/api/v1/search_by_date?query=<kw>&tags=story&hitsPerPage=10`.
  - Keywords: "LinkedIn automation", "cold email", "AI SDR", "outbound sales", "LinkedIn outreach", "lead generation".
  - Keep the last 30 days.
- **Competitor blogs:** for each competitor in DECISIONS.md, try `<domain>/feed`, then `<domain>/rss.xml`, then `<domain>/blog/rss.xml`, with a 4-second timeout.
  - Use any feed that responds and silently skip the rest.
  - Show which ones worked on the Integrations page.
  - Domain guesses: heyreach.io, expandi.io, dripify.io, waalaxy.com, salesforge.ai, smartlead.ai, instantly.ai, artisan.co, 11x.ai, aisdr.com, gojiberry.ai. Treat these as guesses; a failure is fine.
- **Bluesky (optional):** `app.bsky.feed.searchPosts` with an app-password session.
- **Signal format:** `{title, url, source, date}`. Ideas must cite the URLs of the signals they used.
- **Trend score per channel:** the share of signals mentioning the content's key ideas, scaled 0–100; the LLM adjusts it with a reason. With no signals, score 50 with the reason "no signal".

## 8. Remotion (stretch)
- Packages: `remotion`, `@remotion/player`, `@remotion/cli`.
- Composition `ShortVideo` (1080×1920, 30fps, duration = sum of scene seconds). Props: the `storyboard` array plus brand colours.
- In-app preview with `<Player>`.
- Render locally: `npx remotion render remotion/index.ts ShortVideo out/short.mp4 --props=./out/props.json`.
- Free licence (team of 3 or fewer).

## 9. Bluesky (optional live comments)
- Login: `@atproto/api` `AtpAgent`, `login({identifier, password})`.
- Read replies to our posts with `app.bsky.notification.listNotifications` (filter on `reason` = reply or mention) and insert them as leads (`source_type='comment'`, origin live).
- Post only if the user asks.

## 10. Env var checklist (exact names)
```
DATABASE_URL, NEXT_PUBLIC_BASE_URL, GEMINI_API_KEY, GEMINI_MODEL, GROQ_API_KEY, GROQ_MODEL,
BUFFER_API_KEY, GMAIL_USER, GMAIL_APP_PASSWORD, TEST_EMAIL_TO, STAKEHOLDER_EMAIL_TO,
HUBSPOT_TOKEN, SYNC_SECRET, BLUESKY_HANDLE (opt), BLUESKY_APP_PASSWORD (opt), POLLINATIONS_TOKEN (opt)
```
The Integrations page shows each service as connected, missing or erroring, based on which env vars are present and a lightweight test call.
