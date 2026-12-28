import { describe, expect, it } from "vitest";
import { locateQuote } from "@/lib/quote";
import { sentences, signalsAt } from "@/lib/text";

describe("locateQuote", () => {
  const text = "We’ll  send the\nphotos. Need a “clean” Menu page — by 5 March.";
  it("ignores case, spacing, dashes and curly quotes, but returns the client's own characters", () => {
    expect(locateQuote(text, "we'll send the photos")).toMatchObject({ quote: "We’ll  send the\nphotos" });
    expect(locateQuote(text, '"menu page - by 5 march"')).toMatchObject({ quote: "Menu page — by 5 March" });
  });
  it("gives offsets that slice back to the quote", () => {
    const s = locateQuote(text, "menu page")!;
    expect(text.slice(s.start, s.end)).toBe(s.quote);
  });
  it("rejects words the client didn't write, reordered words and half words", () => {
    expect(locateQuote(text, "contact page")).toBeNull();
    expect(locateQuote(text, "page menu")).toBeNull();
    expect(locateQuote("A shopping list", "shop")).toBeNull();
    expect(locateQuote("A shopping list, a shop", "shop")?.start).toBe(19);
  });
  it("rejects empty and punctuation-only quotes", () => {
    for (const q of ["", "  ", "...", '""']) expect(locateQuote(text, q)).toBeNull();
  });
  it("handles other scripts and emoji", () => {
    expect(locateQuote("🙏 மெனு பக்கம் வேண்டும்", "மெனு பக்கம்")?.quote).toBe("மெனு பக்கம்");
  });
});

describe("reading around a quote", () => {
  const at = (text: string, word: string) => { const i = text.indexOf(word); return signalsAt(text, i, i + word.length); };
  it("knows how far a “no” reaches", () => {
    expect(at("No blog or login, but we need search", "login").negated).toBe(true);
    expect(at("No blog or login, but we need search", "search").negated).toBe(false);
    expect(at("Don’t forget the gallery", "gallery").negated).toBe(false);
  });
  it("doesn't let “maybe” soften what came before it", () => {
    expect(at("a gallery and maybe a blog", "gallery").hedge).toBeNull();
    expect(at("a gallery and maybe a blog", "blog").hedge).toBe("maybe");
  });
  it("doesn't split on Rs. or decimals", () => {
    expect(sentences("Budget Rs. 20,000 for v2.5 only. Thanks").length).toBe(2);
  });
});
