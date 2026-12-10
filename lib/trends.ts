import { DOMParser } from 'linkedom';
import { hasDb } from './db';
import { BROWSER_UA } from './extract';
import type { TrendItem } from './prompts';
import { setState } from './state';

export type Signal = TrendItem; // {title, url, source, date}
export type FeedStatus = { domain: string; ok: boolean; url?: string };

// INTEGRATIONS.md §7
export const DEFAULT_KEYWORDS = [
  'LinkedIn automation',
  'cold email',
  'AI SDR',
  'outbound sales',
  'LinkedIn outreach',
  'lead generation',
];
export const COMPETITOR_DOMAINS = [
  'heyreach.io',
  'expandi.io',
  'dripify.io',
  'waalaxy.com',
  'salesforge.ai',
  'smartlead.ai',
  'instantly.ai',
  'artisan.co',
  '11x.ai',
  'aisdr.com',
  'gojiberry.ai',
];
const FEED_PATHS = ['/feed', '/rss.xml', '/blog/rss.xml'];
const MAX_SIGNALS = 60;
const DAY = 86_400_000;

type HNHit = { title?: string | null; url?: string | null; objectID: string; created_at?: string };

async function hackerNews(keyword: string): Promise<Signal[]> {
  try {
    const res = await fetch(
      `https://hn.algolia.com/api/v1/search_by_date?query=${encodeURIComponent(keyword)}&tags=story&hitsPerPage=10`,
      { signal: AbortSignal.timeout(6000), cache: 'no-store' },
    );
    if (!res.ok) return [];
    const { hits = [] } = (await res.json()) as { hits?: HNHit[] };
    const cutoff = Date.now() - 30 * DAY;
    return hits
      .filter((h) => h.title && h.created_at && Date.parse(h.created_at) >= cutoff)
      .map((h) => ({
        title: h.title!,
        url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
        source: 'Hacker News',
        date: h.created_at!,
      }));
  } catch {
    return [];
  }
}

const isoDate = (s: string | null | undefined) => {
  const t = s ? Date.parse(s.trim()) : NaN;
  return Number.isNaN(t) ? '' : new Date(t).toISOString();
};

/** Parses RSS <item> or Atom <entry> elements; returns the 5 most recent. */
function parseFeed(xml: string, feedUrl: string, domain: string): Signal[] {
  const doc = new DOMParser().parseFromString(xml, 'text/xml');
  const nodes = [...doc.querySelectorAll('item'), ...doc.querySelectorAll('entry')];
  const items: Signal[] = [];
  for (const n of nodes) {
    const title = n.querySelector('title')?.textContent?.trim();
    const linkEl = n.querySelector('link[rel="alternate"]') ?? n.querySelector('link');
    const rawLink = linkEl?.getAttribute('href') || linkEl?.textContent?.trim();
    if (!title || !rawLink) continue;
    let url: string;
    try {
      url = new URL(rawLink, feedUrl).href;
    } catch {
      continue;
    }
    const date = isoDate(
      n.querySelector('pubDate')?.textContent ??
        n.querySelector('published')?.textContent ??
        n.querySelector('updated')?.textContent ??
        n.getElementsByTagName('dc:date')[0]?.textContent,
    );
    items.push({ title, url, source: domain, date });
  }
  return items.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
}

/** Tries each feed path in turn (4s timeout each); first one that parses to items wins. */
async function competitorFeed(domain: string): Promise<{ status: FeedStatus; items: Signal[] }> {
  for (const path of FEED_PATHS) {
    const url = `https://${domain}${path}`;
    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(4000),
        cache: 'no-store',
        headers: {
          'User-Agent': BROWSER_UA, // some sites answer Node's default UA much slower
          Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9',
        },
      });
      if (!res.ok) continue;
      const body = await res.text();
      if (!/<(rss|feed|rdf:RDF)[\s>]/i.test(body)) continue;
      const items = parseFeed(body, res.url || url, domain);
      if (items.length) return { status: { domain, ok: true, url }, items };
    } catch {
      // silently skip: a failure is fine (INTEGRATIONS.md §7)
    }
  }
  return { status: { domain, ok: false }, items: [] };
}

/**
 * Live trend signals: Hacker News (last 30 days) + competitor blog RSS.
 * Bluesky (optional per INTEGRATIONS.md §7) is skipped: @atproto/api is not installed.
 */
export async function getSignals(keywords: string[] = DEFAULT_KEYWORDS): Promise<{ signals: Signal[]; feeds: FeedStatus[] }> {
  const [hn, rss] = await Promise.all([
    Promise.all(keywords.map(hackerNews)),
    Promise.all(COMPETITOR_DOMAINS.map(competitorFeed)),
  ]);
  const feeds = rss.map((r) => r.status);

  const seen = new Set<string>();
  const signals = [...hn.flat(), ...rss.flatMap((r) => r.items)]
    .filter((s) => !seen.has(s.url) && seen.add(s.url))
    .sort((a, b) => b.date.localeCompare(a.date)) // newest first; undated ('') last
    .slice(0, MAX_SIGNALS);

  if (hasDb()) await setState('rss_status', feeds).catch((e) => console.error('rss_status not saved', e));
  return { signals, feeds };
}
