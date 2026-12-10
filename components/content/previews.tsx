"use client";
import { useState } from "react";
import dynamic from "next/dynamic";
import { Copy, Check, MessageCircle, Repeat2, Heart, ThumbsUp } from "lucide-react";
import { Button } from "@/components/ui";
import type { Asset } from "@/types";
import { emailText, refLine } from "@/lib/email";

const VideoPlayer = dynamic(() => import("./VideoPlayer"), { ssr: false, loading: () => <div className="h-full w-full animate-pulse bg-ink" /> });

/** Shows a placeholder as a readable chip until approval swaps in the tracking link. */
function withLinks(s: string | null | undefined) {
  if (!s) return null;
  const parts = s.split(/(\[\[MAIN_CTA\]\]|\[\[PS_LINK\]\]|https?:\/\/\S+\/r\/[A-Za-z0-9_-]+)/g);
  return parts.map((p, i) =>
    p === "[[MAIN_CTA]]" || p === "[[PS_LINK]]" ? (
      <span key={i} className="inline-block rounded bg-sunken px-1.5 text-[0.85em] text-ink-3 not-italic" title="Replaced with a tracking link on approval">
        {p === "[[MAIN_CTA]]" ? "tracking link" : "P.S. link"}
      </span>
    ) : /\/r\//.test(p) ? <span key={i} className="underline text-ink">{p}</span> : <span key={i}>{p}</span>,
  );
}

const firstLinkCode = (a: Asset) => {
  const l = (a.meta.links as Record<string, string> | undefined)?.main_cta;
  return l ? l.split("/r/")[1] : null;
};

export function EmailPreview({ a }: { a: Asset }) {
  const code = firstLinkCode(a);
  const snippets = a.meta.snippets as string[] | undefined;
  return (
    <div className="rounded-lg border border-line bg-surface overflow-hidden">
      <div className="px-5 py-3 border-b border-line bg-surface-2 text-[14px] grid gap-0.5">
        <p><span className="text-ink-3 w-16 inline-block">From</span><span className="text-ink">Shubham at SBL.so (demo)</span></p>
        <p><span className="text-ink-3 w-16 inline-block">Subject</span><span className="text-ink font-semibold">{a.subject_lines?.[0]?.text}</span></p>
        {a.preview_text && <p><span className="text-ink-3 w-16 inline-block">Preview</span><span className="text-ink-2">{a.preview_text}</span></p>}
      </div>
      <div className="px-5 py-4 text-[15px] leading-relaxed text-ink whitespace-pre-wrap max-h-[26rem] overflow-y-auto">
        {withLinks(a.body)}
        {snippets && snippets.length > 0 && (
          <ol className="mt-4 grid gap-2 whitespace-normal">
            {snippets.map((s, i) => <li key={i} className="rounded-md border border-line bg-surface-2 px-3 py-2 text-[14.5px]"><span className="text-ink-3 mr-2 tnum">{i + 1}</span>{withLinks(s)}</li>)}
          </ol>
        )}
      </div>
      <div className="px-5 py-2.5 border-t border-line text-[13px] text-ink-3 flex flex-wrap items-center justify-between gap-2">
        <span>{refLine(code).replace("XXXXXXX", "‹code on approval›")}</span>
        <CopyButton label="Copy plain text" text={emailText(a, code)} />
      </div>
    </div>
  );
}

export function LinkedInPreview({ a }: { a: Asset }) {
  const img = a.media?.[0];
  return (
    <div className="rounded-lg border border-line bg-surface overflow-hidden max-w-[34rem]">
      <div className="flex items-center gap-3 px-4 pt-4">
        <span className="grid size-11 place-items-center rounded-full bg-ink text-on-ink font-semibold">SK</span>
        <div className="leading-tight"><p className="text-[15px] font-semibold text-ink">Shubham Kumar</p><p className="text-[13px] text-ink-3">Co-founder and CEO, SBL.so</p></div>
      </div>
      <div className="px-4 py-3 text-[15px] leading-relaxed text-ink whitespace-pre-wrap">
        <span className="font-medium">{a.hook}</span>
        {a.body && a.hook && !a.body.startsWith(a.hook) && "\n\n"}
        {withLinks(a.body && a.hook && a.body.startsWith(a.hook) ? a.body.slice(a.hook.length) : a.body)}
        {a.hashtags?.length ? <p className="mt-3 text-ink-2">{a.hashtags.join(" ")}</p> : null}
      </div>
      {img && <MediaImg url={img.url} alt={img.alt} />}
      <div className="flex gap-5 px-4 py-2.5 border-t border-line text-[13px] text-ink-3"><ThumbsUp className="size-4" aria-hidden /><MessageCircle className="size-4" aria-hidden /><Repeat2 className="size-4" aria-hidden /></div>
      {a.first_comment && (
        <div className="mx-4 mb-4 rounded-lg bg-surface-2 border border-line px-3 py-2 text-[14px] text-ink">
          <p className="text-[12.5px] font-semibold text-ink-2 mb-0.5">First comment</p>{withLinks(a.first_comment)}
        </div>
      )}
    </div>
  );
}

