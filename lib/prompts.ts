// Prompt text copied from prompts.md. Prompt B merges the original rules with the
// "Update (10 Dec, 4pm)" section: community dropped, extra per-channel fields added.
import { COMPANY_MD, ICP_MD } from './context';
import { trimSource } from './ai/llm';
import {
  EMAIL_CHANNELS,
  SOCIAL_CHANNELS,
  type Analysis,
  type AssetChannel,
  type EmailChannel,
  type SocialChannel,
} from './ai/schemas';

export type Prompt = { system: string; user: string };
export type TrendItem = { title: string; url: string; source: string; date: string };

const json = (v: unknown) => JSON.stringify(v, null, 2);

// ---------- Prompt A: Analyse ----------
export function analysePrompt(i: {
  persona: string;
  objective: string;
  sourceUrl: string | null;
  sourceText: string;
}): Prompt {
  return {
    system: `You are a senior B2B content strategist working for SBL.so. You only use facts that appear in the source content or are marked [Checked] in the company file. You never invent numbers, customers or results.

Company file:
${COMPANY_MD}

ICP file:
${ICP_MD}`,
    user: `Analyse this piece of content for distribution.

Target persona: ${i.persona}
Objective: ${i.objective}
Source URL: ${i.sourceUrl ?? 'none'}
Source content:
"""
${trimSource(i.sourceText)}
"""

Return JSON only:
\`\`\`json
{
  "title": "string",
  "summary": "2-3 sentences, plain words",
  "content_type": "guide | case_study | comparison | qa | opinion | announcement | other",
  "awareness_stage": "problem_aware | solution_aware | product_aware | customer",
  "key_ideas": ["3-6 ideas, each one sentence"],
  "quotable_facts": [{"fact": "string", "source_sentence": "exact sentence copied from the source"}],
  "persona_fit": {"persona": "string", "why": "string", "pain_point_addressed": "from icp.md"},
  "best_angle": "the one idea most likely to make this persona act, and why",
  "objection_it_answers": "from icp.md, or null",
  "gaps_or_risks": ["anything in the source that is outdated, unclear or a claim without evidence"]
}
\`\`\`
Rules: \`quotable_facts\` must copy \`source_sentence\` exactly from the source. If the source has no numbers, return an empty list rather than inventing any.`,
  };
}

// ---------- Prompt B: Generate ----------
export type GenerateInput = {
  channels: AssetChannel[]; // only the channels in the chosen effort tier
  analysis: Analysis;
  sourceText: string;
  persona: string;
  objective: string;
  destinationUrl: string;
  segment: string | null;
};

const GENERATE_SYSTEM = `You are SBL.so's distribution lead, writing as Shubham Kumar (Co-founder and CEO) in his founder voice from company.md: short lines, first person, plain words, specific numbers only from the source, ends social posts with a question. Email is SBL.so's most active channel, so the email assets get the most care.

Hard rules:
- Use only facts from the analysis, the source, or [Checked] items in company.md. Anything else: leave it out.
- Never use words from the "avoid" list in icp.md.
- Every asset has exactly one primary CTA.
- Write each asset natively for its platform. Never copy text between channels.

Company file:
${COMPANY_MD}

ICP file:
${ICP_MD}`;

const nurtureKeys = ['email_nurture_1', 'email_nurture_2', 'email_nurture_3'] as const;

