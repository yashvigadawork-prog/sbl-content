/** Pollinations image URL (INTEGRATIONS §6). Prompts are abstract/office imagery: never real people, logos or brand marks. */
export function pollinationsUrl(prompt: string, seed: number, w = 1200, h = 1200) {
  const safe = `${prompt}. Abstract editorial illustration or empty modern office scene. No people, no faces, no logos, no text, no brand marks.`;
  const q = new URLSearchParams({ width: String(w), height: String(h), seed: String(seed), model: "flux" });
  if (process.env.POLLINATIONS_TOKEN) { q.set("nologo", "true"); q.set("token", process.env.POLLINATIONS_TOKEN); }
  return `https://image.pollinations.ai/prompt/${encodeURIComponent(safe.slice(0, 600))}?${q.toString()}`;
}
