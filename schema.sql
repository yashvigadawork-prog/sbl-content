create extension if not exists pgcrypto;

create table if not exists campaigns (
  id uuid primary key default gen_random_uuid(),
  title text, source_url text, source_text text, source_kind text default 'original', -- original | inspired
  persona text, objective text,
  effort_tier text default 'standard' check (effort_tier in ('lean','standard','aggressive')),
  analysis jsonb, created_at timestamptz default now()
);

create table if not exists ideas (                       -- "inspired content" from the trends generator
  id uuid primary key default gen_random_uuid(),
  title text, angle text, why_now text, sources jsonb, persona text,
  created_at timestamptz default now()
);

create table if not exists channel_scores (              -- the channel planner's output, one row per channel
  id bigserial primary key,
  campaign_id uuid references campaigns(id) on delete cascade,
  channel text,
  icp_fit int, historic_roi int, industry_gap int, trend int, competitor int, cost int,  -- each 0-100
  total int, tier text check (tier in ('primary','secondary','experimental')),
  reason text
);

create table if not exists assets (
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

create table if not exists links (
  code text primary key,
  asset_id uuid references assets(id) on delete cascade,
  campaign_id uuid, channel text, position text, destination_url text, utm jsonb,
  created_at timestamptz default now()
);

create table if not exists clicks (
  id bigserial primary key, code text references links(code), channel text,
  user_agent text, referrer text, origin text default 'live' check (origin in ('live','sample')),
  created_at timestamptz default now()
);

create table if not exists leads (
  id bigserial primary key,
  campaign_id uuid, asset_id uuid, code text, channel text,
  source_type text check (source_type in ('form','comment','dm','email_reply')),
  name text, email text, company text, message text, persona text, icp_score int,
  hubspot_contact_id text, hubspot_deal_id text, stage text default 'new',
  origin text default 'live' check (origin in ('live','sample')),
  created_at timestamptz default now()
);

create table if not exists channel_history (            -- historic ROI, SAMPLE data only
  id bigserial primary key, day date, channel text,
  posts int, impressions int, clicks int, leads int, sqls int, customers int, revenue_usd numeric,
  origin text default 'sample'
);

create table if not exists channel_costs (              -- monthly cost model per channel, benchmark-based
  channel text primary key,
  ads_usd numeric, tools_usd numeric, team_hours numeric, hourly_rate_usd numeric,
  source_note text                        -- which benchmark the estimate came from
);

create table if not exists reports (
  id uuid primary key default gen_random_uuid(),
  config jsonb, created_at timestamptz default now()
);

-- Not in CONTRACT.md: small key/value store for the last sync time and cached Buffer org/channel IDs
-- (INTEGRATIONS.md §1 asks to cache them "in memory or the DB"). Logged in HANDOFF.md.
create table if not exists app_state (
  key text primary key, value jsonb, updated_at timestamptz default now()
);
