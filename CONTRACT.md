# CONTRACT.md: schema, routes and env vars

> **Update:** one person is building this now (see PROMPT.md). Ignore the A/B ownership and the merge plan; the schema, routes and env vars still apply. Handover to a partner happens through HANDOFF.md, pushed after every stage.

(Original A/B notes below, kept for reference.)

Both Claude Code sessions read this file. Both halves join up through this contract, not through each other's code.
- Same GitHub repo.
- Same Neon database (one shared `DATABASE_URL`).
- The same tables and routes, as defined below.

Rule: **you only edit files you own.** If you need a change to a shared file, tell the other person; the owner makes it.

---

## 1. Who owns what

| Area | Owner |
|---|---|
| Skeleton, design system, app shell, shared components (`/components/ui/*`), `lib/db.ts`, `lib/links.ts`, `schema.sql`, `types.ts` | **A** (first 20 min, then frozen) |
| Steps 0–3: ideas, analyse, channel planner, content generation, creatives (images, video), edit loop, approval, calendar, Buffer scheduling, Gmail sending | **A** |
| Step 4 and reports: tracking redirect, lead form, email-reply ingest, HubSpot sync, Buffer analytics pull, sample data, dashboards, cost-benefit, recommendations, deck builder, stakeholder email | **B** |

### Folders

```
A owns:  app/(create)/**  app/api/ideas  app/api/analyse  app/api/plan  app/api/generate
         app/api/assets/**  app/api/media/**  app/api/og/**  app/api/schedule  app/api/email/send
         lib/ai/**  lib/prompts.ts  lib/buffer.ts  lib/mail.ts  lib/checks.ts  remotion/**
         components/ui/**  components/theme/**  lib/motion.ts  app/styleguide  lib/db.ts  lib/links.ts  types.ts  schema.sql
B owns:  app/(results)/**  app/r/[code]  app/l/[campaignId]  app/api/leads  app/api/ingest/**
         app/api/sync  app/api/hubspot/**  app/api/seed-sample  app/api/metrics/**
         app/api/recommend  app/api/report/**  lib/hubspot.ts  lib/metrics.ts  lib/sample/**
         lib/report/**  scripts/apps-script.gs
```

---

## 2. Database (`schema.sql`, A writes it in the first 20 min)

```sql
create extension if not exists pgcrypto;

create table campaigns (
  id uuid primary key default gen_random_uuid(),
  title text, source_url text, source_text text, source_kind text default 'original', -- original | inspired
  persona text, objective text,
  effort_tier text default 'standard' check (effort_tier in ('lean','standard','aggressive')),
  analysis jsonb, created_at timestamptz default now()
);

create table ideas (                       -- "inspired content" from the trends generator
  id uuid primary key default gen_random_uuid(),
  title text, angle text, why_now text, sources jsonb, persona text,
  created_at timestamptz default now()
);

create table channel_scores (              -- the channel planner's output, one row per channel
  id bigserial primary key,
  campaign_id uuid references campaigns(id) on delete cascade,
  channel text,
  icp_fit int, historic_roi int, industry_gap int, trend int, competitor int, cost int,  -- each 0-100
  total int, tier text check (tier in ('primary','secondary','experimental')),
  reason text
);

create table assets (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid references campaigns(id) on delete cascade,
  channel text check (channel in ('email_newsletter','email_nurture_1','email_nurture_2','email_nurture_3',
    'email_sdr','linkedin','x_thread','seo_blog_aeo','short_video','paid_ads')),
  title text, hook text, body text, cta text,
  subject_lines jsonb, preview_text text,          -- emails
  caption text, hashtags jsonb, alt_text text, first_comment text, best_time text,
  media jsonb default '[]',                        -- [{type:'image'|'video', url, alt}]
  meta jsonb default '{}',                         -- channel-specific extras (ad variants, FAQ schema, video storyboard)
  checks jsonb default '[]', unverified_claims jsonb default '[]',
  status text default 'draft' check (status in ('draft','approved','rejected','scheduled','sent','published')),
  scheduled_for timestamptz, buffer_post_id text, sent_at timestamptz,
  created_at timestamptz default now()
);

create table links (
  code text primary key,
  asset_id uuid references assets(id) on delete cascade,
  campaign_id uuid, channel text, position text, destination_url text, utm jsonb,
  created_at timestamptz default now()
);

create table clicks (
  id bigserial primary key, code text references links(code), channel text,
  user_agent text, referrer text, origin text default 'live' check (origin in ('live','sample')),
  created_at timestamptz default now()
);

create table leads (
  id bigserial primary key,
  campaign_id uuid, asset_id uuid, code text, channel text,
  source_type text check (source_type in ('form','comment','dm','email_reply')),
  name text, email text, company text, message text, persona text, icp_score int,
  hubspot_contact_id text, hubspot_deal_id text, stage text default 'new',
  origin text default 'live' check (origin in ('live','sample')),
  created_at timestamptz default now()
);

create table channel_history (            -- historic ROI, SAMPLE data only
  id bigserial primary key, day date, channel text,
  posts int, impressions int, clicks int, leads int, sqls int, customers int, revenue_usd numeric,
  origin text default 'sample'
);

create table channel_costs (              -- monthly cost model per channel, benchmark-based
  channel text primary key,
  ads_usd numeric, tools_usd numeric, team_hours numeric, hourly_rate_usd numeric,
  source_note text                        -- which benchmark the estimate came from
);

create table reports (
  id uuid primary key default gen_random_uuid(),
  config jsonb, created_at timestamptz default now()
);
```

