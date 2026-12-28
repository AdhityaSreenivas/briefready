import type { Category, Item, Topic } from "./types";

type Decision = { topic: Topic; priority: number; category: Category; label: string; reason: string; question: string };

/** What a brief has to settle, most important first. */
export const DECISIONS: Decision[] = [
  { topic: "deliverable", priority: 100, category: "deliverable", label: "What is being made", reason: "No deliverable was found in the request.", question: "What exactly should we deliver: a website, an app, a design or something else?" },
  { topic: "deadline", priority: 95, category: "date", label: "Deadline", reason: "No date was found in the request.", question: "What date do you need this finished?" },
  { topic: "features", priority: 90, category: "feature", label: "Features", reason: "No features were found in the request.", question: "What must people be able to do with it? Please list the must-haves first." },
  { topic: "size", priority: 85, category: "constraint", label: "Number of pages or screens", reason: "No number of pages or screens was found.", question: "Which pages or screens do you need? A simple list of names is enough." },
  { topic: "platform", priority: 82, category: "constraint", label: "Platform", reason: "Nothing was found about where the app runs.", question: "Should the app run on Android, iPhone, the web, or a mix?" },
  { topic: "content", priority: 80, category: "responsibility", label: "Who provides the content", reason: "Nothing was found about who supplies text and images.", question: "Who will provide the text, images and logo, and by when?" },
  { topic: "done", priority: 75, category: "constraint", label: "Definition of done", reason: "Nothing was found about when the work counts as finished.", question: "Who approves the final work, and how many rounds of changes should we plan for?" },
  { topic: "purpose", priority: 72, category: "detail", label: "Purpose and audience", reason: "Nothing was found about who it is for.", question: "Who will use this, and what should it help them do?" },
  { topic: "budget", priority: 70, category: "constraint", label: "Budget", reason: "No amount was found in the request.", question: "What budget have you set aside for this project?" },
  { topic: "scope", priority: 65, category: "constraint", label: "Scope", reason: "", question: "Can you describe what you have in mind in one or two sentences?" },
  { topic: "look", priority: 60, category: "constraint", label: "Look and feel", reason: "No style, colours or examples were found.", question: "Can you share two or three examples you like, and say what you like about each?" },
  { topic: "hosting", priority: 40, category: "constraint", label: "Domain and hosting", reason: "Nothing was found about where it will be published.", question: "Do you already have a domain name and hosting?" },
];
export const decisionFor = (topic: Topic | null) => DECISIONS.find((d) => d.topic === topic);

const has = (items: Item[], re: RegExp) => items.some((i) => i.category === "deliverable" && i.status !== "missing" && re.test(i.label));

/** Adds a Missing item for every decision that nothing in the request touches. */
export function missingDecisions(items: Item[]): Omit<Item, "id">[] {
  const covered = new Set(items.filter((i) => i.label !== "Quality target").map((i) => i.topic));
  const site = has(items, /website|store|landing page|web app/i);
  const app = has(items, /app\b/i);
  const software = site || app || has(items, /dashboard|chatbot|extension|api|system|software|platform|portal|tool/i);
  const relevant = (t: Topic) => {
    if (t === "scope") return false;
    if (t === "platform") return items.some((i) => i.category === "deliverable" && /^(?:app|mobile app|mvp)$/i.test(i.label));
    if (t === "size") return (site && !has(items, /landing page/i)) || app;
    if (t === "features") return software || !has(items, /./);
    if (t === "hosting") return site;
    // Business tools and bug fixes rarely need copy, photos or a visual style.
    if (t === "content" || t === "look") return !(has(items, /system|software|script|plugin|api|^(?:fix|update|change|add|remove|edit|replace) /i) && !site);
    return true;
  };
  return DECISIONS.filter((d) => !covered.has(d.topic) && relevant(d.topic)).map((d) => ({
    category: d.category, topic: d.topic, label: d.label, status: "missing", quote: null, start: null, end: null,
    reason: d.reason, question: d.question, origin: "rule",
  }));
}