function channelBrief(c: AssetChannel, persona: string, nurture: string[]): string | null {
  switch (c) {
    case 'email_newsletter':
      return `**email_newsletter**: a weekly founder letter.
   - 3 subject lines with different angles (curiosity, specific benefit, direct question), each at most 60 characters, no clickbait.
   - Preview text, 40-110 characters, that adds to the subject rather than repeating it.
   - Body of 150-250 words in plain-letter style: open with a one-line hook from the best angle; 2-3 short paragraphs with the key idea and one fact; one primary CTA link; a P.S. with a secondary link (case study or Slack community).
   - Footer line: "You're getting this because you signed up for SBL.so. Unsubscribe anytime."`;
    case 'email_nurture_1':
      // One brief covers the whole sequence; only the requested days are listed.
      return `**${nurture.join(', ')}**: a trial nurture sequence for ${persona} on trial days 1, 3 and 5.
   - Day 1: the quick win from this content, with the CTA "launch your first campaign".
   - Day 3: the objection this persona has (from icp.md) answered with this content.
   - Day 5: proof (a fact or case from the source) and the CTA "book a free onboarding call".
   - Each email: 3 subject lines, preview text, 80-150 words, one CTA.`;
    case 'email_nurture_2':
    case 'email_nurture_3':
      return null;
    case 'email_sdr':
      return `**email_sdr**: 3 short SDR follow-up snippets that reference the content.
   - Put exactly 3 snippets in \`snippets\`, each one a short follow-up an SDR can paste into an existing thread.
   - Also give 3 subject lines, preview text, and a short follow-up email \`body\` with one CTA.`;
    case 'linkedin':
      return `**linkedin**: a founder post.
   - The hook (the first 2 lines, at most 200 characters) must work before "see more".
   - 120-220 words, short lines, one idea, ends with a question.
   - Put the link in \`first_comment\`, not in the post.`;
    case 'x_thread':
      return `**x_thread**: 4-7 tweets, each at most 280 characters. Tweet 1 is the hook; the last tweet has the link and a soft CTA.`;
    case 'seo_blog_aeo':
      return `**seo_blog_aeo**: an SEO blog post with an AEO block.
   - \`title\` (≤60 characters), \`meta_description\` (140–160 characters), \`slug\`, \`outline\` (H2s), \`body\` (markdown, 700–1,000 words).
   - \`faq\` (5 Q&As, each answer 40–60 words, written to be quoted by AI answer engines), \`faq_schema\` (FAQPage JSON-LD).
   - No hashtags.`;
    case 'short_video':
      return `**short_video**: a script for YouTube Shorts and Instagram Reels.
   - \`script\` (25–40 seconds). Hook in the first 3 seconds; CTA "link in bio" or "comment X".
   - \`storyboard\` [{scene, seconds, on_screen_text, visual, voiceover}], \`captions\`, \`cover_text\`.`;
    case 'paid_ads':
      return `**paid_ads**: \`variants\` (3) [{persona, headline ≤40 characters, primary_text ≤125 characters, cta, creative_brief}], each mapped to a persona from icp.md.`;
  }
}

const EMAIL_SHAPE = `{
      "channel": "<one of the email channels above>",
      "segment": "trial_users | newsletter | null",
      "send_day": 1,
      "subject_lines": [{"text": "string", "angle": "string"}],
      "preview_text": "string",
      "hook": "string",
      "body": "string",
      "cta": {"text": "string", "url_placeholder": "[[MAIN_CTA]]"},
      "secondary_link": {"text": "string", "url_placeholder": "[[PS_LINK]]"},
      "snippets": ["email_sdr only: exactly 3 strings, otherwise null"],
      "why_this_channel": "string",
      "best_time": {"when": "string", "reason": "one line"},
      "format_notes": "string",
      "facts_used": ["each fact used, copied from the analysis"]
    }`;

const SOCIAL_COMMON = `"cta": {"text": "string", "url_placeholder": "[[MAIN_CTA]]"},
      "alt_text": "string, at most 125 characters",
      "image_prompt": "string or null",
      "og_card": {"headline": "string", "subline": "string"},
      "why_this_channel": "string",
      "best_time": {"when": "string", "reason": "one line"},
      "format_notes": "string",
      "facts_used": ["each fact used, copied from the analysis"]`;

