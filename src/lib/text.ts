export type Segment = { text: string; start: number; end: number };

const ABBREVIATION = /\b(?:rs|e\.g|i\.e|approx|mr|mrs|ms|dr|vs|no|st)\.$/i;

/**
 * Joins lines that were wrapped mid-sentence, and puts "1. … 2. … 3. …" written in one line on separate lines.
 * Same length as the input, so offsets still match.
 */
export const joinWrapped = (text: string) => {
  const joined = text.replace(/\r?\n(?=[ \t]*[a-z(])/g, (m) => " ".repeat(m.length));
  return /\s1[.)]\s+\S[^]*?\s2[.)]\s+\S/.test(` ${joined}`) ? joined.replace(/\s(?=\d{1,2}[.)]\s+[A-Za-z])/g, "\n") : joined;
};

/** Splits into sentences and lines, keeping offsets into the original text. */
export function sentences(original: string): Segment[] {
  const text = joinWrapped(original);
  const out: Segment[] = [];
  let from = 0;
  const push = (to: number) => {
    const raw = original.slice(from, to);
    const lead = raw.length - raw.trimStart().length;
    const trimmed = raw.trim();
    if (trimmed) out.push({ text: trimmed, start: from + lead, end: from + lead + trimmed.length });
    from = to;
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (c === "\n" || c === ";") push(i + 1);
    else if (/[.!?]/.test(c) && (i + 1 === text.length || /[\s"')]/.test(text[i + 1]!))) {
      if (/^\s*\d{1,2}\.$/.test(text.slice(from, i + 1))) continue;
      if (c === "." && ABBREVIATION.test(text.slice(from, i + 1))) continue;
      push(i + 1);
    }
  }
  push(text.length);
  return out;
}

export type Signals = { negated: boolean; hedge: string | null; context: string | null };

const APOS = "['\u2019]";
const NEGATOR = new RegExp(
  `\\b(?:(?:do(?:es)?n${APOS}?t|do(?:es)? not|did(?:n${APOS}?t| not)) (?:really |actually )?(?:need|want|require|include|add)|no need (?:for|of|to have)|without|skip|exclude|leave out|not (?:looking for|interested in)|no(?! later| more than| less than| rush| idea| problem| issue|t\\b))\\b`, "gi");
const NEGATED_AFTER = new RegExp(
  `^[^,.;!?\\n]{0,12}\\b(?:(?:is|are) not|isn${APOS}?t|aren${APOS}?t|not) (?:needed|required|necessary|wanted|part of)|^[^,.;!?\\n]{0,12}\\bout of scope`, "i");
const HEDGE_BEFORE = new RegExp(
  `\\b(?:maybe|perhaps|possibly|might|probably|not sure(?: about| if)?|thinking (?:of|about)(?! (?:getting|building|making|creating|having))|something like|ideally|eventually|(?:would|could) be (?:nice|good|great)(?: to have)?|nice to have|considering|either)\\b`, "gi");
const HEDGE_AFTER =
  /^[^,.;!?\n]{0,40}\b(?:if possible|if you can|or something|or whatever|later(?: on)?|eventually|optional|at some point|in (?:the )?future|(?:would|could) be (?:nice|good|great)|nice to have|phase (?:2|two)|maybe(?=\s*(?:[,.;!?]|$)))\b/i;
const CONTEXT = new RegExp(
  `\\b(?:current(?:ly)?|existing|old|previous|already (?:have|has|got)|used to have|competitors?(?:${APOS}s?)?|they have|(?:do|does)(?:n${APOS}?t| not) have|have no|(?:saw|loved|liked|love|seen) (?:your|the|how|what)|(?:last|previous|old|other) (?:developer|designer|agency|freelancer|company|vendor)|gave us|bad experience)\\b`, "gi");
const UNCHANGED = /^[^,.;!?\n]{0,15}\b(?:(?:stays?|remains?) (?:as (?:it )?is|the same)|(?:is|are) (?:already )?(?:fine|ok|okay|done|ready|working)\b)/i;
/** Words that start a new thought, ending the reach of an earlier "no" or "maybe". */
const BREAK = /\b(?:but|just|only|instead|however|although|though|we need|i need|want|should|must|please|include|and (?:a|an|we|i|also)|also|so)\b|\bneed\b/i;

const REWORK = /\b(?:re-?design|re-?vamp|re-?build|refresh|update|improve|migrate)(?:ing)?\s+(?:of\s+)?(?:(?:our|my|the)\s+)?(?:existing|current|old)\b/gi;

function reaches(before: string, re: RegExp): string | null {
  let last: RegExpExecArray | null = null;
  re.lastIndex = 0;
  for (let m = re.exec(before); m; m = re.exec(before)) last = m;
  if (!last) return null;
  return BREAK.test(before.slice(last.index + last[0].length)) ? null : last[0];
}

/** Reads the sentence around a span for words that change what it means. */
export function signalsAt(original: string, start: number, end: number): Signals {
  const request = joinWrapped(original);
  const s = sentences(original).find((x) => start >= x.start && start < x.end);
  if (!s) return { negated: false, hedge: null, context: null };
  const before = request.slice(s.start, start);
  const after = request.slice(end, s.end);
  const own = request.slice(start, end);
  // In "redesign our existing site with a blog", "existing" describes the site, not the blog.
  const context = reaches(before.replace(REWORK, ""), CONTEXT) ?? after.match(UNCHANGED)?.[0].trim() ?? null;
  return {
    negated: (!context && reaches(before, NEGATOR) !== null) || NEGATED_AFTER.test(after),
    hedge: reaches(before, HEDGE_BEFORE) ?? after.match(HEDGE_AFTER)?.[0].trim().split(/\s+/).slice(-3).join(" ")
      ?? (own.match(HEDGE_BEFORE)?.[0] ?? null),
    context,
  };
}
