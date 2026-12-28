import { decisionFor } from "./decisions";
import type { Item } from "./types";

/** "Maybe a blog" needs a yes or a no. "ASAP" needs a real answer. */
export const isYesNo = (i: Item) =>
  i.status === "unclear" && (i.category === "feature" || i.category === "deliverable") && i.quote !== null && !/^something\b/i.test(i.label);

const settle = (i: Item, patch: Partial<Item>): Item => ({
  ...i, ...patch, status: "confirmed", confirmedByUser: true,
  before: i.before ?? { category: i.category, topic: i.topic, label: i.label, status: i.status },
});

/** Records what the client said later. The result is always marked as added by the user. */
export function answerItem(i: Item, answer: string): Item {
  const text = answer.replace(/\s+/g, " ").trim();
  if (!text) return i;
  const name = decisionFor(i.topic)?.label ?? i.label.split(":")[0]!;
  return settle(i, { label: `${i.status === "unclear" && i.topic === null ? i.label.split(":")[0] : name}: ${text}` });
}
export const includeItem = (i: Item): Item => settle(i, {});
export const excludeItem = (i: Item): Item =>
  settle(i, { category: "constraint", topic: null, label: `Not wanted: ${i.label.charAt(0).toLowerCase()}${i.label.slice(1)}` });

/** Puts an answered item back the way it was. */
export function reopenItem(i: Item): Item {
  if (!i.before) return i;
  const { before, ...rest } = i;
  return { ...rest, ...before, confirmedByUser: undefined };
}
