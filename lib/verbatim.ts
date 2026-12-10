/** Collapses whitespace and straightens curly quotes so "verbatim" survives copy-paste differences. */
export const normaliseText = (s: string) =>
  s
    .replace(/[‘’‚‛′]/g, "'")
    .replace(/[“”„‟″]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();

/** Keeps only facts whose source_sentence appears verbatim (after normalising) in the source. */
export function keepVerbatimFacts<T extends { source_sentence: string }>(facts: T[], source: string): T[] {
  const src = normaliseText(source);
  return facts.filter((f) => {
    const s = normaliseText(f.source_sentence);
    return s.length > 0 && src.includes(s);
  });
}