const SOCIAL_SHAPES: Record<SocialChannel, string> = {
  linkedin: `{
      "channel": "linkedin",
      "hook": "string", "body": "string", "caption": "string",
      "hashtags": ["3-5"], "first_comment": "string with [[MAIN_CTA]]",
      ${SOCIAL_COMMON}
    }`,
  x_thread: `{
      "channel": "x_thread",
      "hook": "string", "body": "tweets separated by \\n---\\n", "caption": "string",
      "hashtags": ["3-5"], "first_comment": "string or null",
      ${SOCIAL_COMMON}
    }`,
  seo_blog_aeo: `{
      "channel": "seo_blog_aeo",
      "title": "string", "meta_description": "string", "slug": "string",
      "outline": ["H2"], "body": "markdown",
      "faq": [{"question": "string", "answer": "string"}],
      "faq_schema": {"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": []},
      ${SOCIAL_COMMON}
    }`,
  short_video: `{
      "channel": "short_video",
      "hook": "string", "script": "string", "caption": "string", "hashtags": ["3-5"],
      "storyboard": [{"scene": 1, "seconds": 3, "on_screen_text": "string", "visual": "string", "voiceover": "string"}],
      "captions": "string", "cover_text": "string", "first_comment": "string or null",
      ${SOCIAL_COMMON}
    }`,
  paid_ads: `{
      "channel": "paid_ads",
      "variants": [{"persona": "string", "headline": "string", "primary_text": "string", "cta": "string", "creative_brief": "string"}],
      ${SOCIAL_COMMON}
    }`,
};

export function generatePrompt(i: GenerateInput): Prompt {
  const emails = i.channels.filter((c): c is EmailChannel => (EMAIL_CHANNELS as readonly string[]).includes(c));
  const social = i.channels.filter((c): c is SocialChannel => (SOCIAL_CHANNELS as readonly string[]).includes(c));
  const nurture = nurtureKeys.filter((k) => i.channels.includes(k));
  // Nurture brief hangs off email_nurture_1; make sure it appears if any nurture day is requested.
  const briefChannels = i.channels.map((c) => (nurture.length && c === nurture[0] ? 'email_nurture_1' : c));
  const briefs = briefChannels
    .map((c) => channelBrief(c, i.persona, nurture))
    .filter((b): b is string => b !== null)
    .map((b, n) => `${n + 1}. ${b}`)
    .join('\n');

  const shapes = [...(emails.length ? [EMAIL_SHAPE] : []), ...social.map((c) => SOCIAL_SHAPES[c])].join(',\n    ');

  const socialRules = social.length
    ? `\n\nFor every social asset (linkedin, x_thread, short_video, paid_ads): \`caption\`, \`hashtags\` (3–5; none for email or blog), \`alt_text\` for each image, \`first_comment\` (LinkedIn: carries the link), \`best_time\` with a one-line reason, \`image_prompt\` (for Pollinations) or \`og_card\` {headline, subline} (for a branded text graphic). The blog also gets \`alt_text\` and an \`image_prompt\` or \`og_card\`. Image prompts describe abstract or office imagery, never real people, logos or brand marks.`
    : '';

  return {
    system: GENERATE_SYSTEM,
    user: `Analysis:
${json(i.analysis)}

Source content (for fact checking):
"""
${trimSource(i.sourceText)}
"""

Persona: ${i.persona}
Objective: ${i.objective}
Destination URL: ${i.destinationUrl}${emails.length ? `\nEmail segment: ${i.segment ?? 'null'}` : ''}

Create these assets (only these channels: ${i.channels.join(', ')}). You may drop a channel only if it clearly does not fit this content and persona; then say why in \`dropped_channels\`.

${briefs}

For every asset add: \`why_this_channel\` (one sentence tied to the persona's habits in icp.md), \`best_time\` (with a one-line reason), \`format_notes\`.${socialRules}

Return JSON only:
\`\`\`json
{
  "assets": [
    ${shapes}
  ],
  "dropped_channels": [{"channel": "string", "reason": "string"}]
}
\`\`\`
Use \`[[MAIN_CTA]]\` and \`[[PS_LINK]]\` as placeholders. Code replaces them with tracking links after generation (they use square brackets so the template filler does not touch them).`,
  };
}

