export type Span = { start: number; end: number; quote: string };

const SAME: Record<string, string> = {
  "\u2018": "'", "\u2019": "'", "\u201B": "'", "`": "'",
  "\u201C": '"', "\u201D": '"',
  "\u2010": "-", "\u2011": "-", "\u2012": "-", "\u2013": "-", "\u2014": "-",
};
const INVISIBLE = /[\u200B-\u200D\u2060\uFEFF]/;

/** Lower-cases, straightens quotes and collapses spaces, remembering where each character came from. */
function normalise(text: string) {
  let out = "";
  const at: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const raw = text[i]!;
    if (INVISIBLE.test(raw)) continue;
    if (/\s/.test(raw)) {
      if (out && !out.endsWith(" ")) { out += " "; at.push(i); }
      continue;
    }
    // Keep one output character per input character so the index map stays exact.
    const lower = raw.toLowerCase();
    out += SAME[raw] ?? (lower.length === 1 ? lower : raw);
    at.push(i);
  }
  return { out, at };
}

const isWord = (c: string | undefined) => !!c && /[\p{L}\p{N}]/u.test(c);

/**
 * Finds a quote in the client's text. Case, spacing and curly quotes may differ; words may not.
 * Returns the client's own characters, or null when the quote is not there.
 */
export function locateQuote(request: string, quote: string): Span | null {
  const hay = normalise(request);
  const needle = normalise(quote).out.trim().replace(/^["']+|["']+$/g, "").trim();
  if (!isWord(needle.match(/[\p{L}\p{N}]/u)?.[0])) return null;
  let from = 0;
  while (true) {
    const i = hay.out.indexOf(needle, from);
    if (i < 0) return null;
    const j = i + needle.length;
    const cutsWord =
      (isWord(needle[0]) && isWord(hay.out[i - 1])) || (isWord(needle.at(-1)) && isWord(hay.out[j]));
    if (!cutsWord) {
      const start = hay.at[i]!;
      const end = hay.at[j - 1]! + 1;
      return { start, end, quote: request.slice(start, end) };
    }
    from = i + 1;
  }
}
