# DECISIONS.md: everything already decided (don't re-decide, don't assume)

If something isn't covered here or in another pack file, see "Unknowns protocol" at the end.

## Product
| Topic | Decision |
|---|---|
| Who uses it | SBL.so's internal marketing team and the founder, Shubham Kumar. Internal tool, not for SBL.so's customers. |
| App name in the UI | **"SBL Distribution Engine"**, with the subtitle "Content → Channels → Pipeline". The user may rename it; keep it in one constant `APP_NAME`. |
| Brand being marketed | SBL.so (always written "SBL.so" in copy). Facts come only from company.md. |
| Login / auth | **None** (internal demo). Protect only `/api/ingest/*` and `/api/sync` with the `x-sync-secret` header. |
| Currency | **USD** (SBL.so prices in USD). Format: `$1,234`. |
| Timezone | Store UTC; display **Asia/Kolkata (IST)**. Calendar weeks start Monday. |
| Language | English (UK spelling in UI copy, for example "optimise"). |
| Number formatting | Thousands separators; percentages to 1 decimal place; currency to 0 decimals, except cost per lead to 2. |
| Demo input | company.md section 8 URLs, shown as example chips. |
| Default campaign settings | Persona A (agency owner), objective "trial sign-ups", effort "Standard", sender "Shubham". |

## Flow decisions
| Topic | Decision |
|---|---|
| Inspire me | Included today. 5 ideas from live signals (see INTEGRATIONS.md §7). Choosing one creates a campaign with `source_kind='inspired'`; the idea's title, angle and source links become the source text. |
| Channel tiers | Scored per prompts.md Prompt D. Primary / Secondary / Experimental come from ranking by total. Email is never below Secondary. |
| Effort levels | Lean = primary only · Standard = primary + secondary · Aggressive = all three. |
| Channels scored | email, linkedin, x, seo_blog_aeo, short_video, paid_ads, substack, youtube_long. |
| Channels generated | email (newsletter + 3 nurture + SDR snippets), linkedin, x, seo_blog_aeo, short_video, paid_ads. Substack and youtube_long are scored and recommended but never generated: show "Planned, not generated in this version". |
| "Industry gap" | How under-covered the topic is in the industry and among competitors compared with demand. Not SBL.so's own gaps. |
| Competitors | Use only those named in company.md §3: HeyReach, Expandi, Gojiberry, Dripify, Waalaxy, AiSDR, Artisan, 11x, Salesforge, Smartlead, Instantly. |
| Edit loop | Edit in place (saves on blur), or Regenerate with a feedback note (one LLM call for that single asset). Keep the previous version in `assets.meta.history` (last 3). |
| Approval | Nothing is scheduled or sent unless its status is `approved`. Bulk "Approve all that pass checks" is allowed. Assets with unverified claims can't be bulk-approved. |
| Social publishing | Through Buffer, to the user's dummy accounts only: LinkedIn, X, Instagram (3 channels on Buffer's free plan). If a channel isn't connected in Buffer, show "Connect in Buffer" and disable scheduling for that channel. |
| Instagram | Always needs an image or video. Use the asset's generated image. Type `post` for images and `reel` for video. |
| YouTube Shorts | Not connected (Buffer free plan allows 3 channels). Show the script, storyboard and video as "Ready to upload". |
| SEO blog + AEO | Not published anywhere. Offer "Copy HTML", "Copy markdown" and "Copy FAQ JSON-LD". |
| Paid ads | Not published. The 3 variants feed the "Ads" line in cost-benefit (sample data). |
| Email sending | Gmail SMTP to `GMAIL_USER` (self) or `TEST_EMAIL_TO` only. The "To" field is a dropdown of those addresses, never free text. |
| Email reply tracking | Every sent email has a reference code in its footer (`Ref: SBL-<link code>`) and in a hidden `X-SBL-Ref` header. The Apps Script matches replies by that code. |
| Lead sources: live | Lead form (`/l/[campaignId]`) and email replies (Apps Script). Optional: Bluesky replies, if `BLUESKY_*` env vars are set. |
| Lead sources: sample | Comments and DMs (LinkedIn, X and Instagram don't offer free read access). Plus sample forms, replies and history for the demo. |
| CRM | HubSpot free plan. Every live lead becomes a HubSpot contact plus a deal. Sample leads are **never** sent to HubSpot. |
| Refresh | Apps Script every 15 min (sends replies, then calls `/api/sync`). Pages re-fetch every 60s. "Sync now" button on the dashboard. |
| Cost model | Ads + tools + team hours × hourly rate, per channel, monthly. The hourly rate defaults to $25/hr and is editable in the UI; that's an assumption, shown as such. |
| Report deck | In-app 16:9 deck plus PDF (print) and `.pptx` export. Inputs: audience, date range, campaign, data origin, section toggles. |
| Stakeholder email | Sent via Gmail to `STAKEHOLDER_EMAIL_TO` only. |
| Video | Stretch goal. Remotion preview in the app; render the MP4 locally. Never claim a video was rendered unless the file exists. |
| Light/dark | next-themes, system default. Toggle in the top bar. |
| Motion | `motion` library; respect reduced motion. See DESIGN_SPEC.md §5. |
| Channel keys in analytics | `email`, `linkedin`, `x`, `seo_blog_aeo`, `short_video`, `paid_ads`. Asset to analytics mapping: `email_newsletter`, `email_nurture_1-3` and `email_sdr` → `email`; `x_thread` → `x`; the rest are the same. |
| Lead stages (our funnel) | `new` → `contacted` → `sql` → `customer`, or `lost`. HubSpot stages map per INTEGRATIONS.md §2. |
| Analytics provider | None besides our own tables, plus Buffer post metrics where available. No GA. |

## Stack and versions (pin these)
- Node 20+, Next.js 15 App Router, TypeScript strict, Tailwind CSS v4 (if the scaffold gives v3, keep v3, but don't mix).
- Package manager: npm.
- Charts: **Recharts**, reading colours from CSS variables.
- Icons: lucide-react. Fonts: via `next/font` (the ux-designer picks the pair; no paid fonts).
- Deployment: Vercel Hobby. Database: Neon free. No other paid service.

## Unknowns protocol (instead of assuming)
1. Check the pack files in this order: DECISIONS.md → CONTRACT.md → INTEGRATIONS.md → DESIGN_SPEC.md → SAMPLE_DATA_SPEC.md → ACCEPTANCE.md → CLAUDE.md → prompts.md → company.md / icp.md.
2. Still not covered, and it **blocks** progress (credentials, a URL, an irreversible action): ask the user one short question and wait.
3. Still not covered, and it **doesn't block** progress (a label, a spacing value, a minor UX choice): choose the simplest option consistent with these files, write it under "Assumptions made" in HANDOFF.md, and continue.
4. An external API behaves differently from INTEGRATIONS.md: trust the official docs, note the difference in HANDOFF.md, and never fake a success.
