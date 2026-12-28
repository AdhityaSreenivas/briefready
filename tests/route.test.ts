import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const read = vi.hoisted(() => vi.fn());
vi.mock("@/lib/gemini", async (original) => ({ ...(await original<typeof import("@/lib/gemini")>()), readWithGemini: read }));

import { GET, POST } from "@/app/api/review/route";
import { parsePoints } from "@/lib/gemini";
import type { Review } from "@/lib/types";

let visitor = 0;
const send = (body: unknown, ip = `10.0.0.${++visitor}`) =>
  POST(new Request("http://x/api/review", { method: "POST", headers: { "x-forwarded-for": ip }, body: typeof body === "string" ? body : JSON.stringify(body) }));
const request = "Need a website with a contact form";

beforeEach(() => { vi.stubEnv("GEMINI_API_KEY", "test"); vi.spyOn(console, "error").mockImplementation(() => {}); read.mockReset(); });
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

describe("/api/review", () => {
  it("says whether AI is set up, without showing the key", async () => {
    expect(await GET().json()).toEqual({ ai: true });
    vi.stubEnv("GEMINI_API_KEY", "");
    expect(await GET().json()).toEqual({ ai: false });
  });
  it("rejects bad input", async () => {
    for (const body of ["{", {}, { request: "hi", useAi: true }, { request: "x".repeat(6001), useAi: true }, { request, useAi: "yes" }])
      expect((await send(body)).status).toBe(400);
  });
  it("only calls the AI when the user chose it", async () => {
    await send({ request, useAi: false });
    expect(read).not.toHaveBeenCalled();
  });
  it("falls back to the rules when the AI fails, and doesn't log the client's text", async () => {
    read.mockRejectedValue(new Error(request));
    const r = (await (await send({ request, useAi: true })).json()) as Review;
    expect(r.mode).toBe("rules");
    expect(r.notice).toMatch(/built-in rules/);
    expect(r.items.some((i) => i.label === "Contact form")).toBe(true);
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("contact form");
  });
  it("uses AI points after checking them", async () => {
    read.mockResolvedValue([{ category: "feature", topic: "features", label: "Newsletter", status: "confirmed", quote: "newsletter" }]);
    const r = (await (await send({ request, useAi: true })).json()) as Review;
    expect(r).toMatchObject({ mode: "ai", rejected: 1 });
  });
  it("limits AI use per visitor but still answers", async () => {
    read.mockResolvedValue([]);
    for (let i = 0; i < 5; i++) await send({ request, useAi: true }, "9.9.9.9");
    const res = await send({ request, useAi: true }, "9.9.9.9");
    expect(res.status).toBe(200);
    expect(((await res.json()) as Review).notice).toMatch(/5 requests a minute/);
    expect(read).toHaveBeenCalledTimes(5);
  });
  it("rejects AI output that isn't the agreed format", () => {
    for (const t of [undefined, "", "not json", "[]", '{"points":"x"}']) expect(() => parsePoints(t)).toThrow();
    expect(parsePoints('{"points":[{"bad":1}]}')).toHaveLength(1);
  });
});
