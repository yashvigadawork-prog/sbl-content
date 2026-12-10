# SAMPLE_DATA_SPEC.md: exact rules for sample data

Sample data exists so the analytics, historic ROI, CRM and cost-benefit screens can be demonstrated. Rules:
- Every sample row has `origin='sample'`.
- Sample leads are never sent to HubSpot.
- Generation is deterministic: seeded random number generator (mulberry32, seed **42**).
- "Clear sample data" deletes only `origin='sample'` rows and the sample campaign.

## 1. Sample campaign
Create one campaign titled **"Sample: Safest LinkedIn outreach tool (demo data)"**:
- source_url `https://sbl.so/questions/safest-linkedin-outreach-tool-avoid-ban/`
- persona A, effort Standard
- one asset per generated channel, status `published`, with placeholder text marked "Sample asset"
- 2 links per asset (`main_cta`, `inline_1`)

All sample clicks and campaign-level sample leads attach to this campaign, never to a live campaign.

## 2. `channel_history`: 90 days ending yesterday (IST), one row per channel per day

**Volume model** (posting cadence based on company.md §4; outcomes are made up):

| channel | posts | impressions per post (or per day for ads) | visit rate (impressions → clicks) | lead rate (clicks → leads) | SQL rate (leads → SQL) | customer rate (SQL → customer) |
|---|---|---|---|---|---|---|
| email | 2/week (Tue, Thu) | 1,800 (opens) | 4.0% | 2.4% | 30% | 25% |
| linkedin | 4–5/week (Mon–Fri, skip one random day) | 2,500 | 0.9% | 1.5% | 18% | 15% |
| x | same days as LinkedIn | 150 | 1.0% | 1.0% | 10% | 10% |
| seo_blog_aeo | 1/day | 900 | 3.0% | 2.6% | 20% | 20% |
| short_video | 2/week (Wed, Sat) | 1,200 | 0.6% | 1.0% | 12% | 12% |
| paid_ads | runs daily (posts = 0) | 3,000/day | 0.6% | 0.9% | 15% | 12% |

**Generation:**
- Draw each stage as a binomial (or Poisson approximation) from the stage before, so the counts are whole numbers and consistent down the funnel.
- Multiply impressions by noise `exp(N(0, 0.25))`.
- **Trend over the 90 days** (linear multiplier on impressions, day 1 → day 90):
  - email 1.00 → 1.15
  - seo_blog_aeo 0.80 → 1.40 (compounding search)
  - linkedin 1.00 → 1.00
  - x 1.00 → 0.90
  - short_video 0.70 → 1.20
  - paid_ads 1.00 → 1.00
- **Revenue:** `revenue_usd = customers × 1,188`. This is an assumption: $99/month × 12 at the entry price in company.md. Label it as an assumption in the UI.

**Where the rates come from (show on hover as "benchmark reference"):**
- Visit → lead rates for SEO (2.6%), email (2.4%) and paid social (0.9%) follow Ruler Analytics' 2026 conversion benchmarks (as reported by Callbox).
- All other rates are our assumptions.

## 3. `channel_costs` (monthly, USD)
| channel | ads_usd | tools_usd | team_hours | source_note |
|---|---|---|---|---|
| email | 0 | 49 | 12 | Tools: Brevo-class sending plan (estimate). Benchmark: email avg B2B CPL about $53 (Martal 2026). |
| linkedin | 0 | 0 | 16 | Organic founder posting. Benchmark: paid LinkedIn leads can run $300+ (DemandGen Insider 2026), so organic is the low-cost route. |
| x | 0 | 0 | 4 | Cross-posting from LinkedIn (company.md §4.3). |
| seo_blog_aeo | 0 | 99 | 40 | Tools: SEO suite estimate. Benchmark: SEO avg B2B CPL about $31 (Martal 2026). |
| short_video | 0 | 20 | 12 | Tools: editing app estimate. |
| paid_ads | 1,500 | 0 | 8 | Ad spend is a sample budget. Benchmark: B2B cross-channel median CPL about $198 (DemandGen Insider 2026). |

- `hourly_rate_usd` = **25** for every row. The UI shows it as an editable assumption; editing it recalculates all costs on screen without saving.
- **Formulas (shown on hover):**
  - monthly cost = ads + tools + hours × rate
  - cost per lead (CPL) = cost ÷ leads
  - cost per SQL = cost ÷ SQLs
  - pipeline per $ = (SQLs × 1,188) ÷ cost
  - ROI = (revenue − cost) ÷ cost
  - Scale the 90-day totals to monthly by multiplying by 30 ÷ 90.

## 4. Sample leads: 60 rows over the last 30 days
- **source_type:** form 40% · email_reply 25% · comment 25% · dm 10%
  - Comments and DMs only on linkedin, x and instagram (stored as channel `linkedin` or `x`).
  - Forms on any channel.
  - Email replies only on email.
- **Channel mix for forms:** proportional to each channel's leads in `channel_history`.
- **Persona weights:** A 35% · B 25% · C 20% · D 10% · E 10%.
- **icp_score:** A/B/C ~ N(72, 12); D/E ~ N(55, 15); clamp to 0–100.
- **stage:** new 45% · contacted 25% · SQL 18% · customer 6% · lost 6%.
  - Persona A/B with ICP score ≥75 get double the weight for SQL/customer.
- **Names and companies:** fictional, from a fixed list of 60 diverse first and last names. Companies are things like "Northwind Outbound" or "Pixel & Pipe Agency".
  - Emails: `firstname@<company-slug>.example`. The `.example` domain makes the rows obviously sample.
- **message by source_type** (pick from 5 templates each). Examples:
  - comment: "LEAD — would love the checklist"
  - dm: "Hey, saw your post on account safety. Does SBL.so work with Sales Navigator?"
  - email_reply: "Interesting — what's the pricing for 5 seats?"
  - form: "Want to automate LinkedIn follow-ups for my agency's clients"

## 5. Sample clicks
- For the sample campaign's links: 400 clicks over the last 14 days.
- Split across channels in proportion to their `channel_history` clicks.
- Within each asset: 70% `main_cta`, 30% `inline_1`.
- Spread across the IST day, peaking at 10:00–12:00 and 19:00–21:00.

## 6. UI labelling
- A hatched "Sample" badge on every number and chart that contains any sample rows.
- With the switch set to "All", tooltips show the live and sample split ("12 live · 48 sample").
- Dashboard empty state, before seeding: "No data yet. Load sample data to preview the dashboard, or share a tracking link to start collecting live data."
