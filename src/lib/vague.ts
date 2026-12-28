import type { Category, Topic } from "./types";

type VagueTerm = { re: RegExp; topic: Topic; category: Category; label: string; reason: string };

const LOOK = "People picture this word differently, so it can't be checked.";

/** Words that sound like requirements but can't be built or tested as written. */
export const VAGUE_TERMS: VagueTerm[] = [
  { re: /\b(?:pastel|neon|earthy|bright|warm|cool|muted|bold|vibrant|soft|natural) (?:colou?rs?|tones?|shades?|palette|theme)\b|\bcolou?rful\b/gi,
    topic: "look", category: "constraint", label: "Colours", reason: "This names a mood, not exact colours." },
  { re: /\b(?:(?:something|just|exactly|similar|a bit|kind of) )?like (?:the big (?:ones|players)|[A-Z][\w.&]*(?: [A-Z][\w.&]*)?)/g,
    topic: "scope", category: "constraint", label: "Comparison", reason: "It isn't clear which parts should match." },
  { re: /\b(?:asap|a\.s\.a\.p\.?|as soon as possible|urgent(?:ly)?|quick(?:ly)?|soon|immediately|fast turnaround|right away|no rush|no hurry|not in a (?:hurry|rush)|whenever you can|in no time)\b/gi,
    topic: "deadline", category: "date", label: "Deadline", reason: "This gives a feeling of urgency, not a date." },
  { re: /\b(?:modern|clean|(?<!be )nice|professional|beautiful|sleek|minimal(?:ist(?:ic)?)?|attractive|cool|catchy|premium|classy|elegant|good[- ]looking|eye[- ]catching|trendy|stylish|fancy|fresh|aesthetic|unique|wow|vibes?)\b/gi,
    topic: "look", category: "constraint", label: "Look and feel", reason: LOOK },
  { re: /\b(?:user[- ]friendly|easy to use|intuitive|seamless|smooth)\b/gi,
    topic: "look", category: "constraint", label: "Ease of use", reason: "There is no way to tell when this has been met." },
  { re: /\b(?:simple|basic|easy|standard|normal|small|big|advanced|full[- ]fledged|proper|complete)\b(?=[\w\s,-]{0,25}\b(?:web ?site|site|app|pages?|store|shop|design|logo|project|version|system|form|dashboard|video|poster|tool|one)\b)|\b(?:keep|make) it (?:very |really |as )?(?:simple|basic|small)\b/gi,
    topic: "scope", category: "constraint", label: "Scope", reason: "This could mean fewer features, fewer pages or a plainer look." },
  { re: /\b(?:etc\b\.?|and so on|and stuff|and things|all the usual(?: \w+)?|the usual(?: \w+)?|and more|(?:with|and|has|have|include) everything)/gi,
    topic: "scope", category: "constraint", label: "Open-ended list", reason: "The rest of this list isn't written down." },
  { re: /\b(?:a few|few|some|several|a couple of|many|multiple|lots of) (?:pages|screens|sections|features|products|videos|posts|designs|options)\b/gi,
    topic: "size", category: "constraint", label: "Number needed", reason: "No exact number is given." },
  { re: /\b(?:cheap(?:est)?|affordable|reasonable|tight budget|low budget|limited budget|small budget|best price|budget[- ]friendly|low cost|budget is (?:very |quite |a bit )?(?:low|small|tight|limited|less)|not (?:too )?expensive)\b/gi,
    topic: "budget", category: "constraint", label: "Budget", reason: "No amount is given." },
  { re: /\b(?:fast(?:er|est)?|secure|scalable|high[- ]quality|good quality|robust|powerful|seo[- ]friendly|bug[- ]free|perfect)\b/gi,
    topic: "done", category: "constraint", label: "Quality target", reason: "This needs a number or a test before it can be checked." },
];
