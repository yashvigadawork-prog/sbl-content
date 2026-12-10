# START_HERE.md

**For you (Yashvi):**
1. Unzip the pack into an empty folder.
2. Open Claude Code in that folder.
3. Copy everything below the line and paste it as your first message.

That's all you need to paste. It tells Claude Code how to use every other file.

---

/frontend-design

You're the lead engineer and designer on a one-person hackathon build. The demo is at 6pm IST today, and judges include SBL.so's founder. This folder is a complete build pack. Your job is to build exactly what it specifies, with no invented requirements and no silent assumptions.

## 1. Read the whole pack first, in this order, before writing any code
| # | File | What it is | Authority |
|---|---|---|---|
| 1 | `DECISIONS.md` | every product and technical decision already made, plus the unknowns protocol | **Highest.** Wins any conflict. |
| 2 | `CONTRACT.md` | database schema, routes, env vars (ignore its Person A/B ownership and merge plan; one person is building) | schema and route names are fixed |
| 3 | `INTEGRATIONS.md` | exact calls for Buffer, HubSpot, Gmail, Apps Script, Gemini/Groq, images, trend sources, Remotion | follow it exactly; official docs win if they disagree |
| 4 | `DESIGN_SPEC.md` | MECE navigation, colour code, light/dark, motion, every screen | source of truth for UI |
| 5 | `SAMPLE_DATA_SPEC.md` | exact sample-data numbers, seed, costs, formulas | follow the numbers exactly |
| 6 | `ACCEPTANCE.md` | done-criteria per stage, demo script, judge questions | a stage isn't done until every box is true |
| 7 | `PROMPT.md` | the stage-by-stage build plan (Stages 0–7) and the after-every-stage handoff routine | the order of work |
| 8 | `CLAUDE.md` | project overview, hard rules, stack | the hard rules are non-negotiable |
| 9 | `prompts.md` | LLM prompts A–E. **The "Update (10 Dec, 4pm)" section overrides the original Prompt B channel list and fields.** | copy into `lib/prompts.ts` |
| 10 | `company.md`, `icp.md` | facts about SBL.so, personas, voice | the only allowed source of SBL.so facts |
| 11 | `scripts/apps-script.gs` | ready-made Gmail reply sync | use as is; adjust only if `/api/ingest/email` needs it |
| 12 | `.claude/agents/*.md` | your specialist subagents | delegate to them (see §3) |

After reading, reply with:
- a 10-line summary of what you'll build;
- any genuine contradiction you found between files, and how the priority order above resolves it;
- the list of env vars you'll need from me.

Then start Stage 0 immediately. Don't wait for approval unless something is blocking.

## 2. No-assumptions rules
- If something isn't specified, follow the **Unknowns protocol** at the end of DECISIONS.md:
  - ask me only if it blocks progress;
  - otherwise choose the simplest option consistent with the pack, log it under "Assumptions made" in HANDOFF.md, and keep going.
- Never invent API endpoints, GraphQL fields, numbers, SBL.so facts, customer names or metrics.
  - API details come from INTEGRATIONS.md or the official docs.
  - Facts come from company.md.
  - Numbers come from our database or SAMPLE_DATA_SPEC.md.
- Never show a success state an API didn't confirm. Never hide an error.
- Every number on screen is labelled live or sample.

## 3. How to work
- **Delegate** to the subagents in `.claude/agents/`:
  - `ux-designer`: design system and screens, always with the frontend-design skill
  - `frontend-engineer`
  - `backend-engineer`
  - `integrations-engineer`: reads the official docs before any external call
  - `content-strategist`: prompts and per-channel best practice
  - `data-analyst`: sample data, metrics, charts
  - `qa-reviewer`: runs the ACCEPTANCE.md checks after every stage

  Run independent tasks in parallel. LLM calls inside the app must run one after another (free-tier limits).
- **Design quality is part of the brief.** Follow DESIGN_SPEC.md closely: MECE buckets, one meaning per colour cue, light and dark themes, purposeful motion, projector-readable type.
- **Order:** follow PROMPT.md Stages 0 → 7. Deploy to Vercel at the end of Stage 0 and after every stage. If time is short, finish the current stage properly rather than starting the next.
- **Updates to me:** one short line per step. Ask questions in one line, with your proposed default.

## 4. After every stage (mandatory, so my partner can take over at any moment)
1. Run `npm run build`. Have `qa-reviewer` tick every ACCEPTANCE.md box for the stage on the deployed URL. Fix failures.
2. Overwrite `HANDOFF.md` with these sections:
   - Status (stages done; what works)
   - Not done / known issues
   - Assumptions made
   - Next step, including the exact message to paste into Claude Code to continue
   - Setup on a new laptop (clone, `npm install`, env var names only, run, deployed URL)
   - Files changed
   - Demo notes
3. Commit with the message "Stage N complete", push, redeploy.
4. Tell me "Stage N done. HANDOFF.md pushed." and continue.

## 5. What I'll provide when you ask
- GitHub repo URL
- Vercel project
- the `.env.local` values: Neon, Gemini, Groq, Buffer, Gmail app password, HubSpot token, sync secret, test and stakeholder emails, optional Bluesky and Pollinations

Ask for them all at once, in the summary reply in §1.

Begin by reading the files.