export function XPreview({ a }: { a: Asset }) {
  const tweets = (a.body ?? "").split(/\n---\n/).map((t) => t.trim()).filter(Boolean);
  const img = a.media?.[0];
  return (
    <ol className="max-w-[34rem] rounded-lg border border-line bg-surface divide-y divide-line">
      {tweets.map((t, i) => (
        <li key={i} className="flex gap-3 px-4 py-3">
          <div className="flex flex-col items-center">
            <span className="grid size-9 place-items-center rounded-full bg-ink text-on-ink text-[13px] font-semibold">SK</span>
            {i < tweets.length - 1 && <span className="w-px flex-1 bg-line-strong mt-1" aria-hidden />}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[14px]"><span className="font-semibold text-ink">Shubham Kumar</span> <span className="text-ink-3">· {i + 1}/{tweets.length}</span></p>
            <p className="text-[15px] leading-snug text-ink whitespace-pre-wrap mt-0.5">{withLinks(t)}</p>
            {i === 0 && img && <div className="mt-2 rounded-xl overflow-hidden border border-line"><MediaImg url={img.url} alt={img.alt} /></div>}
            <div className="flex items-center gap-5 mt-2 text-ink-3"><MessageCircle className="size-4" aria-hidden /><Repeat2 className="size-4" aria-hidden /><Heart className="size-4" aria-hidden />
              <span className={`ml-auto text-[12.5px] tnum ${t.length > 280 ? "text-danger font-semibold" : ""}`}>{t.length}/280</span></div>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Tiny markdown renderer for headings, lists and paragraphs (enough for the blog preview). */
function Markdown({ md }: { md: string }) {
  const blocks = md.split(/\n{2,}/);
  return (
    <div className="grid gap-3">
      {blocks.map((b, i) => {
        const t = b.trim();
        if (/^###\s/.test(t)) return <h4 key={i} className="text-[16px] font-semibold text-ink">{t.replace(/^###\s/, "")}</h4>;
        if (/^##\s/.test(t)) return <h3 key={i} className="text-[18px] font-semibold text-ink mt-2">{t.replace(/^##\s/, "")}</h3>;
        if (/^#\s/.test(t)) return <h2 key={i} className="text-[21px] font-bold text-ink">{t.replace(/^#\s/, "")}</h2>;
        if (/^[-*]\s/.test(t)) return <ul key={i} className="list-disc pl-5 grid gap-1">{t.split("\n").map((l, j) => <li key={j}>{withLinks(l.replace(/^[-*]\s/, ""))}</li>)}</ul>;
        return <p key={i}>{withLinks(t.replace(/\*\*(.+?)\*\*/g, "$1"))}</p>;
      })}
    </div>
  );
}

function CopyButton({ label, text }: { label: string; text: string }) {
  const [done, setDone] = useState(false);
  return (
    <Button size="sm" onClick={async () => { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1500); }}>
      {done ? <Check className="size-3.5 text-ok" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}{done ? "Copied" : label}
    </Button>
  );
}

function mdToHtml(md: string) {
  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  return md.split(/\n{2,}/).map((b) => {
    const t = b.trim();
    if (/^###\s/.test(t)) return `<h3>${esc(t.slice(4))}</h3>`;
    if (/^##\s/.test(t)) return `<h2>${esc(t.slice(3))}</h2>`;
    if (/^#\s/.test(t)) return `<h1>${esc(t.slice(2))}</h1>`;
    if (/^[-*]\s/.test(t)) return `<ul>${t.split("\n").map((l) => `<li>${esc(l.replace(/^[-*]\s/, ""))}</li>`).join("")}</ul>`;
    return `<p>${esc(t)}</p>`;
  }).join("\n");
}

export function SeoPreview({ a }: { a: Asset }) {
  const m = a.meta as { title?: string; meta_description?: string; slug?: string; outline?: string[]; faq?: { question: string; answer: string }[]; faq_schema?: unknown };
  const faqJson = typeof m.faq_schema === "string" ? m.faq_schema : JSON.stringify(m.faq_schema ?? {}, null, 2);
  const faqMd = (m.faq ?? []).map((f) => `### ${f.question}\n\n${f.answer}`).join("\n\n");
  const fullMd = `# ${m.title ?? ""}\n\n${a.body ?? ""}\n\n## FAQ\n\n${faqMd}`;
  return (
    <div className="grid gap-4">
      <div className="rounded-lg border border-line bg-surface-2 px-4 py-3 max-w-[40rem]">
        <p className="text-[13px] text-ink-3">sbl.so › {m.slug ?? "…"}</p>
        <p className="text-[18px] text-ch-seo font-medium" style={{ color: "var(--ch-seo-text)" }}>{m.title}</p>
        <p className="text-[14px] text-ink-2">{m.meta_description}</p>
      </div>
      <div className="rounded-lg border border-line bg-surface px-6 py-5 text-[15px] leading-relaxed text-ink max-h-[28rem] overflow-y-auto">
        <h2 className="text-[24px] font-bold tracking-[-0.01em] mb-3">{m.title}</h2>
        <Markdown md={a.body ?? ""} />
        {m.faq && m.faq.length > 0 && (
          <div className="mt-6 border-t border-line pt-4">
            <h3 className="text-[18px] font-semibold mb-2">Frequently asked questions</h3>
            {m.faq.map((f, i) => (
              <details key={i} className="border-b border-line py-2.5" open={i === 0}>
                <summary className="cursor-pointer font-medium">{f.question}</summary>
                <p className="mt-1.5 text-ink-2">{f.answer}</p>
              </details>
            ))}
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <CopyButton label="Copy HTML" text={mdToHtml(fullMd)} />
        <CopyButton label="Copy markdown" text={fullMd} />
        <CopyButton label="Copy FAQ JSON-LD" text={`<script type="application/ld+json">\n${faqJson}\n</script>`} />
      </div>
    </div>
  );
}

export function VideoPreview({ a }: { a: Asset }) {
  const sb = (a.meta.storyboard as { scene: number; seconds: number; on_screen_text: string; visual: string; voiceover: string }[] | undefined) ?? [];
  const cover = a.media?.find((m) => m.url.includes("/api/og/cover"));
  return (
    <div className="grid grid-cols-1 md:grid-cols-[13rem_1fr] gap-5 items-start">
      <div className="mx-auto w-[13rem] aspect-[9/16] rounded-[1.75rem] border-[6px] border-ink bg-ink overflow-hidden">
        {sb.length ? <VideoPlayer storyboard={sb} /> : cover ? <MediaImg url={cover.url} alt={cover.alt} cover /> : <div className="grid h-full place-items-center p-4 text-center text-on-ink text-[15px] font-semibold">{String(a.meta.cover_text ?? a.hook ?? "")}</div>}
      </div>
      <div className="min-w-0">
        <p className="text-[13.5px] text-ink-3 mb-2">
          Preview of the storyboard ({sb.reduce((n, s) => n + Number(s.seconds), 0)}s, 1080×1920, captions on screen, no voiceover audio). The MP4 is rendered on a laptop, not here:{" "}
          <code className="rounded bg-sunken px-1.5 py-0.5 text-[12.5px] text-ink-2">npm run video -- {a.id}</code>. Then upload it to YouTube Shorts or Instagram Reels by hand.
        </p>
        <ol className="grid gap-2">
          {sb.map((s) => (
            <li key={s.scene} className="grid grid-cols-[3.5rem_1fr] gap-3 rounded-lg border border-line bg-surface px-3 py-2.5 text-[14px]">
              <span className="text-ink-3 tnum">{s.scene} · {s.seconds}s</span>
              <div><p className="font-semibold text-ink">“{s.on_screen_text}”</p><p className="text-ink-2">{s.voiceover}</p><p className="text-ink-3 text-[13px]">{s.visual}</p></div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

export function AdsPreview({ a }: { a: Asset }) {
  const v = (a.meta.variants as { persona: string; headline: string; primary_text: string; cta: string; creative_brief: string }[] | undefined) ?? [];
  const img = a.media?.[0];
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
      {v.map((x, i) => (
        <div key={i} className="rounded-lg border border-line bg-surface overflow-hidden flex flex-col">
          <div className="px-3 pt-3 text-[12.5px] text-ink-3">SBL.so · Sponsored · for {x.persona}</div>
          <p className="px-3 py-2 text-[14.5px] text-ink">{x.primary_text} <span className={`text-[12px] tnum ${x.primary_text.length > 125 ? "text-danger" : "text-ink-3"}`}>({x.primary_text.length}/125)</span></p>
          {img && <MediaImg url={img.url} alt={img.alt} />}
          <div className="flex items-center justify-between gap-2 px-3 py-2.5 bg-surface-2 border-t border-line mt-auto">
            <p className="text-[14.5px] font-semibold text-ink leading-tight">{x.headline} <span className={`text-[12px] font-normal tnum ${x.headline.length > 40 ? "text-danger" : "text-ink-3"}`}>({x.headline.length}/40)</span></p>
            <span className="shrink-0 rounded-md border border-line-strong px-2.5 py-1 text-[13px] font-medium text-ink">{x.cta}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function MediaImg({ url, alt, cover }: { url: string; alt: string; cover?: boolean }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <div className="grid place-items-center aspect-square bg-sunken text-[13px] text-ink-3 p-4 text-center">Image failed to load</div>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt={alt} loading="lazy" onError={() => setFailed(true)} className={cover ? "h-full w-full object-cover" : "w-full h-auto block"} />;
}
