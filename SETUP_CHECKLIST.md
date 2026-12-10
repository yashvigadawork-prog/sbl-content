# Setup checklist (do in parallel with A's skeleton, about 15 min)

**Accounts to set up (your partner can do these while Claude Code builds Stage 0):**
1. **Neon:** create the project and copy `DATABASE_URL`.
2. **HubSpot free:** Settings → Integrations → Private apps → create. Scopes: `crm.objects.contacts.read/write`, `crm.objects.deals.read/write`, `crm.schemas.deals.read`. Copy the token.
3. **Gmail:** turn on 2-step verification → create an app password → `GMAIL_APP_PASSWORD`.
4. **Apps Script:** script.google.com → new project. Paste `scripts/apps-script.gs` once B's Claude Code writes it, and add a time-driven trigger every 15 min.


5. **Gemini key** (aistudio.google.com) and **Groq key** (console.groq.com).
6. **Buffer free:** connect 3 dummy channels (LinkedIn, X, Instagram), then publish.buffer.com/settings/api → create a key.
   - Instagram needs a professional account. If that setup drags, swap in Threads or YouTube.
7. **GitHub** repo (private) + **Vercel** project linked to it.

**Optional:** Bluesky dummy account + app password (a free source of real replies); Pollinations token (removes the watermark).

Share one `.env.local` privately (DM, not the repo).

## If your partner needs to take over
1. `git clone <repo>`, then `npm install`.
2. Get `.env.local` from you privately.
3. Open Claude Code in the folder and paste: "Read CLAUDE.md, PROMPT.md and HANDOFF.md, then continue from the next stage in HANDOFF.md."