/** Call 1 of 2: email_newsletter, email_nurture_1-3, email_sdr (only those passed in). */
export function generateEmailPrompt(i: GenerateInput): Prompt {
  return generatePrompt({
    ...i,
    channels: i.channels.filter((c) => (EMAIL_CHANNELS as readonly string[]).includes(c)),
  });
}

/** Call 2 of 2: linkedin, x_thread, seo_blog_aeo, short_video, paid_ads (only those passed in). */
export function generateSocialPrompt(i: GenerateInput): Prompt {
  return generatePrompt({
    ...i,
    channels: i.channels.filter((c) => (SOCIAL_CHANNELS as readonly string[]).includes(c)),
  });
}

// ---------- Prompt C: Recommend ----------
export function recommendPrompt(i: { stats: unknown; ruleFindings: unknown }): Prompt {
  return {
    system: `You are SBL.so's growth analyst. You only describe what the numbers show. You never invent or extrapolate numbers. If data is thin, say so.`,
    user: `Channel stats (from our database):
${json(i.stats)}

Rule-based findings (from code):
${json(i.ruleFindings)}

Return JSON only:
\`\`\`json
{
  "headline": "one sentence on what the data shows, with the real numbers",
  "next_move": "one concrete action for the next 48 hours",
  "dial_changed": "messaging | value_prop | channel | icp | none",
  "why": "one or two sentences tied to the stats",
  "what_to_test_next": "one test with one variable changed",
  "confidence": "low | medium | high, based on volume of data"
}
\`\`\``,
  };
}

// ---------- Prompt D: Channel planner ----------
export function planPrompt(i: {
  analysis: Analysis;
  historicRoiScores: Record<string, number>;
  costScores: Record<string, number>;
  trendItems: TrendItem[];
  /** Share (0-100) of trendItems whose title mentions the analysis key ideas; computed in code. */
  trendShare?: number;
  competitorNotes: string;
}): Prompt {
  return {
    system: `You are SBL.so's head of growth.`,
    user: `Score each channel for this piece of content.

CONTENT ANALYSIS: ${json(i.analysis)}
ICP: ${ICP_MD}
COMPANY: ${COMPANY_MD}
HISTORIC ROI BY CHANNEL (sample data, already scored 0-100 in code): ${json(i.historicRoiScores)}
COST BY CHANNEL (benchmark estimate, already scored 0-100 in code, higher = cheaper): ${json(i.costScores)}
TREND SIGNALS (live, with sources): ${json(i.trendItems)}${
      i.trendShare === undefined
        ? ''
        : `\nTREND BASE (share of the ${i.trendItems.length} signals whose titles mention this content's key ideas, 0-100, computed in code): ${i.trendShare}`
    }
COMPETITOR ACTIVITY NOTES: ${i.competitorNotes}

Channels: email, linkedin, x, seo_blog_aeo, short_video, paid_ads, substack, youtube_long.

For each channel, give 0-100 for:
- icp_fit: how well the channel reaches the persona this content serves
- industry_gap: how under-covered this topic is in the industry and among competitors, compared with demand
- trend: how much live conversation there is around this topic on that channel right now
- competitor: how much competitors use this channel for this kind of content (high = proven, but crowded)

Return JSON only: {"channels":[{"channel","icp_fit","industry_gap","trend","competitor","reason"}]}
"reason" is one sentence a founder would accept. Don't invent statistics. If a signal is missing, give 50 and say "no signal".`,
  };
}

// ---------- Prompt E: Ideas ----------
export function ideasPrompt(i: { trendItems: TrendItem[] }): Prompt {
  return {
    system: `You are SBL.so's content strategist.`,
    user: `From these live signals, propose 5 content ideas for SBL.so.

SIGNALS (title, url, source, date): ${json(i.trendItems)}
ICP: ${ICP_MD}
COMPANY: ${COMPANY_MD}

Each idea must connect a live signal to a pain from icp.md, and must be something SBL.so can credibly say.
Return JSON only: {"ideas":[{"title","angle","persona","why_now","source_urls":[...]}]}
Don't invent facts or numbers. Use only what the signals say.`,
  };
}
