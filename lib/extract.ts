import { Readability } from '@mozilla/readability';
import { parseHTML } from 'linkedom';

export const BROWSER_UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

/** Fetches a page and returns its readable title and text. Throws with a clear message on failure. */
export async function extractFromUrl(url: string): Promise<{ title: string; text: string }> {
  let res: Response;
  try {
    res = await fetch(url, {
      headers: { 'User-Agent': BROWSER_UA, Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8' },
      signal: AbortSignal.timeout(10_000),
      cache: 'no-store',
      redirect: 'follow',
    });
  } catch (e) {
    const reason = e instanceof Error && e.name === 'TimeoutError' ? 'timed out after 10s' : (e as Error)?.message;
    throw new Error(`Could not fetch ${url}: ${reason}`);
  }
  if (!res.ok) throw new Error(`Fetching ${url} failed with HTTP ${res.status}`);

  const { document } = parseHTML(await res.text());
  const article = new Readability(document as unknown as Document).parse();
  const text = (article?.textContent ?? '')
    .replace(/[ \t ]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (text.length < 100) throw new Error(`No readable article content found at ${url}`);
  const title = (article?.title || document.title || url).trim();
  return { title, text };
}
