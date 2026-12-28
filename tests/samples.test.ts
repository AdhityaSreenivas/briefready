import { describe, expect, it } from "vitest";
import { buildReview } from "@/lib/engine";
import { heldout } from "./heldout";
import { messy } from "./messy";
import { samples } from "./samples";

describe("sample requests (rules only)", () => {
  for (const s of [...samples, ...heldout, ...messy])
    it(s.name, () => {
      const r = buildReview(s.text);
      const confirmed = r.items.filter((i) => i.status === "confirmed").map((i) => i.label);
      const unclear = r.items.filter((i) => i.status === "unclear").map((i) => i.quote);
      const missing = r.items.filter((i) => i.status === "missing").map((i) => i.topic);
      expect.soft(confirmed, "confirmed").toEqual(expect.arrayContaining(s.confirmed ?? []));
      expect.soft(unclear, "unclear").toEqual(expect.arrayContaining(s.unclear ?? []));
      expect.soft(missing, "missing").toEqual(expect.arrayContaining(s.missing ?? []));
      for (const label of s.notConfirmed ?? []) expect.soft(confirmed, `must not confirm ${label}`).not.toContain(label);
      for (const i of r.items) if (i.status === "confirmed") expect(s.text.slice(i.start!, i.end!)).toBe(i.quote);
    });
});
