import { z } from "zod";
import { reviewSchema, type Review } from "@/lib/types";

const KEY = "briefready:draft:v2";

const savedSchema = z.object({
  text: z.string(),
  review: reviewSchema.nullable(),
  title: z.string().nullable(),
  intro: z.string().nullable(),
  outro: z.string().nullable(),
  done: z.array(z.string()),
  edits: z.record(z.string(), z.string()),
  removed: z.array(z.string()),
  added: z.array(z.object({ id: z.string(), text: z.string() })),
});
export type Saved = z.infer<typeof savedSchema>;
export const EMPTY: Saved = { text: "", review: null, title: null, intro: null, outro: null, done: [], edits: {}, removed: [], added: [] };

/** Drafts stay in this browser. Storage can be full, blocked or stale, so every call may fail quietly. */
export function load(): Saved | null {
  try {
    const parsed = savedSchema.safeParse(JSON.parse(localStorage.getItem(KEY) ?? "null"));
    return parsed.success ? parsed.data : null;
  } catch { return null; }
}
export function save(s: Saved) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* the page still works without saving */ }
}
export function clear() {
  try { localStorage.removeItem(KEY); } catch { /* nothing to clear */ }
}

export const freshReview = (text: string, review: Review): Saved => ({ ...EMPTY, text, review });
