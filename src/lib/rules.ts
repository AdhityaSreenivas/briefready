import { joinWrapped, signalsAt } from "./text";
import type { Category, Item, Topic } from "./types";
import { VAGUE_TERMS } from "./vague";

export type Draft = Omit<Item, "id" | "origin"> & { start: number; end: number; quote: string };

type Entry = [label: string, pattern: string];

const DELIVERABLES: Entry[] = [
  ["Landing page", "landing[- ]page"],
  ["Online store", "online (?:store|shop)|e-?commerce(?: (?:web)?site| store| app)?|web ?shop"],
  ["Android and iOS app", "(?:android (?:and|&|\\+|/) ?ios|ios (?:and|&|\\+|/) ?android)(?: mobile)? app"],
  ["Android app", "android(?: mobile)? app"], ["iOS app", "(?:ios|iphone) app"],
  ["Mobile app", "mobile app(?:lication)?"], ["Web app", "web ?app(?:lication)?"],
  ["Website", "web ?site|web-site|(?<!on |on-|the site )\\bsite(?! visit)"],
  ["App", "app(?:lication)?"], ["MVP", "mvp"],
  ["Logo", "logo(?: design)?"], ["Brand identity", "brand(?:ing)?(?: identity| guidelines| kit)|branding"],
  ["Pitch deck", "pitch deck"], ["Presentation", "presentation|slide deck"],
  ["Menu card", "menu cards?"], ["Brochure", "brochure"], ["Flyer", "flyers?"], ["Poster", "posters?"], ["Business cards", "(?:business|visiting) cards?"],
  ["Video intro", "(?:youtube|channel|logo) intro(?:duction)?"], ["Video", "(?:promo(?:tional)? |explainer |product |intro )?videos?"], ["Chatbot", "chat ?bot"],
  ["Social media posts", "(?:social media|instagram|facebook|linkedin) (?:posts?|creatives|content)"],
  ["Reels", "(?:insta(?:gram)? )?reels?"],
  ["Browser extension", "(?:browser|chrome) extension"], ["API", "api"],
];

const FEATURES: Entry[] = [
  ["Contact form", "contact(?: us)? form|enquiry form|inquiry form"],
  ["Online booking", "(?:online |table |appointment |room )?(?:bookings?|reservations?|appointments?)(?: system| page| form)?"],
  ["Online payments", "(?:online |upi |card )payments?(?: gateway| integration| options?)?|payments? (?:gateway|integration|page|options?)|(?:accept|take|collect|receive) payments?|payments?(?! ?(?:₹|rs|inr|\\$|€|£|\\d|of|is|will|terms|after|by|via|upfront|in (?:two|three|\\d|full|advance|parts|instal)|:))|checkout|pay online|razorpay|stripe"],
  ["Newsletter signup", "newsletter(?: sign ?-?up| form)?"],
  ["User accounts and login", "log ?-?ins?|sign[- ]?ups?|sign[- ]?in|user accounts?|user registration"],
  ["Shopping cart", "(?:shopping |add to )?cart"], ["Online ordering", "online order(?:s|ing)|order online"],
  ["Search", "search(?: bar| box| function(?:ality)?)?"], ["Filters", "filters?"],
  ["Photo gallery", "(?:photo |image |picture )?galler(?:y|ies)"], ["Blog", "blogs?(?: section| page)?"],
  ["Menu page", "menu(?: page| section)?(?! cards?\\b)"],
  ["Map", "(?:google )?maps?|location map"], ["Reviews and testimonials", "testimonials?|(?:customer )?reviews"],
  ["Admin panel", "admin(?: panel| dashboard| login| area)?|cms"], ["Dashboard", "dashboards?"],
  ["Notifications", "(?:push |email |sms |whatsapp )?(?:notifications?|reminders?|alerts?)"],
  ["WhatsApp button", "whatsapp (?:button|chat|link|integration)"], ["Live chat", "live chat|chat (?:support|feature|box)"],
  ["SEO", "seo(?! friendly|-friendly)"],
  ["Analytics", "analytics"], ["Social media links", "social(?: media)? (?:links|icons)"],
  ["File upload", "(?:file |photo |document |resume )uploads?"], ["Dark mode", "dark mode"],
  ["FAQ", "faqs?"], ["About page", "about(?: us)? (?:page|section)"], ["Home page", "home ?page"],
  ["Services page", "services (?:page|section)"], ["Pricing page", "pricing(?: page| section| table)"],
  ["Products page", "products? (?:page|section|catalogue?|listing)"], ["Team page", "team (?:page|section)"],
  ["Calendar", "calendar"], ["Invoices", "invoic(?:es?|ing)"], ["Discount codes", "(?:coupons?|discount|promo) codes?|coupons?"],
  ["Order tracking", "(?:order |live |delivery )tracking"], ["Reports", "reports"], ["User profiles", "(?:user|customer|member) profiles?"],
  ["Subscriptions", "subscriptions?"], ["Wishlist", "wish ?list"], ["Export to PDF or Excel", "export(?: to| as)? (?:pdf|excel|csv)"],
];

const NUM = "(?:\\d+|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen|twenty)";
const MONTH = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const DAY = "(?:mon|tues|wednes|thurs|fri|satur|sun)day";
const DUE = /\b(?:by|before|deadline|launch(?:es|ing)?|live|need(?:ed)?(?: it)?|ready|due|until|till|no later than|deliver(?:ed|y)?|finish(?:ed)?|complete[d]?|done|submission|submit|on or before)\b/i;
const SMALL_WORDS = /^(?:the|a|an|this|that|each|every|one|two|three|four|five|six|single|web|and|or|with|my|our|your|per|first|last|next|same|new|few|some|any|which|other|more|full|whole|separate|extra|multi|no|in|on|of|to|for|landing|home|main|simple|basic|nice|have|need|want|like|also|is|are|be|it)$/i;

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const tidy = (s: string) => s.replace(/\s+/g, " ").trim();
/** Turns "my photos" into "their photos" so a label reads correctly from the builder's side. */
const theirs = (s: string) => tidy(s).replace(/\b(?:my|our)\b/gi, "their").replace(/\b(?:me|us)\b/gi, "them").replace(/\byou\b/gi, "the builder").replace(/\b(?:myself|ourselves)\b/gi, "themselves");

