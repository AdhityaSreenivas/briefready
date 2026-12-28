"use client";
import { useEffect, useRef, useState } from "react";
import { buildReview } from "@/lib/engine";
import { reviewSchema, type Review } from "@/lib/types";
import { Start } from "./Start";
import { Workspace } from "./Workspace";
import { EMPTY, clear, freshReview, load, save, type Saved } from "./store";

export function App() {
  const [draft, setDraft] = useState<Saved>(EMPTY);
  const [ready, setReady] = useState(false);
  const [ai, setAi] = useState(false);
  const [useAi, setUseAi] = useState(false);
  const [busy, setBusy] = useState(false);
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const saved = load();
    if (saved) setDraft(saved);
    setReady(true);
    fetch("/api/review").then((r) => r.json()).then((d: { ai?: boolean }) => setAi(d.ai === true)).catch(() => setAi(false));
  }, []);
  useEffect(() => { if (ready) save(draft); }, [draft, ready]);

  const review = async () => {
    const { text } = draft;
    const wantsAi = ai && useAi;
    let result: Review | null = null;
    if (wantsAi) {
      setBusy(true);
      try {
        const res = await fetch("/api/review", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ request: text, useAi: true }), signal: AbortSignal.timeout(28_000) });
        result = reviewSchema.parse(await res.json());
      } catch { /* the rules below still give a review */ }
      setBusy(false);
    }
    // The rules run in the browser, so a review works with no server, no key and no connection.
    result ??= buildReview(text, null, wantsAi ? "AI reading couldn’t be reached, so this review used the built-in rules. Check the lines it couldn’t sort." : null);
    setDraft(freshReview(text, result));
    window.scrollTo({ top: 0 });
    requestAnimationFrame(() => title.current?.focus({ preventScroll: true }));
  };
  const restart = () => {
    const { text } = draft;
    clear();
    setDraft({ ...EMPTY, text });
    window.scrollTo({ top: 0 });
    requestAnimationFrame(() => document.getElementById("request")?.focus({ preventScroll: true }));
  };

  return (
    <>
      <header className="flex h-16 items-center justify-between border-b border-line bg-sheet px-4 sm:px-10 lg:px-14">
        <p className="font-display text-2xl font-bold tracking-[-0.02em]">Brief<span className="mark mark-confirmed ml-0">Ready</span></p>
        {draft.review && <button type="button" onClick={restart} className="link min-h-11">Change request</button>}
      </header>
      {draft.review
        ? <Workspace review={draft.review} draft={draft} setDraft={setDraft} titleRef={title} />
        : <Start text={draft.text} setText={(text) => setDraft((d) => ({ ...d, text }))} ai={ai} useAi={useAi} setUseAi={setUseAi} busy={busy} onReview={review} />}
    </>
  );
}
