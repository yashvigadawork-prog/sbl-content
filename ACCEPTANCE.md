# ACCEPTANCE.md: when each stage counts as done, plus the demo script

A stage is done only when every box is true on the **deployed** Vercel URL, not just on localhost.

## Stage 0: Foundation
- [ ] `npm run build` passes; the app is deployed; the GitHub repo is pushed.
- [ ] Every table in `schema.sql` exists in Neon.
- [ ] `/styleguide` shows every shared component in light and dark mode; the theme toggle works without a flash on load.
- [ ] The sidebar shows the four MECE buckets plus Integrations. The top bar has the campaign switcher, the Live/Sample/All switch, the sync time and the theme toggle.
- [ ] `/integrations` shows each env var's service as connected, missing or erroring.
- [ ] The LLM helper returns validated JSON from Gemini, and falls back to Groq when Gemini is forced to fail.

## Stage 1: Create + Plan
- [ ] Pasting text or a URL creates a campaign; URL extraction works on a company.md §8 URL.
- [ ] Inspire me returns 5 ideas, each with at least one real source link; choosing one creates a campaign.
- [ ] The Plan page shows the analysis (including quotable facts with their source sentences) and all 8 channels with 6 score bars, a total, a tier and a reason.
- [ ] The effort switch moves channels in and out with animation; email is never below Secondary.
- [ ] Missing history or cost data shows "no data yet", not a made-up number.

## Stage 2: Content + creatives
- [ ] Only the channels in the selected tier are generated; each has a platform-style preview.
- [ ] Every social asset has a caption, 3–5 hashtags, alt text, best time with a reason, a first comment (LinkedIn) and character counts.
- [ ] Emails have 3 subject lines (≤60 characters), preview text (40–110), HTML and plain text, an unsubscribe line and a Ref placeholder.
- [ ] The SEO/AEO asset has a title, meta description, body, a 5-question FAQ and valid FAQPage JSON-LD (copy button).
- [ ] Ads: 3 variants within the character limits. Video: script plus storyboard.
- [ ] The number check flags any number not found in the source or company.md [Checked] lines.
- [ ] Edit saves; Regenerate with feedback replaces one asset and keeps its history; Approve and Reject change the status.
- [ ] At least one branded `/api/og/...png` image and one Pollinations image render, each with alt text.

## Stage 3: Schedule, send, links
- [ ] Approving an asset creates its links; the asset text shows `/r/<code>` URLs.
- [ ] The calendar shows assets by day with channel colours; dragging changes `scheduled_for`.
- [ ] Scheduling a LinkedIn post (with an image and a first comment) and an X thread through Buffer returns `PostActionSuccess`, and the post appears in the Buffer queue. On an error, the UI shows the Buffer message.
- [ ] Sending the newsletter delivers it to the user's own inbox, with the `Ref: SBL-<code>` footer.
- [ ] Opening a `/r/<code>` link logs a click and redirects with all 4 UTM parameters.

## Stage 4: Leads + CRM + sample
- [ ] Submitting `/l/[campaignId]?code=…` creates a lead, assigns a persona and ICP score, and creates a HubSpot contact and an associated deal (visible in HubSpot).
- [ ] "Load sample data" creates exactly what SAMPLE_DATA_SPEC.md describes; "Clear" removes only sample rows.
- [ ] `/leads` filters by source type and shows the HubSpot stage and a link to the record. Sample leads have no HubSpot link and show the Sample badge.
- [ ] The Live/Sample/All switch changes every number on every page.

## Stage 5: Measure
- [ ] Results and Dashboard show the funnel sections, with formulas on hover and no unlabelled numbers.
- [ ] Replying to the sent newsletter from another inbox, then running the Apps Script, creates an `email_reply` lead and a HubSpot deal.
- [ ] `/api/sync` updates HubSpot stages and stores Buffer metrics when they're returned; it rejects calls without the right secret.
- [ ] The Next move card shows the rule that fired and the dial changed. Under 10 clicks: "Not enough data yet".
- [ ] Pages re-fetch every 60s; the sync time updates.

## Stage 6: Report
- [ ] The builder inputs change the deck live; turning off a section removes its slides.
- [ ] The deck is keyboard-navigable, prints to a clean PDF (one slide per page) and exports a `.pptx` that opens.
- [ ] "Email stakeholders" sends the HTML summary to `STAKEHOLDER_EMAIL_TO` only.

## Stage 7: Video (stretch)
- [ ] The Player previews the storyboard; the local render command produces an MP4.

---

## Demo script (6pm, about 5 minutes)
1. **Problem (20s):** SBL.so publishes about one article a day, and email is its most active channel, but that content isn't fed into email or distributed systematically. (Source: company.md.)
2. **Create (40s):** paste the SBL.so "safest LinkedIn outreach tool" guide, or click Inspire me to show live trend-based ideas.
3. **Plan (60s):** show the channel scores and explain the 6 factors. Toggle Lean → Aggressive and let the animation show the tiers.
4. **Content (60s):**
   - show the email newsletter and nurture sequence;
   - show the LinkedIn post with its image, alt text, first comment and best time;
   - show the SEO/AEO FAQ;
   - point out an unverified-claim flag being caught.
5. **Distribute (40s):** approve, schedule LinkedIn and X through Buffer (open the Buffer queue to prove it), and send the newsletter to your inbox live.
6. **Track (60s):**
   - judges scan a QR code, and the click appears;
   - one judge fills the lead form, and it appears in Leads and in HubSpot;
   - switch to Sample to show the full dashboard and the cost-benefit view.
7. **Report (30s):** pick Audience = Shubham, generate the deck, click through 3 slides, email it to stakeholders.
8. **Close (10s):** "Every number here is labelled live or sample. Comments and DMs are sample because LinkedIn, X and Instagram don't offer free read access. That's the next integration."

## Likely judge questions (have answers ready)
- **Why is this channel primary?** The score breakdown on hover, plus the formula in prompts.md Prompt D.
- **Is this data real?** Point to the badges. Forms, email replies, clicks, Buffer posts and HubSpot deals are live; history and costs are sample, with their benchmark sources.
- **What would you build next?** Live comment and DM capture (for example, SBL.so's own comment-to-DM feature), a Brevo integration for the real newsletter list, and closed-loop revenue from HubSpot.
