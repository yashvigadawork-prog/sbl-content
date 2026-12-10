/** Pollinations images (INTEGRATIONS §6). Prompts are abstract/office imagery: never real people, logos or brand marks. */
const KEYED = "https://gen.pollinations.ai/image/";
const ANON = "https://image.pollinations.ai/prompt/";

/**
 * Candidate URLs, best first. With POLLINATIONS_TOKEN (an `sk_` key from enter.pollinations.ai) the keyed API is tried first
 * (no watermark); the anonymous endpoint is the fallback. URLs never contain the key, so they're safe to store.
 */
export function pollinationsSources(prompt: string, seed: number, w = 1200, h = 1200) {
  const safe = encodeURIComponent(`${prompt}. Abstract editorial illustration or empty modern office scene. No people, no faces, no logos, no text, no brand marks.`.slice(0, 600));
  const size = `width=${w}&height=${h}&seed=${seed}`;
  const anon = `${ANON}${safe}?${size}&model=flux`;
  return process.env.POLLINATIONS_TOKEN ? [`${KEYED}${safe}?${size}`, anon] : [anon];
}

export const isWatermarked = (url: string) => url.startsWith(ANON);

/** Fetches a stored source URL, adding the key header only for the keyed API. */
export function fetchPollinations(url: string, signal?: AbortSignal) {
  const headers: Record<string, string> = {};
  if (url.startsWith(KEYED) && process.env.POLLINATIONS_TOKEN) headers.Authorization = `Bearer ${process.env.POLLINATIONS_TOKEN}`;
  return fetch(url, { headers, signal });
}
