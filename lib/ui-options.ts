/** UI labels for choices. Persona letters follow icp.md; objectives follow company.md §9. */
export const PERSONA_OPTIONS = [
  { value: "A", label: "Agency owner", hint: "Persona A: outbound agency owner" },
  { value: "B", label: "Founder", hint: "Persona B: B2B founder doing founder-led sales" },
  { value: "C", label: "SDR lead", hint: "Persona C: SDR or sales team lead" },
  { value: "D", label: "Indian SMB", hint: "Persona D: Indian SMB selling on WhatsApp" },
  { value: "E", label: "Coach / creator", hint: "Persona E: coach, consultant or creator" },
] as const;
export type PersonaKey = (typeof PERSONA_OPTIONS)[number]["value"];
export const personaLabel = (k: string | null | undefined) => PERSONA_OPTIONS.find((p) => p.value === k)?.label ?? k ?? "—";

export const OBJECTIVE_OPTIONS = [
  { value: "trial sign-ups", label: "Trial sign-ups" },
  { value: "activation (first campaign launched)", label: "Activation" },
  { value: "grow the owned email list", label: "Email list growth" },
] as const;

export const EFFORT_OPTIONS = [
  { value: "lean", label: "Lean", hint: "Primary channels only" },
  { value: "standard", label: "Standard", hint: "Primary + secondary" },
  { value: "aggressive", label: "Aggressive", hint: "All three tiers" },
] as const;

/** company.md §8 demo inputs. */
export const EXAMPLE_SOURCES = [
  { label: "Safest LinkedIn outreach tool", url: "https://sbl.so/questions/safest-linkedin-outreach-tool-avoid-ban/" },
  { label: "Program LinkedIn messages guide", url: "https://sbl.so/linkedin/program-linkedin-messages-guide/" },
  { label: "MeetAlfred alternatives", url: "https://sbl.so/linkedin/meetalfred-alternatives-linkedin-automation/" },
];

export const AWARENESS_LABEL: Record<string, string> = {
  problem_aware: "Problem-aware", solution_aware: "Solution-aware", product_aware: "Product-aware", customer: "Customer",
};
