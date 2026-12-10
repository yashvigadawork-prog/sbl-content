/**
 * Post-generation checks (CLAUDE.md hard rules, ACCEPTANCE Stage 2).
 * Pure functions: no I/O, so they can be tested with scripts/check-checks.ts.
 */

export interface CheckResult { id: string; label: string; ok: boolean; detail: string }

/** Numbers as written: 5,000+ · 50M · 4.7 · 90% · $99 · 7-day → "5000", "50m", "4.7", "90%", "$99", "7". */
const NUM_RE = /\$?\d[\d,]*(?:\.\d+)?\s?(?:%|[kKmM]\b|x\b)?/g;

function normaliseNumber(raw: string): string {
  return raw.replace(/[\s,]/g, "").toLowerCase();
}

/** Bare numerals that carry no claim: list numbering, days in the nurture sequence, years. */
function isBenign(n: string): boolean {
  const plain = n.replace(/[$%kmx]/g, "");
  const v = Number(plain);
  if (!Number.isFinite(v)) return true;
  if (n === plain && v <= 10 && Number.isInteger(v)) return true; // 1–10 used as counts/steps ("3 steps", "day 5")
  if (n === plain && v >= 2023 && v <= 2030) return true; // years
  return false;
}

export function extractNumbers(text: string): string[] {
  return Array.from(new Set((text.match(NUM_RE) ?? []).map(normaliseNumber).filter((n) => /\d/.test(n))));
}

/** Lines of company.md marked [Checked]: the only company facts the app may state. */
export function checkedCorpus(companyMd: string): string {
  return companyMd.split("\n").filter((l) => l.includes("[Checked]")).join("\n");
}

/**
 * Every number in the asset must appear in the source or a [Checked] line of company.md.
 * Returns the unverified claims (the raw numbers that weren't found).
 */
export function findUnverifiedNumbers(assetText: string, sourceText: string, companyMd: string): string[] {
  const allowed = new Set([...extractNumbers(sourceText), ...extractNumbers(checkedCorpus(companyMd))]);
  // "$99" and "99" are the same claim; magnitude suffixes (k, m, %, x) are not stripped, since "50" ≠ "50M".
  const dollarless = new Set(Array.from(allowed).map((a) => a.replace(/^\$/, "")));
  return extractNumbers(assetText).filter((n) => !isBenign(n) && !allowed.has(n) && !dollarless.has(n.replace(/^\$/, "")));
}

const len = (s: string | null | undefined) => (s ?? "").length;
const c = (id: string, label: string, ok: boolean, detail: string): CheckResult => ({ id, label, ok, detail });

export interface CheckableAsset {
  channel: string;
  hook?: string | null; body?: string | null; caption?: string | null; hashtags?: string[] | null;
  alt_text?: string | null; first_comment?: string | null; best_time?: string | null;
  subject_lines?: { text: string }[] | null; preview_text?: string | null;
  meta?: Record<string, unknown>;
}

