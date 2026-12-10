"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { PenLine, LayoutPanelTop, ChartNoAxesColumn, Presentation, PlugZap, type LucideIcon } from "lucide-react";
import { APP_NAME, APP_SUBTITLE } from "@/lib/constants";
import { cn } from "@/lib/cn";

interface NavItem { href: string; label: string; match: (p: string, q: URLSearchParams) => boolean }
interface Bucket { n: number; label: string; question: string; Icon: LucideIcon; items: NavItem[] }

/** Four MECE buckets (DESIGN_SPEC §2); every screen belongs to exactly one. */
const BUCKETS: Bucket[] = [
  { n: 1, label: "Create", question: "What are we distributing?", Icon: PenLine, items: [
    { href: "/", label: "New campaign", match: (p, q) => p === "/" && !q.get("inspire") },
    { href: "/?inspire=1", label: "Inspire me", match: (p, q) => p === "/" && !!q.get("inspire") },
  ] },
  { n: 2, label: "Plan & Produce", question: "Where does it go, and what does it say?", Icon: LayoutPanelTop, items: [
    { href: "/campaigns", label: "Campaigns", match: (p) => p.startsWith("/campaigns") && !p.endsWith("/results") },
  ] },
  { n: 3, label: "Measure", question: "What happened, and what did it bring in?", Icon: ChartNoAxesColumn, items: [
    { href: "/dashboard", label: "Dashboard", match: (p) => p.startsWith("/dashboard") || p.endsWith("/results") },
    { href: "/leads", label: "Leads (CRM)", match: (p) => p.startsWith("/leads") },
  ] },
  { n: 4, label: "Report", question: "What do we tell Shubham?", Icon: Presentation, items: [
    { href: "/reports", label: "Reports", match: (p, q) => p.startsWith("/reports") && !q.get("email") },
    { href: "/reports?email=1", label: "Stakeholder email", match: (p, q) => p.startsWith("/reports") && !!q.get("email") },
  ] },
];

export function Sidebar() {
  const path = usePathname();
  const q = useSearchParams();
  return (
    <aside className="print:hidden hidden lg:flex w-[264px] shrink-0 flex-col border-r border-line bg-surface-2 h-dvh sticky top-0">
      <div className="px-5 pt-5 pb-6">
        <Link href="/" className="block">
          <span className="block text-[17px] font-bold tracking-[-0.01em] text-ink leading-tight">{APP_NAME}</span>
          <span className="block text-[13px] text-ink-3 mt-0.5">{APP_SUBTITLE}</span>
        </Link>
      </div>
      <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 flex flex-col gap-5">
        {BUCKETS.map((b) => (
          <div key={b.n} title={b.question}>
            <div className="flex items-center gap-2.5 px-2 mb-1.5">
              <span className="grid size-6 place-items-center rounded-md bg-sunken text-ink-2">
                <b.Icon className="size-3.5" strokeWidth={2} aria-hidden />
              </span>
              <span className="text-[13.5px] font-semibold text-ink-2">
                <span className="tnum text-ink-3 mr-1">{b.n}</span>{b.label}
              </span>
            </div>
            <ul className="flex flex-col">
              {b.items.map((it) => {
                const active = it.match(path, q);
                return (
                  <li key={it.href}>
                    <Link
                      href={it.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center h-9 pl-[2.6rem] pr-3 rounded-lg text-[15px] transition-colors",
                        active ? "bg-surface text-ink font-semibold shadow-1 border border-line" : "text-ink-2 hover:text-ink hover:bg-sunken",
                      )}
                    >
                      {it.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
      <div className="px-3 py-3 border-t border-line">
        <Link
          href="/integrations"
          aria-current={path.startsWith("/integrations") ? "page" : undefined}
          className={cn(
            "flex items-center gap-2.5 h-9 px-2 rounded-lg text-[15px] transition-colors",
            path.startsWith("/integrations") ? "bg-surface text-ink font-semibold shadow-1 border border-line" : "text-ink-2 hover:text-ink hover:bg-sunken",
          )}
        >
          <PlugZap className="size-4" aria-hidden /> Integrations
        </Link>
      </div>
    </aside>
  );
}