/** A space in a pattern matches any run of spaces, so "landing  page" still reads as "landing page". */
const looseSpaces = (re: RegExp) => new RegExp(re.source.replace(/\[(?:- | -)\]/g, "(?:-|\\s+)").replace(/ \?/g, "\\s*").replace(/ /g, "\\s+"), re.flags);

class Collector {
  drafts: Draft[] = [];
  /** Words already read as a request, so "no mobile app" isn't counted again as "no app". */
  private claimed: [number, number][] = [];
  /** Same length as the request, with wrapped lines joined. Used for matching, never for quoting. */
  private readonly flat: string;
  constructor(readonly request: string) { this.flat = joinWrapped(request); }

  overlaps(start: number, end: number, categories?: Category[]) {
    return this.drafts.some((d) => d.start < end && start < d.end && (!categories || categories.includes(d.category)));
  }

  add(input: Omit<Draft, "quote" | "reason" | "question" | "status"> & Partial<Pick<Draft, "status" | "reason" | "question">>) {
    const raw = this.request.slice(input.start, input.end);
    const start = input.start + (raw.length - raw.trimStart().length);
    const end = start + raw.trim().length;
    this.drafts.push({ status: "confirmed", reason: null, question: null, ...input, start, end, quote: this.request.slice(start, end) });
  }

  each(pattern: RegExp, fn: (m: RegExpExecArray, start: number, end: number) => void) {
    const re = looseSpaces(pattern);
    for (let m = re.exec(this.flat); m; m = re.exec(this.flat)) {
      if (!m[0]) { re.lastIndex++; continue; }
      fn(m, m.index, m.index + m[0].length);
    }
  }

  /** Adds something the client asked for, unless "no", "maybe" or "our current" changes its meaning. */
  addAsked(category: Category, topic: Topic | null, label: string, start: number, end: number) {
    this.claimed.push([start, end]);
    const s = signalsAt(this.request, start, end);
    const soft = VAGUE_TERMS.find((t) => new RegExp(t.re.source, "i").test(label));
    if (s.negated) {
      // The quote must include the "no", otherwise it would seem to say the opposite.
      const from = this.negationStart(start);
      this.add({ category: "constraint", topic: null, label: `Not wanted: ${label.toLowerCase()}`, start: from, end: this.negationEnd(end) });
    } else if (s.context) {
      // Already asked for as a redesign, so the current one needs no question of its own.
      if (this.drafts.some((d) => d.label.toLowerCase() === `${label.toLowerCase()} redesign`)) return;
      this.add({ category, topic, label, start, end, status: "unclear",
        reason: `“${s.context}” suggests this may describe what exists today.`,
        question: `You mentioned “${this.request.slice(start, end)}”. Should that be part of this project, or is it background?` });
    } else if (s.hedge) {
      this.add({ category, topic, label, start, end, status: "unclear",
        reason: `“${s.hedge}” leaves this undecided.`, question: `Do you want “${label.toLowerCase()}” included in this project, yes or no?` });
    } else if (soft) {
      this.add({ category, topic, label, start, end, status: "unclear", reason: soft.reason,
        question: `You wrote “${tidy(this.request.slice(start, end))}”. How will we both know when that is met?` });
    } else this.add({ category, topic, label, start, end });
  }

  isClaimed(start: number, end: number) {
    return this.claimed.some(([s, e]) => s < end && start < e);
  }

  private negationStart(start: number) {
    const lead = Math.max(0, start - 60);
    const before = this.request.slice(lead, start);
    const all = [...before.matchAll(/\b(?:(?:i|we) )?(?:do(?:es)?(?:n['\u2019]?t| not)|did(?:n['\u2019]?t| not)|no|without|skip|exclude|leave out|not)\b/gi)];
    return all.length ? lead + all.at(-1)!.index : start;
  }
  private negationEnd(end: number) {
    const m = this.request.slice(end).match(/^[^,.;!?\n]{0,12}\b(?:not|isn['\u2019]?t|aren['\u2019]?t) (?:needed|required|necessary|wanted)|^[^,.;!?\n]{0,12}\bout of scope/i);
    return end + (m?.[0].length ?? 0);
  }
}

