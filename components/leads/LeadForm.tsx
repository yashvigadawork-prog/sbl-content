"use client";
import { useState } from "react";
import { motion } from "motion/react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui";
import { postJSON, ApiError } from "@/lib/api-client";
import { base } from "@/lib/motion";

const field = "mt-1.5 w-full rounded-lg border border-line-strong bg-surface px-3 text-[15px] text-ink placeholder:text-ink-3 focus:outline-none focus:ring-2 focus:ring-ink/15";

export function LeadForm({ campaignId, code }: { campaignId: string; code: string | null }) {
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [error, setError] = useState<string | null>(null);
  const [crm, setCrm] = useState<string | null>(null);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setError(null); setState("sending");
    try {
      const r = await postJSON<{ hubspotError?: string }>("/api/leads", { campaignId, code: code ?? undefined, ...f, company: f.company || undefined, message: f.message || undefined });
      setCrm(r.hubspotError ? `Saved, but the CRM sync failed: ${r.hubspotError}` : null);
      setState("done");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : String(err));
      setState("idle");
    }
  }

  if (state === "done") {
    return (
      <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={base} className="mt-8 rounded-xl border border-line bg-surface p-6 shadow-1" role="status">
        <p className="flex items-center gap-2 text-[17px] font-semibold text-ink"><Check className="size-5 text-ok" aria-hidden /> Thanks, we&apos;ve got it.</p>
        <p className="mt-2 text-[15px] text-ink-2">Shubham&apos;s team will reply to your email.</p>
        {crm && <p className="mt-3 text-[13px] text-danger">{crm}</p>}
      </motion.div>
    );
  }

  return (
    <form onSubmit={submit} className="mt-8 space-y-4 rounded-xl border border-line bg-surface p-6 shadow-1" noValidate={false}>
      <label className="block text-[14px] font-medium text-ink-2">Name
        <input name="name" required autoComplete="name" className={`${field} h-11`} />
      </label>
      <label className="block text-[14px] font-medium text-ink-2">Work email
        <input name="email" type="email" required autoComplete="email" className={`${field} h-11`} />
      </label>
      <label className="block text-[14px] font-medium text-ink-2">Company <span className="font-normal text-ink-3">(optional)</span>
        <input name="company" autoComplete="organization" className={`${field} h-11`} />
      </label>
      <label className="block text-[14px] font-medium text-ink-2">What are you trying to do? <span className="font-normal text-ink-3">(optional)</span>
        <textarea name="message" rows={3} className={`${field} py-2.5`} />
      </label>
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />
      {error && <p className="text-[14px] text-danger" role="alert">{error}</p>}
      <Button type="submit" variant="primary" size="lg" className="w-full" loading={state === "sending"}>Send</Button>
      <p className="text-[12.5px] text-ink-3">We use your details only to reply. No newsletter unless you ask.</p>
    </form>
  );
}
