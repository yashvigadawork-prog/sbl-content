import { z } from 'zod';

// Tolerant helpers: LLMs vary on optional fields and number formatting.
const optStr = z.string().nullable().optional();
const score = z.coerce.number().transform((n) => Math.max(0, Math.min(100, Math.round(n))));
const facts = z.array(z.string()).default([]);
const bestTime = z.object({ when: z.string(), reason: z.string() });
const cta = z.object({ text: z.string(), url_placeholder: z.string().default('[[MAIN_CTA]]') });
const link = z.object({ text: z.string(), url_placeholder: z.string().default('[[PS_LINK]]') });
const ogCard = z.object({ headline: z.string(), subline: z.string() });
const dropped = z.array(z.object({ channel: z.string(), reason: z.string() })).default([]);

export const EMAIL_CHANNELS = [
  'email_newsletter',
  'email_nurture_1',
  'email_nurture_2',
  'email_nurture_3',
  'email_sdr',
] as const;
export const SOCIAL_CHANNELS = ['linkedin', 'x_thread', 'seo_blog_aeo', 'short_video', 'paid_ads'] as const;
export const PLAN_CHANNELS = [
  'email',
  'linkedin',
  'x',
  'seo_blog_aeo',
  'short_video',
  'paid_ads',
  'substack',
  'youtube_long',
] as const;
export type EmailChannel = (typeof EMAIL_CHANNELS)[number];
export type SocialChannel = (typeof SOCIAL_CHANNELS)[number];
export type AssetChannel = EmailChannel | SocialChannel;

// ---------- Prompt A ----------
export const AnalysisSchema = z.object({
  title: z.string(),
  summary: z.string(),
  content_type: z
    .enum(['guide', 'case_study', 'comparison', 'qa', 'opinion', 'announcement', 'other'])
    .catch('other'),
  awareness_stage: z.enum(['problem_aware', 'solution_aware', 'product_aware', 'customer']),
  key_ideas: z.array(z.string()).min(1),
  quotable_facts: z.array(z.object({ fact: z.string(), source_sentence: z.string() })).default([]),
  persona_fit: z.object({ persona: z.string(), why: z.string(), pain_point_addressed: z.string() }),
  best_angle: z.string(),
  objection_it_answers: optStr,
  gaps_or_risks: z.array(z.string()).default([]),
});
export type Analysis = z.infer<typeof AnalysisSchema>;

// ---------- Prompt B (emails) ----------
export const EmailAssetSchema = z
  .object({
    channel: z.enum(EMAIL_CHANNELS),
    segment: optStr,
    send_day: z.coerce.number().int().nullable().optional(),
    subject_lines: z
      .array(z.object({ text: z.string(), angle: z.string() }))
      .min(3)
      .transform((a) => a.slice(0, 3)),
    preview_text: z.string(),
    hook: optStr,
    body: z.string(),
    cta,
    secondary_link: link.nullable().optional(),
    snippets: z.array(z.string()).nullable().optional(),
    why_this_channel: z.string(),
    best_time: bestTime,
    format_notes: optStr,
    facts_used: facts,
  })
  .refine((a) => a.channel !== 'email_sdr' || (a.snippets?.length ?? 0) >= 3, {
    message: 'email_sdr needs exactly 3 snippets',
    path: ['snippets'],
  })
  .transform((a) => (a.snippets ? { ...a, snippets: a.snippets.slice(0, 3) } : a));

export const GenerateEmailSchema = z.object({
  assets: z.array(EmailAssetSchema),
  dropped_channels: dropped,
});
export type EmailAsset = z.infer<typeof EmailAssetSchema>;
export type GenerateEmail = z.infer<typeof GenerateEmailSchema>;

// ---------- Prompt B (social, SEO, video, ads) ----------
const hashtags = z
  .array(z.string())
  .min(3)
  .transform((a) => a.slice(0, 5));

const socialBase = {
  hook: optStr,
  caption: optStr,
  alt_text: z.string(),
  first_comment: optStr,
  image_prompt: optStr,
  og_card: ogCard.nullable().optional(),
  cta,
  why_this_channel: z.string(),
  best_time: bestTime,
  format_notes: optStr,
  facts_used: facts,
};