---

## 3. Shared helpers (A writes them in the first 20 min)

- `lib/db.ts`: `sql` tagged template from `@neondatabase/serverless`.
- `lib/links.ts`: `createLink({assetId, campaignId, channel, position, destinationUrl}) → {code, url}`. The URL is `${NEXT_PUBLIC_BASE_URL}/r/${code}`. **A calls it** when an asset is approved; **B's** `/r/[code]` route reads it.
- `types.ts`: TypeScript types for every table above, plus `Channel`, `Tier`, `Origin`.
- `components/ui/*`: `AppShell`, `Card`, `Button`, `Badge` (variants include `live` and `sample`), `Tabs`, `Stat`, `EmptyState`. B uses these and doesn't restyle them.

---

## 4. Routes

### A
| Route | Does |
|---|---|
| `POST /api/ideas` | trends generator: pulls live sources and returns 5 ideas; saves them to `ideas` |
| `POST /api/analyse` | prompt A; saves `campaigns.analysis` |
| `POST /api/plan` | channel planner: scores channels, assigns tiers, saves `channel_scores` |
| `POST /api/generate` | writes every asset for the chosen tier; runs `lib/checks.ts` |
| `PATCH /api/assets/[id]` | edit, approve, reject; regenerate one asset with feedback |
| `POST /api/media/image` | image for an asset (see stack) |
| `GET /api/og` | branded text graphics (quote cards, carousel slides) via `@vercel/og` |
| `POST /api/schedule` | sends approved social assets to Buffer; stores `buffer_post_id` and `scheduled_for` |
| `POST /api/email/send` | sends an approved email through Gmail SMTP; sets `sent_at` |

### B
| Route | Does |
|---|---|
| `GET /r/[code]` | logs a click, then redirects with UTMs |
| `/l/[campaignId]` | lead form → `leads` (`source_type='form'`) → HubSpot |
| `POST /api/ingest/email` | Apps Script posts new email replies here (header `x-sync-secret`) |
| `POST /api/sync` | called every 15 min by the Apps Script timer: pulls HubSpot deal stages and Buffer post stats, and (optionally) Bluesky replies |
| `POST /api/seed-sample` | fills `channel_history`, `channel_costs`, plus sample clicks and leads (`origin='sample'`) |
| `GET /api/metrics/*` | numbers for the dashboards, filterable by `origin` |
| `POST /api/recommend` | next steps (rules in code, then prompt C wording) |
| `POST /api/report` | builds the deck from the chosen sections |
| `POST /api/report/email` | sends the stakeholder email (uses A's `lib/mail.ts`) |

### Pages
- **A:** `/` (new campaign, or "Inspire me"), `/campaigns/[id]/plan`, `/campaigns/[id]/content`, `/campaigns/[id]/calendar`
- **B:** `/campaigns/[id]/results`, `/dashboard`, `/leads`, `/reports`

Navigation (in A's `AppShell`): New · Campaigns · Dashboard · Leads · Reports.

---

## 5. Env vars (shared `.env.local`, never committed; add them in Vercel too)

```
DATABASE_URL=
NEXT_PUBLIC_BASE_URL=
GEMINI_API_KEY=            GEMINI_MODEL=gemini-2.5-flash
GROQ_API_KEY=              GROQ_MODEL=openai/gpt-oss-120b
BUFFER_API_KEY=
GMAIL_USER=                GMAIL_APP_PASSWORD=          TEST_EMAIL_TO=     STAKEHOLDER_EMAIL_TO=
HUBSPOT_TOKEN=
SYNC_SECRET=
BLUESKY_HANDLE=            BLUESKY_APP_PASSWORD=        (optional)
POLLINATIONS_TOKEN=        (optional; removes the watermark and anonymous rate limit)
```

---

## 6. Merge plan

1. A creates the repo, pushes the skeleton (schema, helpers, shell, design tokens) and runs `schema.sql` on Neon. **Target: 20 minutes.**
2. B clones and works on branch `b-track` from then on. A works on `main`.
3. **Checkpoint merge** at the agreed time. B commits and pushes `b-track`. In A's Claude Code: "Merge origin/b-track into main, resolve conflicts keeping both sides' features, run `npm run build`, fix errors, push, deploy to Vercel."
4. **Final merge** 30 minutes before the demo, the same way. After that, only fixes.