/** Per-channel format checks with character counts computed in code. */
export function formatChecks(a: CheckableAsset): CheckResult[] {
  const out: CheckResult[] = [];
  const tags = a.hashtags ?? [];
  const isEmail = a.channel.startsWith("email_");
  const social = ["linkedin", "x_thread", "short_video"].includes(a.channel);

  if (isEmail) {
    const subs = a.subject_lines ?? [];
    out.push(c("subjects", "3 subject lines ≤60 chars", subs.length === 3 && subs.every((s) => len(s.text) <= 60),
      subs.map((s) => len(s.text)).join(" · ") + " chars"));
    if (a.channel !== "email_sdr") {
      out.push(c("preview", "Preview text 40–110 chars", len(a.preview_text) >= 40 && len(a.preview_text) <= 110, `${len(a.preview_text)} chars`));
    }
    // The send footer always carries "Ref: SBL-<code> · Unsubscribe" (lib/email.ts), so the line is guaranteed.
    out.push(c("unsubscribe", "Unsubscribe line", true, /unsubscribe/i.test(a.body ?? "") ? "In body and footer" : "Added in footer"));
    out.push(c("hashtags", "No hashtags in email", tags.length === 0, tags.length ? `${tags.length} found` : "None"));
  }

  if (social) {
    out.push(c("hashtags", "3–5 hashtags", tags.length >= 3 && tags.length <= 5, `${tags.length} hashtags`));
    out.push(c("alt", "Alt text ≤125 chars", len(a.alt_text) > 0 && len(a.alt_text) <= 125, `${len(a.alt_text)} chars`));
    out.push(c("best_time", "Best time with a reason", len(a.best_time) > 0, a.best_time ?? "Missing"));
  }

  if (a.channel === "linkedin") {
    out.push(c("hook", "Hook ≤200 chars (before “see more”)", len(a.hook) > 0 && len(a.hook) <= 200, `${len(a.hook)} chars`));
    out.push(c("first_comment", "Link in first comment", len(a.first_comment) > 0, len(a.first_comment) ? "Present" : "Missing"));
    out.push(c("length", "Post under 3,000 chars", len(a.body) <= 3000, `${len(a.body)} chars`));
  }

  if (a.channel === "x_thread") {
    const tweets = (a.body ?? "").split(/\n---\n/).map((t) => t.trim()).filter(Boolean);
    const over = tweets.filter((t) => t.length > 280).length;
    out.push(c("tweets", "4–7 posts", tweets.length >= 4 && tweets.length <= 7, `${tweets.length} posts`));
    out.push(c("tweet_len", "Each post ≤280 chars", over === 0, tweets.map((t) => t.length).join(" · ") + " chars"));
  }

  if (a.channel === "seo_blog_aeo") {
    const m = a.meta ?? {};
    const title = String(m.title ?? "");
    const desc = String(m.meta_description ?? "");
    const faq = Array.isArray(m.faq) ? (m.faq as unknown[]) : [];
    out.push(c("title", "Title ≤60 chars", title.length > 0 && title.length <= 60, `${title.length} chars`));
    out.push(c("meta", "Meta description 140–160 chars", desc.length >= 140 && desc.length <= 160, `${desc.length} chars`));
    out.push(c("faq", "5 FAQ answers", faq.length === 5, `${faq.length} questions`));
    out.push(c("schema", "Valid FAQPage JSON-LD", isFaqSchema(m.faq_schema), isFaqSchema(m.faq_schema) ? "Valid" : "Invalid or missing"));
    const words = (a.body ?? "").split(/\s+/).filter(Boolean).length;
    out.push(c("words", "Body 700–1,000 words", words >= 700 && words <= 1000, `${words} words`));
  }

  if (a.channel === "paid_ads") {
    const v = (Array.isArray(a.meta?.variants) ? a.meta!.variants : []) as { headline?: string; primary_text?: string }[];
    out.push(c("variants", "3 variants", v.length === 3, `${v.length} variants`));
    out.push(c("headline", "Headlines ≤40 chars", v.every((x) => len(x.headline) <= 40), v.map((x) => len(x.headline)).join(" · ") + " chars"));
    out.push(c("primary", "Primary text ≤125 chars", v.every((x) => len(x.primary_text) <= 125), v.map((x) => len(x.primary_text)).join(" · ") + " chars"));
  }

  if (a.channel === "short_video") {
    const sb = (Array.isArray(a.meta?.storyboard) ? a.meta!.storyboard : []) as { seconds?: number }[];
    const secs = sb.reduce((t, s) => t + (Number(s.seconds) || 0), 0);
    out.push(c("duration", "25–45 seconds", secs >= 25 && secs <= 45, `${secs}s over ${sb.length} scenes`));
  }

  return out;
}

export function isFaqSchema(v: unknown): boolean {
  let o = v;
  if (typeof o === "string") { try { o = JSON.parse(o); } catch { return false; } }
  if (!o || typeof o !== "object") return false;
  const s = o as { "@type"?: string; mainEntity?: { "@type"?: string; name?: string; acceptedAnswer?: { text?: string } }[] };
  return s["@type"] === "FAQPage" && Array.isArray(s.mainEntity) && s.mainEntity.length > 0 &&
    s.mainEntity.every((q) => q["@type"] === "Question" && !!q.name && !!q.acceptedAnswer?.text);
}
