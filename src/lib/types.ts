import { z } from "zod";

export const STATUSES = ["confirmed", "unclear", "missing"] as const;
export type Status = (typeof STATUSES)[number];

export const CATEGORIES = ["deliverable", "feature", "responsibility", "date", "constraint", "detail"] as const;
export type Category = (typeof CATEGORIES)[number];

/** The decisions a brief needs. A topic nobody mentions becomes a Missing item. */
export const TOPICS = [
  "deliverable", "purpose", "deadline", "features", "size", "platform",
  "content", "done", "budget", "look", "scope", "hosting",
] as const;
export type Topic = (typeof TOPICS)[number];

export const itemSchema = z.object({
  id: z.string(),
  category: z.enum(CATEGORIES),
  topic: z.enum(TOPICS).nullable(),
  label: z.string(),
  status: z.enum(STATUSES),
  /** Exact slice of the request. Null for Missing items and items a person added. */
  quote: z.string().nullable(),
  start: z.number().nullable(),
  end: z.number().nullable(),
  reason: z.string().nullable(),
  question: z.string().nullable(),
  origin: z.enum(["rule", "ai", "user"]),
  /** A person marked this Confirmed; the original request did not. */
  confirmedByUser: z.boolean().optional(),
  /** The engine confirmed this from the client's words before a person changed its status. */
  sourced: z.boolean().optional(),
  /** What the item looked like before a person answered it, so the answer can be undone. */
  before: z.object({ category: z.enum(CATEGORIES), topic: z.enum(TOPICS).nullable(), label: z.string(), status: z.enum(STATUSES) }).optional(),
  /** A person changed the wording of this item. */
  edited: z.boolean().optional(),
});
export type Item = z.infer<typeof itemSchema>;

export const reviewSchema = z.object({
  request: z.string(),
  items: z.array(itemSchema),
  /** Sentences no rule or model sorted. Shown so nothing is silently dropped. */
  unsorted: z.array(z.object({ text: z.string(), start: z.number(), end: z.number() })),
  mode: z.enum(["rules", "ai"]),
  /** AI points thrown away because their quote is not in the request. */
  rejected: z.number(),
  notice: z.string().nullable(),
});
export type Review = z.infer<typeof reviewSchema>;

export const MIN_REQUEST = 10;
export const MAX_REQUEST = 6000;

export const candidateSchema = z.object({
  category: z.enum(CATEGORIES),
  topic: z.enum(TOPICS).nullish(),
  label: z.string().trim().min(1).max(160),
  status: z.enum(["confirmed", "unclear"]),
  quote: z.string().trim().min(1).max(400),
  reason: z.string().max(300).nullish(),
  question: z.string().max(300).nullish(),
});
export type Candidate = z.infer<typeof candidateSchema>;
export const candidatesSchema = z.object({ points: z.array(candidateSchema).max(80) });
