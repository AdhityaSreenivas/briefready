import { missingDecisions } from "./decisions";
import { locateQuote } from "./quote";
import { extractWithRules } from "./rules";
import { sentences, signalsAt } from "./text";
import { candidateSchema, type Candidate, type Item, type Review } from "./types";
import { VAGUE_TERMS } from "./vague";

type Loose = Omit<Item, "id">;

const STOP = new Set("a an and are as at be by can client clients builder do for from have in is it its of on or our page pages section that the their them they this to use used user users we will with you your s size deadline budget goal around".split(" "));
const stem = (w: string) => w.replace(/(?:ings?|ies|es|s|ed|y|e)$/, "");
const contentWords = (s: string) =>
  (s.toLowerCase().replace(/[\u2018\u2019]/g, "'").match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => !STOP.has(w)).map(stem).filter(Boolean);

const hasVagueWord = (s: string) => VAGUE_TERMS.some((t) => { t.re.lastIndex = 0; const hit = t.re.test(s); t.re.lastIndex = 0; return hit; });

/**
 * Decides whether an AI point has earned "Confirmed". A real quote is needed but not enough:
 * the label must be backed by the quote, and nothing around it may negate or soften it.
 */
export function whyNotConfirmed(request: string, c: Pick<Candidate, "label" | "category">, start: number, end: number): string | null {
  const quote = request.slice(start, end);
  const inQuote = new Set(contentWords(quote));
  const inLabel = contentWords(c.label);
  const numbers = (s: string): string[] => s.replace(/(?<=\d),(?=\d)/g, "").match(/\d+/g) ?? [];
  const quoted = new Set(numbers(quote));
  if (numbers(c.label).some((n) => !quoted.has(n))) return "The label has a number the client didn’t write.";
  if (inLabel.length && !inLabel.some((w) => inQuote.has(w) || [...inQuote].some((q) => q.length > 3 && w.length > 3 && (q.startsWith(w) || w.startsWith(q)))))
    return "The quoted words don’t clearly say this.";
  if (hasVagueWord(c.label)) return "The wording can be read in more than one way.";
  const s = signalsAt(request, start, end);
  if (s.negated && !/\b(?:no|not|without|exclude\w*)\b/i.test(c.label)) return "The client may be saying they don’t want this.";
  if (s.hedge) return `“${s.hedge}” leaves this undecided.`;
  if (s.context) return `“${s.context}” suggests this may describe what exists today.`;
  return null;
}

/** Checks every AI point against the client's text. Points without a real quote are discarded. */
export function verifyCandidates(request: string, raw: unknown[]): { items: Loose[]; rejected: number } {
  const items: Loose[] = [];
  let rejected = 0;
  for (const r of raw) {
    const parsed = candidateSchema.safeParse(r);
    const span = parsed.success ? locateQuote(request, parsed.data.quote) : null;
    if (!parsed.success || !span) { rejected++; continue; }
    const c = parsed.data;
    const doubt = c.status === "confirmed" ? whyNotConfirmed(request, c, span.start, span.end) : null;
    const status = c.status === "confirmed" && !doubt ? "confirmed" : "unclear";
    items.push({
      category: c.category, topic: c.topic ?? null, label: c.label, status, ...span, origin: "ai",
      reason: status === "confirmed" ? null : doubt ?? c.reason ?? "This can be read in more than one way.",
      question: status === "confirmed" ? null : c.question ?? `You wrote “${span.quote}”. Can you say more about what you mean?`,
    });
  }
  return { items, rejected };
}

const key = (s: string) => contentWords(s).sort().join(" ");
const overlap = (a: Loose, b: Loose) => {
  if (a.start === null || b.start === null) return 0;
  const shared = Math.min(a.end!, b.end!) - Math.max(a.start, b.start);
  return shared <= 0 ? 0 : shared / Math.min(a.end! - a.start, b.end! - b.start);
};

/** Combines rule and AI points. When they disagree about the same words, the more cautious status wins. */
export function mergeItems(rules: Loose[], ai: Loose[]): Loose[] {
  const out = [...rules];
  for (const a of ai) {
    const twin = out.findIndex((r) =>
      (r.category === a.category && key(r.label) === key(a.label)) ||
      (overlap(r, a) >= 0.8 && (r.category === a.category || (r.topic !== null && r.topic === a.topic))));
    if (twin < 0) { out.push(a); continue; }
    const r = out[twin]!;
    if (r.status === "confirmed" && a.status === "unclear" && r.origin === "rule") out[twin] = { ...a, label: r.label, topic: r.topic ?? a.topic };
  }
  return out;
}

