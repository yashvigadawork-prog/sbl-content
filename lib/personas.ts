/** Persona keys and labels from icp.md. */
export const PERSONAS = {
  A: 'Outbound agency owner',
  B: 'B2B founder doing founder-led sales',
  C: 'SDR or sales team lead',
  D: 'Indian SMB selling on WhatsApp',
  E: 'Coach, consultant or creator',
} as const;
export type PersonaKey = keyof typeof PERSONAS;
export const PERSONA_KEYS = Object.keys(PERSONAS) as PersonaKey[];

/** "Persona A: Outbound agency owner"; passes through anything that isn't a key. */
export const personaLabel = (p: string) =>
  p in PERSONAS ? `Persona ${p}: ${PERSONAS[p as PersonaKey]}` : p;
