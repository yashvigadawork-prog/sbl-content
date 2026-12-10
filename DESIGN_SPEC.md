# DESIGN_SPEC.md: what the app looks like

Every screen follows this spec. Use the frontend-design skill to execute it well, not to replace it.

## 1. Feel
A premium internal GTM command centre, somewhere between Linear and Stripe Dashboard.
- Calm surfaces, dense but legible data, one clear decision per screen.
- It must read on a projector from the back of a room: body text at least 15px, headline numbers 40px or more, strong contrast.

## 2. Navigation: MECE buckets
A left sidebar with four stage groups, each with its own icon. Every screen belongs to exactly one bucket.

| Bucket | Screens | Question it answers |
|---|---|---|
| **1. Create** | New campaign · Inspire me (ideas) | What are we distributing? |
| **2. Plan & Produce** | Campaigns → Plan · Content · Calendar | Where does it go, and what does it say? |
| **3. Measure** | Dashboard · Leads (CRM) | What happened, and what did it bring in? |
| **4. Report** | Reports (deck builder) · Stakeholder email | What do we tell Shubham? |

- **Below the groups:** "Integrations" shows Buffer, Gmail, HubSpot, Gemini and Apps Script as connected/not connected, plus the last sync time.
- **Top bar:** campaign switcher · Live / Sample / All switch · last synced time · light/dark toggle.
- **Inside a campaign:** a horizontal stepper, **Plan → Content → Calendar → Results**. Completed steps show a check; the current step is highlighted.

Content on each screen follows the same MECE logic:
- **Plan:** channels are grouped into Primary / Secondary / Experimental.
- **Content:** assets are grouped by channel, email first.
- **Leads:** grouped by source type (form · email reply · comment · DM).
- **Dashboard sections:** Reach → Engagement → Leads → Pipeline → Cost-benefit. Each funnel stage appears once.

## 3. Colour code: one meaning per visual channel, no clashes
| What | How it's shown | Values |
|---|---|---|
| **Channel** | **hue** (dot, card top border, chart series) | Email = indigo · LinkedIn = blue · X = neutral (ink) · SEO/AEO = teal · Short video = rose · Paid ads = amber |
| **Tier** | **fill style**, never hue | Primary = solid filled chip · Secondary = tinted chip · Experimental = dashed outline chip |
| **Data origin** | **pattern + label** | Live = solid badge with a softly pulsing dot · Sample = hatched/striped grey badge with "Sample" |
| **Status** | **icon + neutral chip** | Draft (pencil) · Approved (check) · Scheduled (clock) · Sent/Published (paper plane) · Rejected (x) |
| **Alerts** | the only use of red and green | Unverified claim / failed check = red outline · Passed checks = small green tick |

- The six channel colours stay the same everywhere: cards, calendar, charts, deck. Someone learns them once.
- Define all colours as CSS variables, with a light value and a dark value for each. Charts read the same variables.
- Check contrast in both modes, to at least WCAG AA.

## 4. Light / dark mode
- Use `next-themes` with three settings: light, dark, system (system is the default). The toggle sits in the top bar and the choice is remembered.
- Light mode: warm off-white background, white cards, ink text.
- Dark mode: near-black blue-grey background, slightly raised cards, softened channel colours so they don't glow.
- No flash on load (use next-themes' `suppressHydrationWarning` setup).
- **Rehearse the demo on the projector in both modes.** Light usually reads better on projectors.

## 5. Motion (use the `motion` library, formerly framer-motion)
Purposeful and quick: 150–300ms, ease-out, nothing bouncy. Respect `prefers-reduced-motion`.
- **Page and step changes:** a short fade and slide (8px); the stepper progress bar fills to the new step.
- **Pipeline runs** (analyse → score → generate): a live step list where each step goes spinner → check, with a shimmer skeleton for the cards that are coming. The wait itself becomes part of the demo.
- **Channel planner:**
  - the six score bars fill from 0 with a stagger;
  - the totals count up;
  - when the Lean / Standard / Aggressive switch changes, channels animate between tier groups (layout animation), so the logic is visible.
- **Content cards:** stagger in. Approving a card animates a check and the card slides to "Approved". Regenerating cross-fades the old text into the new.
- **Calendar:** drag to reschedule, with a spring snap. Scheduling sends a small paper-plane animation to the slot.
- **Dashboard:** numbers count up, charts draw in, and a new live lead slides into the feed with a brief highlight.
- **Deck:** slide transitions on arrow keys; the progress dots animate.
- **Hover/press:** subtle lift and colour shift; visible focus rings for keyboard use.

## 6. Screen by screen
- **Create:**
  - A large paste area or URL field, with three example chips (SBL.so guides).
  - Beside it, an "Inspire me" panel showing 5 idea cards, each with its source logos and a "why now" line.
  - Persona, objective and effort level are chosen from segmented controls, not dropdowns.
- **Plan:**
  - **Top:** a one-paragraph content summary, quotable facts (with their source sentences) and the awareness stage.
  - **Below:** three columns (Primary / Secondary / Experimental). Each channel card has its colour, a 6-bar score breakdown, the total and a one-line reason. Hovering a bar explains the factor.
  - The effort switch sits at the top right.
- **Content:**
  - A channel filter in the channel colours, plus approval progress (for example, "7 of 11 approved").
  - Each card has a preview that looks like the real platform (email client, LinkedIn post, X thread, blog page with FAQ, phone frame for video, ad frame).
  - Each card shows a checks panel: character count, hashtags, alt text, first comment, best time, flags. Actions: Edit · Regenerate · Approve · Reject.
- **Calendar:** a week grid with colour-coded asset chips by channel and status icons. A side panel shows details and the Schedule / Send buttons.
- **Results:** KPI tiles, then per-asset engagement, then leads by channel and source, with a QR code per link.
- **Dashboard:** follows the funnel sections (Reach → Engagement → Leads → Pipeline → Cost-benefit), with formulas on hover and a recommendation card ("Next move") pinned at the top.
- **Leads:** a CRM table with source-type tabs, a persona chip, an ICP score bar and a HubSpot stage pill; a row opens a side drawer.
- **Reports:** builder controls on the left; a live 16:9 slide preview on the right. Export to PDF or .pptx, or "Email stakeholders".

## 7. Empty, loading and error states
- Every view has all three.
- Empty states invite the next action ("No leads yet. Share a tracking link, or load sample data.").
- Errors say what failed and which service failed (for example, "Buffer rejected this post: <reason>").