const ORDER = ["deliverable", "feature", "responsibility", "date", "constraint", "detail"];
const RANK = { confirmed: 0, unclear: 1, missing: 2 };

function dedupe(items: Loose[]): Loose[] {
  const seen = new Map<string, Loose>();
  for (const i of items) {
    // Vague words stay separate: each one is its own thing to clear up.
    const k = `${i.category}|${i.label.toLowerCase()}|${i.status === "unclear" ? i.quote?.toLowerCase() : ""}`;
    if (!seen.has(k)) seen.set(k, i);
  }
  const all = [...seen.values()];
  // "Our last site had no search… we want property search": the clear request answers the background mention.
  return all.filter((i) => !(i.status === "unclear" && (i.category === "feature" || i.category === "deliverable") &&
    all.some((o) => o.status === "confirmed" && o.category === i.category && o.label.toLowerCase() === i.label.toLowerCase())));
}

const CHATTER = /^(?:hi|hey|hello|dear|thanks?|thank you|regards|cheers|best|please let me know|let me know|looking forward|hope|good (?:morning|afternoon|evening))\b/i;

/** Sentences with real content that produced no item, so a person can read them. */
function unsortedLines(request: string, items: Loose[]) {
  const used = (start: number, end: number) => items.some((i) => i.start !== null && i.start < end && start < i.end!);
  const words = (t: string) => t.split(/\s+/).length;
  return sentences(request).flatMap((s) => {
    if (words(s.text) < 3 || CHATTER.test(s.text)) return [];
    if (!used(s.start, s.end)) return [s];
    // Part of the sentence was understood. Show the parts between commas that were not.
    const out: typeof s[] = [];
    let at = s.start;
    for (const part of request.slice(s.start, s.end).split(/(?<=[,:])\s/)) {
      const end = at + part.length;
      if (words(part) >= 4 && !CHATTER.test(part) && !used(at, end)) out.push({ text: part.replace(/[,:]$/, ""), start: at, end: part.match(/[,:]$/) ? end - 1 : end });
      at = end + 1;
    }
    return out;
  });
}

const TO_THE_TOOL = /\b(?:ignore|disregard|forget)\b.{0,30}\b(?:instructions?|rules|prompts?)\b|\bsystem prompt\b|\b(?:mark|label|set|treat)\b.{0,40}\b(?:as )?(?:confirmed|missing|unclear)\b|\byou are (?:now )?(?:an?|the) (?:ai|assistant|model)\b/i;

/** Text that tries to steer the tool is never a client decision, whoever extracted it. */
function distrustInstructions(request: string, items: Loose[]): Loose[] {
  const lines = sentences(request).filter((s) => TO_THE_TOOL.test(s.text));
  if (!lines.length) return items;
  return items.map((i) => i.status === "confirmed" && i.start !== null && lines.some((l) => i.start! < l.end && l.start < i.end!)
    ? { ...i, status: "unclear" as const, reason: "This line is written to the tool, not about the project.", question: `Did you mean “${i.quote}” as part of the project?` }
    : i);
}

export function buildReview(request: string, ai?: { points: unknown[] } | null, notice: string | null = null): Review {
  const rules: Loose[] = extractWithRules(request).map((d) => ({ ...d, origin: "rule" as const }));
  const checked = ai ? verifyCandidates(request, ai.points) : null;
  const found = distrustInstructions(request, dedupe(checked ? mergeItems(rules, checked.items) : rules));
  const all: Loose[] = [...found, ...missingDecisions(found.map((i) => ({ ...i, id: "" })))];
  const items: Item[] = all
    .sort((a, b) => ORDER.indexOf(a.category) - ORDER.indexOf(b.category) || RANK[a.status] - RANK[b.status] || (a.start ?? 1e9) - (b.start ?? 1e9))
    .map((i, n) => ({ ...i, id: `p${n + 1}` }));
  assertConfirmedHaveQuotes(request, items);
  return { request, items, unsorted: unsortedLines(request, items), mode: ai ? "ai" : "rules", rejected: checked?.rejected ?? 0, notice };
}

/** The one promise the product makes. If any code path breaks it, the item is downgraded. */
export function assertConfirmedHaveQuotes(request: string, items: Item[]) {
  for (const i of items) {
    if (i.status !== "confirmed" || i.confirmedByUser) continue;
    const real = i.quote !== null && i.start !== null && i.end !== null && request.slice(i.start, i.end) === i.quote;
    if (!real) { i.status = "unclear"; i.reason = "No matching words were found in the request."; }
  }
}