function responsibilities(c: Collector) {
  const verbs = "send|provide|give|supply|share|write|handle|take care of|upload|arrange|email|prepare|buy|pay for|shoot|deliver|do";
  const object = "([^.,;!?\\n]{2,70}?)(?=\\s+(?:by|before|on|next|within|after|once|when|but|because|so|if|while|since|and (?:i|we|you|the))\\b|[.,;!?\\n]|$)";
  c.each(new RegExp(`\\b(?:i|we)(?:['\u2019]ll| will| shall| can)\\s+(${verbs})\\s+(?:you\\s+|over\\s+)?${object}`, "gi"), (m, start, end) => {
    const s = signalsAt(c.request, start, end);
    const topic = /\b(?:domain|hosting)\b/i.test(m[2]!) ? "hosting" as const : "content" as const;
    c.add({ category: "responsibility", topic, label: `Client will ${m[1]!.toLowerCase()} ${theirs(m[2]!)}`, start, end,
      ...(s.hedge ? { status: "unclear" as const, reason: `“${s.hedge}” leaves this undecided.`, question: `Will you definitely ${m[1]!.toLowerCase()} ${theirs(m[2]!).replace(/\btheir\b/g, "your")}?` } : {}) });
  });
  c.each(new RegExp(`\\b(?:my|our) ([a-z]+(?: [a-z]+)?) will\\s+(${verbs}|make|design|create|review|approve|sign off)\\s+(?:you\\s+)?${object}`, "gi"), (m, start, end) => {
    const approves = /approve|sign off|review/i.test(m[2]!);
    c.add({ category: "responsibility", topic: approves ? "done" : "content", label: `Client’s ${m[1]!.toLowerCase()} will ${m[2]!.toLowerCase()} ${theirs(m[3]!)}`, start, end });
  });
  c.each(new RegExp(`\\b(?:(?:my|our|the) )?([a-z]+) (?:must|should|needs? to|has to|have to|will) (approve|sign off(?: on)?|review)\\s+${object}`, "gi"), (m, start, end) => {
    if (c.overlaps(start, end, ["responsibility"]) || /^(?:you|we|i|it|this|that|who)$/i.test(m[1]!)) return;
    c.add({ category: "responsibility", topic: "done", label: `${cap(m[1]!.toLowerCase())} must ${m[2]!.toLowerCase()} ${theirs(m[3]!)}`, start, end });
  });
  c.each(new RegExp(`\\byou(?:['\u2019]ll| will)?\\s+(?:(?:need to|should|must|have to|can)\\s+)?(write|provide|handle|supply|arrange|create|source|take care of|find)\\s+${object}`, "gi"), (m, start, end) => {
    if (/\b(?:can|could) you\b/i.test(c.request.slice(Math.max(0, start - 6), end))) return;
    c.add({ category: "responsibility", topic: "content", label: `Builder will ${m[1]!.toLowerCase()} ${theirs(m[2]!)}`, start, end });
  });
}