const LinkedInAsset = z.object({
  ...socialBase,
  channel: z.literal('linkedin'),
  hook: z.string(),
  body: z.string(),
  caption: z.string(),
  first_comment: z.string(),
  hashtags,
});

const XThreadAsset = z.object({
  ...socialBase,
  channel: z.literal('x_thread'),
  hook: z.string(),
  body: z.string(), // tweets separated by \n---\n
  caption: z.string(),
  hashtags,
});

const SeoBlogAsset = z.object({
  ...socialBase,
  channel: z.literal('seo_blog_aeo'),
  title: z.string(),
  meta_description: z.string(),
  slug: z.string(),
  outline: z.array(z.string()).min(1),
  body: z.string(),
  faq: z
    .array(z.object({ question: z.string(), answer: z.string() }))
    .min(5)
    .transform((a) => a.slice(0, 5)),
  faq_schema: z.union([z.record(z.string(), z.unknown()), z.string()]),
  hashtags: z.array(z.string()).nullable().optional(), // none expected for blog
});

const ShortVideoAsset = z.object({
  ...socialBase,
  channel: z.literal('short_video'),
  hook: z.string(),
  body: optStr,
  caption: z.string(),
  hashtags,
  script: z.string(),
  storyboard: z
    .array(
      z.object({
        scene: z.coerce.number(),
        seconds: z.coerce.number(),
        on_screen_text: z.string(),
        visual: z.string(),
        voiceover: z.string(),
      }),
    )
    .min(1),
  captions: z.union([z.string(), z.array(z.string()).transform((a) => a.join('\n'))]),
  cover_text: z.string(),
});

const PaidAdsAsset = z.object({
  ...socialBase,
  channel: z.literal('paid_ads'),
  hashtags: z.array(z.string()).nullable().optional(),
  variants: z
    .array(
      z.object({
        persona: z.string(),
        headline: z.string(),
        primary_text: z.string(),
        cta: z.string(),
        creative_brief: z.string(),
      }),
    )
    .min(3)
    .transform((a) => a.slice(0, 3)),
});

export const SocialAssetSchema = z
  .discriminatedUnion('channel', [LinkedInAsset, XThreadAsset, SeoBlogAsset, ShortVideoAsset, PaidAdsAsset])
  .refine((a) => Boolean(a.image_prompt || a.og_card), {
    message: 'each asset needs image_prompt or og_card',
    path: ['image_prompt'],
  });

export const GenerateSocialSchema = z.object({
  assets: z.array(SocialAssetSchema),
  dropped_channels: dropped,
});
export type SocialAsset = z.infer<typeof SocialAssetSchema>;
export type GenerateSocial = z.infer<typeof GenerateSocialSchema>;

// ---------- Prompt C ----------
export const RecommendSchema = z.object({
  headline: z.string(),
  next_move: z.string(),
  dial_changed: z.enum(['messaging', 'value_prop', 'channel', 'icp', 'none']),
  why: z.string(),
  what_to_test_next: z.string(),
  confidence: z.enum(['low', 'medium', 'high']),
});
export type Recommend = z.infer<typeof RecommendSchema>;

// ---------- Prompt D ----------
export const PlanSchema = z.object({
  channels: z
    .array(
      z.object({
        channel: z.enum(PLAN_CHANNELS),
        icp_fit: score,
        industry_gap: score,
        trend: score,
        competitor: score,
        reason: z.string(),
      }),
    )
    .min(1),
});
export type Plan = z.infer<typeof PlanSchema>;

// ---------- Prompt E ----------
export const IdeasSchema = z.object({
  ideas: z
    .array(
      z.object({
        title: z.string(),
        angle: z.string(),
        persona: z.string(),
        why_now: z.string(),
        source_urls: z.array(z.string()).default([]),
      }),
    )
    .min(1),
});
export type Ideas = z.infer<typeof IdeasSchema>;
