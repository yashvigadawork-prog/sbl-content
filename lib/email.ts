/** Email bodies (INTEGRATIONS §4): HTML + plain text, footer `Ref: SBL-<code> · Unsubscribe`. Pure, so preview and send match. */
interface EmailParts { body: string | null; meta: Record<string, unknown>; source_url?: string | null }

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const linkify = (s: string) => s.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" style="color:#4f46e5">$1</a>');

function fullText(a: EmailParts) {
  const snippets = (a.meta.snippets as string[] | undefined) ?? [];
  return [a.body ?? "", ...snippets.map((s, i) => `${i + 1}. ${s}`)].join("\n\n").trim();
}

export function refLine(code: string | null) {
  return `Ref: SBL-${code ?? "XXXXXXX"} · Unsubscribe: reply "unsubscribe" and we'll remove you.`;
}

export function emailText(a: EmailParts, code: string | null) {
  const orig = a.source_url ? `\n\nOriginal: ${a.source_url}` : "";
  return `${fullText(a)}${orig}\n\n--\n${refLine(code)}`;
}

export function emailHtml(a: EmailParts, code: string | null) {
  const paras = fullText(a).split(/\n{2,}/).map((p) => `<p style="margin:0 0 14px">${linkify(esc(p)).replace(/\n/g, "<br>")}</p>`).join("");
  const orig = a.source_url ? `<p style="margin:0 0 14px;color:#6b6c73">Original: ${linkify(esc(a.source_url))}</p>` : "";
  return `<!doctype html><html><body style="margin:0;background:#f5f4f1"><div style="max-width:600px;margin:0 auto;padding:28px 24px;font:15px/1.6 -apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#16171b;background:#ffffff">${paras}${orig}<hr style="border:0;border-top:1px solid #e4e2dc;margin:22px 0 12px"><p style="margin:0;font-size:12.5px;color:#6b6c73">${esc(refLine(code))}</p></div></body></html>`;
}