function dates(c: Collector) {
  const explicit = `(?:\\d{1,2}(?:st|nd|rd|th)?(?: of)?[ -]${MONTH}\\b\\.?(?:,?[ -]\\d{4})?|\\b${MONTH}\\b\\.? \\d{1,2}(?:st|nd|rd|th)?\\b(?:,? \\d{4})?|\\d{4}-\\d{2}-\\d{2}|\\d{1,2}[/.]\\d{1,2}[/.]\\d{2,4})`;
  c.each(new RegExp(`\\b${explicit}`, "gi"), (m, start, end) => {
    const before = c.request.slice(Math.max(0, start - 45), start).split(/[.!?\n]/).at(-1)!;
    if (/[a-z]\.$/i.test(m[0])) end--;
    const value = tidy(c.request.slice(start, end));
    const numeric = value.match(/^(\d{1,2})[/.](\d{1,2})[/.]/);
    if (/\b(?:around|about|roughly|approx\w*|maybe|sometime|ideally)\b[^,]*$/i.test(before))
      c.add({ category: "date", topic: "deadline", label: `Deadline: around ${value}`, start, end, status: "unclear", reason: "The date is approximate.", question: `Is ${value} a fixed deadline, or can it move? If it can, by how much?` });
    else if (numeric && Number(numeric[1]) <= 12 && Number(numeric[2]) <= 12 && numeric[1] !== numeric[2])
      c.add({ category: "date", topic: "deadline", label: `Deadline: ${value}`, start, end, status: "unclear", reason: "Day and month could be read either way round.", question: `In “${value}”, which number is the day and which is the month?` });
    else if (/\b(?:i|we|my \w+|our \w+)(?:['\u2019]ll| will| can) [^,]*$/i.test(before))
      c.add({ category: "date", topic: null, label: `Client’s date: ${value}`, start, end });
    else if (/\b(?:approve|sign off|review)\b[^,]*$/i.test(before))
      c.add({ category: "date", topic: null, label: `Approval by ${value}`, start, end });
    else if (/\b(?:sent|provided|shared|supplied|ready)\b[^,]*$/i.test(before) && /\b(?:content|copy|text|photos?|images?|files?|material|data|logo)\b/i.test(before))
      c.add({ category: "date", topic: "content", label: `Material arrives: ${value}`, start, end });
    else if (/\b(demo|event|wedding|exhibition|meeting|opening|ceremony|party|festival|conference|workshop)\b[^,]{0,20}$/i.test(before))
      c.add({ category: "date", topic: null, label: `${cap(before.match(/\b(demo|event|wedding|exhibition|meeting|opening|ceremony|party|festival|conference|workshop)\b[^,]{0,20}$/i)![1]!.toLowerCase())}: ${value}`, start, end });
    else if (DUE.test(before) || DUE.test(c.request.slice(end, end + 20)))
      c.add({ category: "date", topic: "deadline", label: `Deadline: ${/\bbefore\b[^,]*$/i.test(before) ? "before " : ""}${value}`, start, end });
    else c.add({ category: "date", topic: "deadline", label: `Date mentioned: ${value}`, start, end, status: "unclear", reason: "The request doesn’t say what this date is for.", question: `What needs to happen on ${value}?` });
  });
  const relative = `(?:(?:by|before|for|on|until|till) )?(?:(?:next|this|coming|the end of|end of) (?:the )?(?:week(?:end)?|month|year|${DAY}|${MONTH})|tomorrow|today|tonight|${DAY})|(?:by|before|until|for|this) (?:diwali|christmas|new year(?:['\u2019]?s)?|easter|eid|pongal|onam|holi|valentine['\u2019]?s day)(?! \\w*(?:sale|offer|banner|post))|${NUM} (?:days?|weeks?|months?) (?:max(?:imum)?|at most|tops)|(?:timeline|duration|time ?frame)(?: is|:)? ${NUM}(?:\\s?(?:-|to)\\s?${NUM})? (?:days?|weeks?|months?)|(?:by|before|in) ${MONTH}(?! \\d)|(?:in|within|over)(?: the next)? (?:a |${NUM}(?:\\s?(?:-|to)\\s?${NUM})? )(?:business |working )?(?:days?|weeks?|months?)|(?:a|${NUM})[- ](?:day|week|month)s? (?:deadline|timeline|turnaround)`;
  c.each(new RegExp(`\\b(?:${relative})\\b`, "gi"), (m, start, end) => {
    if (c.overlaps(start, end, ["date"])) return;
    const before = c.request.slice(Math.max(0, start - 45), start).split(/[.!?\n]/).at(-1)!;
    const phrase = tidy(m[0]);
    if (/\b(?:open|closed|every|each|since)\b[^,]*$/i.test(before)) return;
    if (/\bstart(?:s|ing)?\b[^,]*$/i.test(before)) {
      c.add({ category: "date", topic: null, label: "Start date", start, end, status: "unclear", reason: "This depends on the day the message was sent.", question: `You mentioned starting “${phrase}”. Which calendar date is that?` });
      return;
    }
    if (/\b(?:i|we|my \w+|our \w+)(?:['\u2019]ll| will| can) [^,]*$/i.test(before))
      c.add({ category: "date", topic: null, label: `Client’s date: ${phrase}`, start, end, status: "unclear", reason: "This depends on the day the message was sent.", question: `You said “${phrase}” for your part. Which calendar date is that?` });
    else c.add({ category: "date", topic: "deadline", label: "Deadline", start, end, status: "unclear", reason: "This depends on the day the message was sent, so it isn’t a fixed date.", question: `You said “${phrase}”. Which calendar date is that?` });
  });
}

function money(c: Collector) {
  const amount = "(?:(?:₹|rs\\.?|inr|\\$|usd|€|eur|£|gbp)\\s?\\d[\\d,]*(?:\\.\\d+)?\\s?(?:k|lakhs?|lacs?|crores?)?\\b|\\b\\d[\\d,]*(?:\\.\\d+)?\\s?(?:k|lakhs?|lacs?)?\\s?(?:rupees|dollars|euros|pounds|inr|usd)\\b)";
  const range = `${amount}(?:\\s?(?:-|–|to)\\s?(?:${amount}|\\d[\\d,]*\\s?k?\\b))?`;
  const add = (start: number, end: number) => {
    if (c.overlaps(start, end, ["constraint"])) return;
    const value = tidy(c.request.slice(start, end));
    const before = c.request.slice(Math.max(0, start - 45), start).split(/[.!?\n]/).at(-1)!;
    const after = c.request.slice(end, end + 30).split(/[.!?\n]/)[0]!;
    const isBudget = /\b(?:budget|spend|pay you|will pay|can pay|cost|quote|fee|we have|i have|max(?:imum)?|up to|under|within)\b/i.test(before) || /^\s*(?:budget|max|total|for (?:this|the (?:project|work|whole))|is (?:my|our))/i.test(after);
    const approx = /\b(?:around|about|roughly|approx\w*|maybe|probably|thinking|~)\s*$/i.test(before);
    if (!isBudget) c.add({ category: "constraint", topic: "budget", label: `Amount mentioned: ${value}`, start, end, status: "unclear", reason: "The request doesn’t say this is the project budget.", question: `Is ${value} the budget for this project, or something else?` });
    else if (approx) c.add({ category: "constraint", topic: "budget", label: `Budget: around ${value}`, start, end, status: "unclear", reason: "The amount is approximate.", question: `Is ${value} a firm limit, or is there some room?` });
    else c.add({ category: "constraint", topic: "budget", label: `Budget: ${value}`, start, end });
  };
  c.each(new RegExp(range, "gi"), (_m, s, e) => add(s, e));
  c.each(/\b\d[\d,.]*(?:\s?(?:-|to)\s?\d[\d,.]*)?\s?(?:k|lakhs?|lacs?|crores?)\b/gi, (_m, s, e) => add(s, e));
  c.each(/\b(?:(?:one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|a|half a|\d+)[- ])+(?:hundred|thousand|lakhs?|lacs?|crores?)\b(?: rupees| dollars)?/gi, (_m, s, e) => add(s, e));
  c.each(/\b(?:budget|(?:will|can) pay|paying)(?: is| of|:)?(?: around| about)? (\d[\d,]*\s?k?)\b(?! ?(?:pages|days|weeks))/gi, (m, _s, e) => add(e - m[1]!.length, e));
}

function asked(c: Collector) {
  // Redesign work first, so "our existing website" is read as the thing to change.
  c.each(/\b(re-?design|re-?vamp|re-?build|refresh|update|fix|improve|migrate)(?:ing)?\s+(?:of\s+)?(?:(?:our|my|the|an?)\s+)?(?:(?:existing|current|old|company|business)\s+)*(web ?site|site|app|store|logo|landing page|dashboard)\b/gi, (m, start, end) => {
    const what = m[2]!.toLowerCase().replace(/^(?:site|web site)$/, "website");
    const verb = m[1]!.toLowerCase().replace("-", "");
    const label = /^re(design|vamp|build)$/.test(verb) ? cap(`${what} redesign`) : cap(`${verb} the ${what}`);
    c.addAsked("deliverable", "deliverable", label, start, end);
  });

  c.each(/\bfix (?:the |this |a |an |our )?((?:[a-z]+ ){0,3}(?:bug|issue|error|problem)s?)\b/gi, (m, start, end) =>
    c.addAsked("deliverable", "deliverable", `Fix the ${m[1]!.toLowerCase()}`, start, end));
  c.each(/\bmake (?:my|our|the) (web ?site|site|app|store|page) ((?!(?:for|with|in|on|and|that)\b)[^.,;!?\n]{3,60})/gi, (m, start, end) =>
    c.addAsked("deliverable", "deliverable", `Make the ${m[1]!.toLowerCase()} ${tidy(m[2]!)}`, start, end));
  c.each(/\bit (rebuilt|redesigned|redone|revamped|fixed)\b/gi, (m, start, end) =>
    c.addAsked("deliverable", "deliverable", `${{ rebuilt: "Rebuild", redesigned: "Redesign", redone: "Redo", revamped: "Revamp", fixed: "Fix" }[m[1]!.toLowerCase()]} what exists today`, start, end));
  c.each(/\bhelp (?:me |us )?with (?:my|our|the|an?) ([^.,;!?\n]{3,60})/gi, (m, start, end) =>
    c.addAsked("deliverable", "deliverable", `Help with their ${tidy(m[1]!)}`, start, end));
  abilities(c);

  // Before the fixed lists: small changes to something that already exists.
  const changes: { start: number; end: number; label: string }[] = [];
  c.each(/(?:^|[.,:;!?\n]\s*|\band |\bplease |\bto )((update|change|replace|remove|add|edit|swap|resize) (?:the |an? |some |new )?([^.,;:!?\n]{2,45}?))(?= (?:on|in|to|from|for|and|with|so) |[.,;:!?\n]|$)/gim, (m, _s, end) =>
    changes.push({ start: end - m[1]!.length, end, label: cap(`${m[2]!.toLowerCase()} ${m[3]}`) }));

  const list = (entries: Entry[], category: Category, topic: Topic) => {
    for (const [label, pattern] of entries)
      c.each(new RegExp(`(?<![\\w-])(?:${pattern})(?![\\w])`, "gi"), (_m, start, end) => {
        // "I'll send the logo" is about who supplies it, not a thing to build.
        if (c.isClaimed(start, end) || c.overlaps(start, end, ["responsibility", "deliverable", "feature"])) return;
        if (c.drafts.some((d) => d.label === label && d.status === "confirmed")) return;
        if (/^(?:Website|App|Online store)$/.test(label)) {
          const before = c.request.slice(Math.max(0, start - 24), start);
          const making = /\b(?:build|create|creating|building|design|designing|develop|developing|launch|set up|need|want) (?:my|our) $/i.test(before);
          const lead = making ? undefined : (before.match(/\b(my|our) $/i) ?? before.match(/\b(?:on|in|from|to) (the) $/i))?.[1]?.toLowerCase();
          if (lead === "the") return;
          // "Update the prices on our website": the website exists, the update is the job.
          if (lead) { c.add({ category: "detail", topic: null, label: `Client already has ${/^[aeiou]/i.test(label) ? "an" : "a"} ${label.toLowerCase()}`, start, end }); return; }
        }
        c.addAsked(category, topic, label, start, end);
      });
  };
  // Specific features first: "contact page" and "menu page" should not be read as anything looser.
  list(DELIVERABLES.slice(0, 1), "deliverable", "deliverable");
  list(FEATURES, "feature", "features");
  list(DELIVERABLES.slice(1), "deliverable", "deliverable");
  if (!c.drafts.some((d) => d.category === "deliverable" && d.status === "confirmed"))
    for (const g of changes) if (!c.isClaimed(g.start, g.end)) c.addAsked("deliverable", "deliverable", g.label, g.start, g.end);

  // "An inventory management system": no fixed list can name every kind of tool.
  if (!c.drafts.some((d) => d.category === "deliverable" && d.status === "confirmed"))
    c.each(/\b((?:[a-z-]+ ){0,4})(system|software|platform|portal|tool|plugin|script|crm|erp|catalogue|banner|invitation|resume|newsletter|thumbnails?)\b/gi, (m, start, end) => {
      if (c.isClaimed(start, end) || c.overlaps(start, end, ["feature", "responsibility"])) return;
      const words = m[1]!.trim().split(/\s+/).filter(Boolean);
      const from = words.findLastIndex((w) => SMALL_WORDS.test(w) || /^(?:create|build|make|develop|design|get|someone|looking|use|currently)$/i.test(w));
      const name = [...words.slice(from + 1), m[2]!].join(" ");
      const at = c.request.slice(start, end).length - name.length;
      c.addAsked("deliverable", "deliverable", cap(name.toLowerCase()), start + Math.max(0, at), end);
    });
  // "We need an annual report": the thing after "need a…" is the ask, even if no list knows it.
  if (!c.drafts.some((d) => (d.category === "deliverable" && d.status === "confirmed") || d.label === "Dashboard"))
    c.each(/\b(?:needs?|wants?|require|looking for|make|create|build|design|do|get) (?:me |us )?(?:an?|one|some) ([^.,;:!?\n]{3,60}?)(?=\s+(?:for|with|that|which|to|by|where|in|on|so|and|designed|made|done|built|from|like)\b|[.,;:!?\n+]|$)/gi, (m, start, end) => {
      const name = m[1]!;
      if (/^(?:something|someone|somebody|anything|few|idea|help|person|developer|designer|freelancer|quote|quotation|estimate|call|team|expert|lot|good|look)\b/i.test(name)) return;
      if (c.isClaimed(end - name.length, end) || c.overlaps(end - name.length, end, ["feature", "responsibility", "deliverable"])) return;
      c.addAsked("deliverable", "deliverable", cap(name), end - name.length, end);
    });
  // "Dashboard with login and reports": with nothing else named, the dashboard is the thing to build.
  if (!c.drafts.some((d) => d.category === "deliverable"))
    for (const d of c.drafts) if (d.label === "Dashboard") Object.assign(d, { category: "deliverable", topic: "deliverable" });

  c.each(/\b([a-z]+(?:[- ][a-z]+)?) (page|section|screen|module|form)\b/gi, (m, start, end) => {
    if (c.overlaps(start, end, ["feature", "deliverable", "responsibility"])) return;
    const words = m[1]!.split(/\s+/);
    while (words.length && SMALL_WORDS.test(words[0]!)) words.shift();
    if (!words.length || words.some((w) => SMALL_WORDS.test(w))) return;
    const name = `${words.join(" ")} ${m[2]}`;
    c.addAsked("feature", "features", cap(name.toLowerCase()), end - name.length, end);
  });

  bullets(c);
}

/** "A site with my resume, project links and a contact email": list parts no other rule knew. */
function listedParts(c: Collector) {
  c.each(/\b(?:web ?site|site|app|page|store|shop|dashboard|portal|system|platform) with ([^.;!?\n]{3,200})/gi, (m, _start, end) => {
    let at = end - m[1]!.length;
    for (const piece of m[1]!.split(/(,\s*(?:and\s+)?|\s+and\s+)/)) {
      const from = at;
      at += piece.length;
      if (/^(?:,\s*(?:and\s+)?|\s+and\s+)$/.test(piece)) continue;
      const lead = piece.match(/^(?:an?|the|my|our|some)\s+/i)?.[0].length ?? 0;
      const name = piece.slice(lead).trim();
      if (!name || name.split(/\s+/).length > 6 || /\b(?:is|are|should|must|can|will|we|you|it)\b/i.test(name)) continue;
      if (c.isClaimed(from, at) || c.overlaps(from, at)) continue;
      c.addAsked("feature", "features", cap(theirs(name)), from + lead, from + lead + name.length);
    }
  });
}

/** "Students should be able to…", "lets parents…", "must track stock, send alerts and print bills". */
function abilities(c: Collector) {
  const phrases = (start: number, end: number, label: (part: string) => string) => {
    // Split a list of actions, but keep one-word leftovers ("prices and photos") with the action before them.
    const text = c.request.slice(start, end);
    const parts: { text: string; at: number }[] = [];
    let at = 0;
    for (const piece of text.split(/(,\s*(?:and\s+)?|\s+and\s+)/)) {
      const isGap = /^(?:,\s*(?:and\s+)?|\s+and\s+)$/.test(piece);
      if (!isGap && (parts.length === 0 || piece.trim().split(/\s+/).length > 1)) parts.push({ text: piece, at });
      else if (!isGap && parts.length) { const p = parts.at(-1)!; p.text = text.slice(p.at, at + piece.length); }
      at += piece.length;
    }
    for (const p of parts) {
      const s = start + p.at;
      if (p.text.trim() && !c.isClaimed(s, s + p.text.length)) c.addAsked("feature", "features", label(theirs(p.text)), s, s + p.text.length);
    }
  };
  c.each(/\b(?:works? |runs? )?on (android|iphones?|ios)(?: phones?| devices?)?\b/gi, (m, start, end) =>
    c.addAsked("constraint", "platform", `Platform: ${/android/i.test(m[1]!) ? "Android" : "iPhone"}`, start, end));
  c.each(/\bfor ((?!(?:us|this|its|days|weeks|months|years|hours)\b)[a-z]+s|people|staff) to (?!be\b)([a-z]+ [^.;!?\n]{3,80})/gi, (m, start, end) => {
    c.add({ category: "detail", topic: "purpose", label: `For ${m[1]!.toLowerCase()}`, start, end: start + 4 + m[1]!.length });
    c.addAsked("feature", "features", `${cap(m[1]!.toLowerCase())} can ${theirs(m[2]!)}`, end - m[2]!.length, end);
  });
  const rest = "([a-z][^.;!?\\n]{3,140}?)(?=\\s+(?:because|so that|by the|since|but)\\b|[.;!?\\n]|$)";
  const people = "customers?|people|users?|visitors?|clients?|students?|members?|patients?|parents?|guests?|teachers?|staff|employees|admins?|owners?|managers?|members|drivers?|sellers?|buyers?|they";
  c.each(new RegExp(`\\b(?:(?:so (?:that )?|where )(?:my |our |the )?(${people}) (?:can|could|will be able to)|(?:lets?|allow(?:s|ing)?|help(?:s|ing)?) (?:my |our |the )?([a-z]+s|people|staff)(?: to)?|(?:my |our |the )?(${people}) (?:should|must|need to|will)(?: be able to)?) (?!be\\b|have\\b)${rest}`, "gi"), (m, start, end) => {
    if (c.overlaps(start, end, ["feature"])) return;
    const word = (m[1] ?? m[2] ?? m[3])!.toLowerCase();
    if (/^(?:us|this|its|yes)$/.test(word)) return;
    const who = word === "they" ? "People" : cap(word);
    phrases(end - m[4]!.length, end, (p) => `${who} ${/^not /i.test(p) ? "must" : "can"} ${p}`.replace(new RegExp(`^${who} can (parents|teachers|students|customers|users|admins|staff) `, "i"), (_x, w: string) => `${cap(w)} `));
  });
  c.each(new RegExp(`\\b(?:must|should|needs? to|has to|have to) (?!be\\b|have\\b|include\\b|look\\b|feel\\b|use\\b|go live\\b|launch\\b|let\\b|allow\\b|help\\b|know\\b|get back\\b)${rest}`, "gi"), (m, start, end) => {
    if (/\b(?:i|we|you)\s+(?:just |also |really )?$/i.test(c.request.slice(Math.max(0, start - 14), start))) return;
    if (c.overlaps(start, end, ["feature", "responsibility"])) return;
    phrases(end - m[1]!.length, end, cap);
  });
}

/** Bullet points under a heading such as "What we need:" are requests even when no rule knows the words. */
function bullets(c: Collector) {
  let mode: "wanted" | "unwanted" | null = null;
  let at = 0;
  for (const line of joinWrapped(c.request).split("\n")) {
    const start = at;
    at += line.length + 1;
    const bullet = line.match(/^\s*(?:[-*•–]|\d{1,2}[.)])\s+/);
    if (!bullet) {
      if (!line.trim()) continue;
      const heading = /[:?]\s*$/.test(line);
      mode = !heading ? null
        : /\b(?:not|don['\u2019]?t|no|exclude|out of scope)\b/i.test(line) ? "unwanted"
        : /\b(?:need|want|features?|requirements?|required|must[- ]haves?|includes?|pages|looking for|should have|scope|deliverables?)\b/i.test(line) ? "wanted" : null;
      continue;
    }
    const from = start + bullet[0].length;
    const end = start + line.trimEnd().length;
    if (!mode || from >= end || c.isClaimed(from, end) || c.overlaps(from, end)) continue;
    const text = tidy(c.request.slice(from, end)).replace(/[.;,]$/, "");
    if (mode === "unwanted") c.add({ category: "constraint", topic: null, label: `Listed as not wanted: ${text}`, start: from, end });
    else if (/^(?:something|some|anything|stuff)\b/i.test(text))
      c.add({ category: "feature", topic: "features", label: cap(text), start: from, end, status: "unclear", reason: "The client wants this but hasn’t said what it is.", question: `You listed “${text}”. What should it include?` });
    else c.addAsked("feature", "features", cap(theirs(text).replace(/\bI can\b/g, "the client can").replace(/\bi can\b/gi, "the client can")), from, end);
  }
}

function constraints(c: Collector) {
  c.each(new RegExp(`\\b(${NUM})(?:\\s?(-|to|or|–)\\s?(${NUM}))?[- ](pages?|pager|screens?|sections?|products?|items|slides?|posts?|articles?|videos?|languages?|designs?|concepts?|options)\\b`, "gi"), (m, start, end) => {
    const value = tidy(m[0]).replace(/[- ]page(?:r|s)?$/i, /^(?:1|one)\b/i.test(m[0]) ? " page" : " pages").replace(/ (slide|screen|section|product|post|article|video|language|design|concept)$/i, (w) => (/^(?:1|one)\b/i.test(m[0]) ? w : `${w}s`));
    if (m[3]) c.add({ category: "constraint", topic: "size", label: `Size: ${value}`, start, end, status: "unclear", reason: "A range isn’t a final number.", question: `You said “${tidy(m[0])}”. Which number should we plan for?` });
    else if (/\b(?:about|around|roughly|approx\w*|maybe|probably)\s*$/i.test(c.request.slice(Math.max(0, start - 16), start)))
      c.add({ category: "constraint", topic: "size", label: `Size: about ${value.replace("-", " ")}`, start, end, status: "unclear", reason: "The number is approximate.", question: `You said about ${tidy(m[0])}. Is that the final number?` });
    else c.add({ category: "constraint", topic: /page|screen|section|slide|video|post|design/i.test(m[4]!) ? "size" : null, label: `Size: ${value.replace("-", " ")}`, start, end });
  });
  c.each(/\b(?:single|one)[- ]page\b/gi, (_m, start, end) => {
    if (!c.overlaps(start, end, ["constraint"])) c.add({ category: "constraint", topic: "size", label: "Size: 1 page", start, end });
  });
  c.each(/\b(?:mobile[- ](?:friendly|responsive|first)|responsive|works? (?:well )?on (?:mobiles?|phones?)(?: and \w+)?)\b/gi, (_m, start, end) =>
    c.addAsked("constraint", null, "Must work on phones", start, end));
  c.each(/\b(?:(in|on|using|with|use|via|built (?:in|on|with)) (?:(?:my|our|the) (?:existing |current )?)?)(wordpress|shopify|wix|webflow|squarespace|react(?: native)?|next\.?js|flutter|figma|canva|python|django|laravel|php|woocommerce|framer|node\.?js)\b/gi, (m, start, end) =>
    c.addAsked("constraint", "platform", `Use ${m[2]}`, start, end));
  c.each(/\b((?:light |dark |navy |royal |pastel )?(?:red|blue|green|yellow|orange|purple|pink|black|white|grey|gray|gold|teal|maroon|brown|beige|cream)(?:(?:,| and| &|\/) ?(?:light |dark |navy )?(?:red|blue|green|yellow|orange|purple|pink|black|white|grey|gray|gold|teal|maroon|brown|beige|cream))*) (?:colou?rs?|theme|colou?r scheme|branding)\b/gi, (m, start, end) =>
    c.addAsked("constraint", "look", `Colours: ${m[1]!.toLowerCase()}`, start, end));
  c.each(/\b(?:(android|ios|iphone|web|desktop)[- ]only|only (?:for|on) (android|ios|iphone|web|desktop))\b/gi, (m, start, end) =>
    c.add({ category: "constraint", topic: "platform", label: `Platform: ${(m[1] ?? m[2])} only`, start, end }));
  c.each(/\b\d+ (?:(?:posts?|videos?|reels?|articles?|designs?) )?(?:per|a|every) (?:day|week|month)\b/gi, (m, start, end) =>
    c.add({ category: "constraint", topic: "size", label: `Quantity: ${tidy(m[0])}`, start, end }));
  c.each(/\b(?:in|as) (?:an? )?((?:pdf|powerpoint|pptx?|word|docx|psd|png|svg|jpe?g|mp4|excel)(?:(?:,| and| &|\/) ?(?:pdf|powerpoint|pptx?|word|docx|psd|png|svg|jpe?g|mp4|excel))*)\b/gi, (m, start, end) =>
    c.addAsked("constraint", null, `File format: ${m[1]}`, start, end));
  c.each(/\b(?:(?:my|our|the) )?([a-z]+) (signs? off|approves|gives? (?:the )?final approval)\b/gi, (m, start, end) => {
    if (!/^(?:i|we|you|who|to|and|must|should|will)$/i.test(m[1]!)) c.add({ category: "responsibility", topic: "done", label: `${/^[A-Z]{2,4}$/.test(m[1]!) ? m[1] : cap(m[1]!.toLowerCase())} ${m[2]!.toLowerCase()}`, start, end });
  });
  c.each(/\b((?:english|hindi|tamil|telugu|kannada|malayalam|marathi|bengali|gujarati) and (?:english|hindi|tamil|telugu|kannada|malayalam|marathi|bengali|gujarati))\b(?! (?:teacher|class|medium|speak))/gi, (m, start, end) => {
    if (!c.overlaps(start, end, ["constraint"])) c.addAsked("constraint", null, `Language: ${m[1]}`, start, end);
  });
  c.each(/\bin (?:both )?((?:english|hindi|tamil|telugu|kannada|malayalam|marathi|bengali|gujarati|punjabi|urdu|french|spanish|german|arabic)(?:(?:,| and| &) ?(?:english|hindi|tamil|telugu|kannada|malayalam|marathi|bengali|gujarati|punjabi|urdu|french|spanish|german|arabic))*)\b/gi, (m, start, end) =>
    { if (!c.overlaps(start, end, ["constraint"])) c.addAsked("constraint", null, `Language: ${m[1]}`, start, end); });
  c.each(new RegExp(`\\b(${NUM}) (?:rounds? of )?revisions?\\b`, "gi"), (m, start, end) =>
    c.add({ category: "constraint", topic: "done", label: `Revisions: ${m[1]}`, start, end }));
  c.each(/\b(?:done|finished|complete|accepted) (?:when|once|only if) [^.;!?\n]{4,120}/gi, (m, start, end) =>
    c.add({ category: "constraint", topic: "done", label: `Finished: ${tidy(m[0]).replace(/^\w+ /, "")}`, start, end }));
  c.each(/\bfree hosting\b/gi, (_m, start, end) => c.add({ category: "constraint", topic: "hosting", label: "Free hosting", start, end }));
  c.each(/\b(dark|light) (?:theme|mode|background)\b/gi, (m, start, end) => {
    if (!c.isClaimed(start, end)) c.addAsked("constraint", "look", `${cap(m[1]!.toLowerCase())} theme`, start, end);
  });
  if (/\b(?:video|intro|reels?|animation|clip)\b/i.test(c.request))
    c.each(/\b\d+[ -]?(?:sec(?:ond)?s?|min(?:ute)?s?)(?: long)?\b/gi, (m, start, end) =>
      c.add({ category: "constraint", topic: "size", label: `Length: ${tidy(m[0]).replace(/ long$/, "")}`, start, end }));
  c.each(/\b(?:hosted on|host (?:it )?on|domain (?:name )?is|already (?:have|own|bought) (?:a |the )?(?:domain|hosting)(?: name)?)\b(?:(?! and | but | so )[^.,;!?\n]){0,50}/gi, (m, start, end) =>
    c.add({ category: "constraint", topic: "hosting", label: cap(tidy(m[0])).replace(/^Already (?:have|own) /, "Client already has ").replace(/^Already bought /, "Client already bought "), start, end }));
}

function purpose(c: Collector) {
  c.each(/\b(?:(?:i|we) (?:run|own|manage)|(?:i['\u2019]?m|i am|we['\u2019]?re|we are) (?:opening|starting|launching)|(?:we['\u2019]?re|we are)(?= an? )) (an? |our |the )([^.,;!?\n]{3,50}?)(?=\s+(?:in|and|with|that|for|so|near|at|who|which|looking|based)\b|[.,;!?\n]|$)/gi, (m, start, end) =>
    c.add({ category: "detail", topic: "purpose", label: `Client’s business: ${theirs(m[2]!)}`, start, end }));
  c.each(/\bfor (?:my|our) ((?:(?!(?:with|that|and|which|to|by|in|on|before|where|so|using|who|because|is|it|for|asap|next|this)\b)[a-z][\w'\u2019&-]*\s?){1,4})/gi, (m, start) => {
    const thing = m[1]!.trim();
    if (!thing) return;
    c.add({ category: "detail", topic: "purpose", label: `For the client’s ${thing}`, start, end: start + m[0].trimEnd().length });
  });
  c.each(/\bto (sell|showcase|show|promote|display|advertise|collect|manage|track|book|raise|attract|teach) ([^.,;!?\n]{3,60})/gi, (m, start, end) => {
    if (c.overlaps(start, end, ["responsibility", "feature"])) return;
    c.addAsked("detail", "purpose", `Goal: ${m[1]!.toLowerCase()} ${theirs(m[2]!)}`, start, end);
  });
}

function vague(c: Collector) {
  const seen = new Set<string>();
  for (const t of VAGUE_TERMS)
    c.each(t.re, (m, start, end) => {
      const key = `${t.topic}:${m[0].toLowerCase()}`;
      if (seen.has(key)) return;
      // "easy" inside "easy to use" is already flagged.
      if (c.drafts.some((d) => d.status === "unclear" && d.start <= start && d.end >= end && d.reason && d.topic !== "features" && d.topic !== "deliverable")) return;
      seen.add(key);
      c.add({ category: t.category, topic: t.topic, label: t.label, start, end, status: "unclear", reason: t.reason });
    });
}

/** Reads a request with fixed rules only. Same text in, same result out. */
export function extractWithRules(request: string): Draft[] {
  const c = new Collector(request);
  responsibilities(c);
  dates(c);
  money(c);
  asked(c);
  constraints(c);
  purpose(c);
  listedParts(c);
  vague(c);
  return c.drafts;
}
