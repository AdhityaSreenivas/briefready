import { DECISIONS, decisionFor } from "./decisions";
import type { Category, Item, Topic } from "./types";

export const SECTIONS: { category: Category; title: string }[] = [
  { category: "deliverable", title: "Deliverables" },
  { category: "feature", title: "Features" },
  { category: "responsibility", title: "Responsibilities" },
  { category: "date", title: "Dates" },
  { category: "constraint", title: "Requirements and limits" },
  { category: "detail", title: "Background" },
];
export const MAX_QUESTIONS = 7;

export type Question = { id: string; text: string; priority: number };

const quoted = (words: string[]) => {
  const q = words.map((w) => `“${w}”`);
  return q.length < 2 ? q.join("") : `${q.slice(0, -1).join(", ")} and ${q.at(-1)}`;
};

const PROMPTS: Partial<Record<Topic, (words: string) => string>> = {
  deadline: (w) => `You wrote ${w}. What date do you need this finished?`,
  look: (w) => `You asked for ${w}. Can you share two or three examples you like, and say what you like about each?`,
  scope: (w) => `What do you mean by ${w}? Please list what is included and what isn’t.`,
  size: (w) => `You wrote ${w}. How many exactly, and what are they?`,
  budget: (w) => `You mentioned ${w}. What amount have you set aside for this project?`,
  done: (w) => `You asked for ${w}. How will we check that together before you accept the work?`,
};

/** One question per open decision, so a client never gets the same question twice. */
export function buildQuestions(items: Item[]): Question[] {
  const out: Question[] = [];
  const settled = new Set(items.filter((i) => i.status === "confirmed").map((i) => i.topic));
  const vague = new Map<Topic, Item[]>();
  for (const i of items) {
    if (i.status === "confirmed") continue;
    const base = decisionFor(i.topic)?.priority ?? 55;
    if (i.status === "missing" || i.question)
      out.push({ id: i.id, text: i.question ?? decisionFor(i.topic)?.question ?? `Can you tell us more about “${i.label}”?`, priority: base });
    else if (i.topic) vague.set(i.topic, [...(vague.get(i.topic) ?? []), i]);
    else out.push({ id: i.id, text: `You wrote “${i.quote}”. What do you mean by that?`, priority: base });
  }
  for (const [topic, group] of vague) {
    const words = [...new Set(group.map((g) => g.quote ?? g.label))];
    const text = PROMPTS[topic]?.(quoted(words)) ?? `You wrote ${quoted(words)}. What do you mean by that?`;
    // A specific question about the same decision ("Which Friday?") already covers a vague word like "soon".
    if (topic === "deadline" && out.some((q) => items.find((i) => i.id === q.id)?.topic === "deadline")) continue;
    // With a firm date in hand, "quickly" is worth less of the client's attention.
    const base = decisionFor(topic)?.priority ?? 55;
    out.push({ id: `t-${topic}`, text, priority: settled.has(topic) ? base - 50 : base });
  }
  return out.sort((a, b) => b.priority - a.priority);
}

const note = (i: Item) =>
  i.confirmedByUser ? (i.quote ? ` (confirmed by us; client wrote: “${i.quote}”)` : " (added by us, not in the original request)")
  : i.edited ? ` (reworded by us; client wrote: “${i.quote}”)`
  : i.quote ? ` (client wrote: “${i.quote}”)` : "";

export function briefText(items: Item[], title = "Project brief"): string {
  const lines = [`${title.trim() || "Project brief"} (draft)`, ""];
  for (const { category, title } of SECTIONS) {
    const rows = items.filter((i) => i.category === category && i.status === "confirmed");
    if (rows.length) lines.push(title, ...rows.map((i) => `- ${i.label}${note(i)}`), "");
  }
  const open = items.filter((i) => i.status !== "confirmed");
  if (open.length) {
    lines.push("To be confirmed", ...open
      .sort((a, b) => (decisionFor(b.topic)?.priority ?? 55) - (decisionFor(a.topic)?.priority ?? 55))
      .map((i) => `- ${i.label}: to be confirmed${i.quote ? ` (client wrote: “${i.quote}”)` : ""}`), "");
  }
  return lines.join("\n").trimEnd() + "\n";
}

export const checklistItems = (items: Item[]) =>
  items.filter((i) => i.status === "confirmed" && (i.category === "deliverable" || i.category === "feature"));

export function checklistText(items: Item[], done: Set<string> = new Set()): string {
  const rows = checklistItems(items);
  if (!rows.length) return "No deliverables are confirmed yet.\n";
  return ["DELIVERABLES CHECKLIST", "", ...rows.map((i) => `[${done.has(i.id) ? "x" : " "}] ${i.label}${i.confirmedByUser ? " (added by us)" : ""}`)].join("\n") + "\n";
}

export const greeting = (n: number) =>
  `Hi! Thanks for the project details. Before we start, could you help with ${n === 1 ? "one question" : `these ${n} questions`}?`;
export const SIGN_OFF = "Short answers are fine. Thank you!";

export function questionsText(questions: Question[], intro = greeting(questions.length), outro = SIGN_OFF): string {
  if (!questions.length) return "";
  return [intro.trim(), questions.map((q, i) => `${i + 1}. ${q.text}`).join("\n"), outro.trim()].filter(Boolean).join("\n\n") + "\n";
}

export type Decision = { topic: Topic; name: string; state: Item["status"]; itemId: string };
const SHORT: Record<Topic, string> = {
  deliverable: "Deliverable", purpose: "Audience", deadline: "Deadline", features: "Features", size: "Size", platform: "Platform",
  content: "Content", done: "Sign-off", budget: "Budget", look: "Style", scope: "Scope", hosting: "Hosting",
};

/** Where each decision stands. A decision is settled only when nothing about it is still open. */
export function decisionStates(items: Item[]): Decision[] {
  return DECISIONS.flatMap(({ topic }) => {
    const about = items.filter((i) => i.topic === topic);
    if (!about.length) return [];
    const sure = about.find((i) => i.status === "confirmed");
    const open = about.find((i) => i.status !== "confirmed");
    // Undecided extras ("maybe a blog") and loose words ("quickly") don't reopen a decision that has a firm answer.
    const pick = sure ?? open!;
    return [{ topic, name: SHORT[topic], state: pick.status, itemId: pick.id }];
  });
}

export function suggestTitle(items: Item[]): string {
  const what = items.filter((i) => i.category === "deliverable" && i.status === "confirmed").map((i) => i.label);
  if (!what.length) return "Project brief";
  const forWhom = items.find((i) => i.topic === "purpose" && /^(?:For the client’s|Client’s business:) /.test(i.label))?.label.replace(/^(?:For the client’s|Client’s business:) /, "");
  const first = what[0]!;
  return forWhom ? `${first} for ${forWhom}` : what.length > 1 ? `${first} and ${what.length - 1} more` : first;
}
