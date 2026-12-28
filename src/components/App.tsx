"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MAX_QUESTIONS, SECTIONS, briefText, buildQuestions, checklistItems, checklistText, questionsText } from "@/lib/brief";
import { buildReview } from "@/lib/engine";
import { MAX_REQUEST, MIN_REQUEST, reviewSchema, type Category, type Item, type Review } from "@/lib/types";
import { CopyButton } from "./CopyButton";
import { Marked } from "./Marked";
import { Row } from "./Row";
import { SAMPLES } from "./samples";
import { EMPTY, clear, freshReview, load, save, type Saved } from "./store";

const TABS = ["Brief", "Checklist", "Questions"] as const;
type Tab = (typeof TABS)[number];
const newId = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function App() {
  const [draft, setDraft] = useState<Saved>(EMPTY);
  const [ready, setReady] = useState(false);
  const [ai, setAi] = useState(false);
  const [useAi, setUseAi] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const saved = load();
    if (saved) setDraft(saved);
    setReady(true);
    fetch("/api/review").then((r) => r.json()).then((d: { ai?: boolean }) => setAi(d.ai === true)).catch(() => setAi(false));
  }, []);
  useEffect(() => { if (ready) save(draft); }, [draft, ready]);

  const review = async (event: React.FormEvent) => {
    event.preventDefault();
    const text = draft.text;
    if (text.trim().length < MIN_REQUEST) {
      setError("Paste the client’s message first. A sentence or two is enough.");
      input.current?.focus();
      return;
    }
    setError(null);
    setBusy(true);
    let result: Review;
    try {
      if (!(ai && useAi)) throw new Error("rules");
      const res = await fetch("/api/review", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ request: text, useAi: true }), signal: AbortSignal.timeout(28_000) });
      result = reviewSchema.parse(await res.json());
    } catch {
      // The rules run in the browser, so a review works with no server, no key and no connection.
      result = buildReview(text, null, ai && useAi ? "AI reading couldn’t be reached, so this review used the built-in rules. Check the lines it couldn’t sort." : null);
    }
    setBusy(false);
    setDraft(freshReview(text, result));
    window.scrollTo({ top: 0 });
    requestAnimationFrame(() => title.current?.focus());
  };

  const restart = () => {
    const { text } = draft;
    clear();
    setDraft({ ...EMPTY, text });
    requestAnimationFrame(() => input.current?.focus());
  };

  return (
    <div className="mx-auto max-w-[84rem] px-4 pb-16 sm:px-8">
      <header className="flex min-h-16 items-center justify-between">
        <p className="font-display text-xl font-bold">BriefReady</p>
        {draft.review && <button type="button" onClick={restart} className="min-h-11 rounded-md px-3 font-semibold underline underline-offset-4 hover:bg-wash">Edit request or start again</button>}
      </header>

      {draft.review ? (
        <Workspace review={draft.review} draft={draft} setDraft={setDraft} titleRef={title} />
      ) : (
        <main className="grid gap-10 pt-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16 lg:pt-14">
          <div>
            <h1 className="text-[2.6rem] leading-[1.05] font-bold sm:text-6xl">Know what the client actually said</h1>
            <p className="mt-6 max-w-prose text-lg">
              Paste a project request. You get a draft brief built from the client’s own words, and the questions to ask before you start.
            </p>
            <ul className="mt-8 space-y-3 text-lg">
              <li><b className="mark-confirmed px-1">Confirmed</b> The client wrote it, and you can see where.</li>
              <li><b className="mark-unclear px-1">Unclear</b> They mentioned it, but it could mean different things.</li>
              <li><b className="border-b-2 border-dashed border-plum px-1">Missing</b> Nobody has decided it yet, so you need to ask.</li>
            </ul>
          </div>
          <form onSubmit={review} noValidate>
            <label htmlFor="request" className="font-display text-2xl font-bold">Client’s request</label>
            <textarea id="request" ref={input} value={draft.text} maxLength={MAX_REQUEST} rows={11}
              aria-describedby="request-help" aria-invalid={error ? true : undefined}
              onChange={(e) => { setDraft((d) => ({ ...d, text: e.target.value })); setError(null); }}
              placeholder="Paste the chat message or email here"
              className="mt-3 block w-full rounded-md border-2 border-ink bg-sheet p-4 text-lg leading-relaxed placeholder:text-soft" />
            <p id="request-help" className="mt-2 text-soft">
              {error ? <span role="alert" className="font-semibold text-plum">{error}</span>
                : <>Remove names, passwords and other private details first. {draft.text.length > MAX_REQUEST - 500 && `${MAX_REQUEST - draft.text.length} characters left.`}</>}
            </p>
            {ai && (
              <label className="mt-4 flex cursor-pointer gap-3">
                <input type="checkbox" checked={useAi} onChange={(e) => setUseAi(e.target.checked)} className="mt-1 size-5 shrink-0 accent-teal" />
                <span><b>Read it with AI as well.</b> This sends the text to Google Gemini, which may use it to improve its products. Leave it off to keep the text in this browser.</span>
              </label>
            )}
            <button type="submit" disabled={busy} className="mt-5 min-h-13 w-full rounded-md bg-teal px-8 text-lg font-semibold text-white hover:bg-ink disabled:bg-soft sm:w-auto">
              <span aria-live="polite">{busy ? "Reviewing…" : "Review request"}</span>
            </button>
            <div className="mt-8">
              <p>No request to hand? Try one of ours:</p>
              <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
                {SAMPLES.map((s) => (
                  <button key={s.name} type="button" onClick={() => { setDraft((d) => ({ ...d, text: s.text })); setError(null); }}
                    className="min-h-11 font-semibold underline underline-offset-4 hover:text-teal">{s.name}</button>
                ))}
              </div>
            </div>
          </form>
        </main>
      )}
    </div>
  );
}

function Workspace({ review, draft, setDraft, titleRef }: {
  review: Review; draft: Saved; setDraft: React.Dispatch<React.SetStateAction<Saved>>; titleRef: React.RefObject<HTMLHeadingElement | null>;
}) {
  const [tab, setTab] = useState<Tab>("Brief");
  const [active, setActive] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ item: Item; at: number } | null>(null);
  const { items } = review;

  const setItems = useCallback((fn: (items: Item[]) => Item[]) =>
    setDraft((d) => (d.review ? { ...d, review: { ...d.review, items: fn(d.review.items) } } : d)), [setDraft]);

  const change = (id: string, patch: Partial<Item>) => setItems((all) => all.map((i) => {
    if (i.id !== id) return i;
    const next = { ...i, ...patch };
    if (patch.label !== undefined && patch.label !== i.label && i.origin !== "user") next.edited = true;
    // Only the engine can confirm with the client's words. When a person does it, the brief says so.
    if (patch.status) {
      if (i.status === "confirmed" && !i.confirmedByUser) next.sourced = true;
      next.confirmedByUser = patch.status === "confirmed" && !next.sourced ? true : undefined;
    }
    return next;
  }));
  const remove = (id: string) => {
    const at = items.findIndex((i) => i.id === id);
    if (at < 0) return;
    setUndo({ item: items[at]!, at });
    setItems((all) => all.filter((i) => i.id !== id));
  };
  const restore = () => {
    if (!undo) return;
    setItems((all) => [...all.slice(0, undo.at), undo.item, ...all.slice(undo.at)]);
    setUndo(null);
  };
  const add = (category: Category) => {
    const id = newId("u");
    setItems((all) => [...all, { id, category, topic: null, label: "", status: "confirmed", quote: null, start: null, end: null, reason: null, question: null, origin: "user", confirmedByUser: true }]);
    setTimeout(() => document.querySelector<HTMLTextAreaElement>(`#row-${id} textarea`)?.focus(), 0);
  };
  const addLine = (line: { text: string; start: number; end: number }) =>
    setDraft((d) => (d.review ? { ...d, review: { ...d.review, unsorted: d.review.unsorted.filter((u) => u.start !== line.start),
      items: [...d.review.items, { id: newId("u"), category: "detail", topic: null, label: line.text.replace(/^[-*•]\s*/, ""), status: "unclear", quote: line.text, start: line.start, end: line.end, reason: "You added this line from the request.", question: null, origin: "rule" }] } } : d));

  const pickMark = (id: string) => {
    setActive(id);
    setTab("Brief");
    setTimeout(() => document.getElementById(`row-${id}`)?.scrollIntoView({ block: "center", behavior: "smooth" }), 0);
  };
  const showMark = (id: string) => {
    setActive(id);
    document.getElementById(`mark-${id}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
  };

  const labelled = useMemo(() => items.filter((i) => i.label.trim()), [items]);
  const allQuestions = useMemo(() => buildQuestions(labelled)
    .filter((q) => !draft.removed.includes(q.id))
    .map((q) => ({ ...q, text: draft.edits[q.id] ?? q.text })), [labelled, draft.removed, draft.edits]);
  const shown = [...allQuestions.slice(0, MAX_QUESTIONS), ...draft.added.map((a) => ({ ...a, priority: 0 }))];
  const held = allQuestions.length - Math.min(allQuestions.length, MAX_QUESTIONS);
  const sendable = shown.filter((q) => q.text.trim());
  const checks = checklistItems(labelled);
  const done = new Set(draft.done);
  const count = (s: Item["status"]) => items.filter((i) => i.status === s).length;

  const onTabKey = (e: React.KeyboardEvent) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    const next = TABS[(TABS.indexOf(tab) + step + TABS.length) % TABS.length]!;
    setTab(next);
    document.getElementById(`tab-${next}`)?.focus();
  };

  return (
    <main className="pt-2 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-14 lg:pt-6">
      <section aria-labelledby="request-title" className="lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)] lg:self-start lg:overflow-y-auto lg:pr-2">
        <h1 id="request-title" ref={titleRef} tabIndex={-1} className="text-3xl font-bold outline-none">
          {count("confirmed")} confirmed, {count("unclear")} unclear, {count("missing")} missing
        </h1>
        <p className="mt-1 mb-5 text-soft">Original request. Select a highlight to find it in the brief.</p>
        <Marked request={review.request} items={items} active={active} onPick={pickMark} />
        {review.notice && <p role="status" className="mt-6 border-t-2 border-amber pt-3">{review.notice}</p>}
        {review.mode === "ai" && (
          <p className="mt-6 border-t border-line pt-3 text-soft">
            Read with AI and checked against the request.{review.rejected > 0 && ` ${review.rejected} AI ${review.rejected === 1 ? "point was" : "points were"} discarded because the quote wasn’t in the text.`}
          </p>
        )}
      </section>

      <section aria-label="Results" className="mt-10 lg:mt-0">
        <div role="tablist" aria-label="Results" onKeyDown={onTabKey} className="flex gap-1 border-b-2 border-ink">
          {TABS.map((t) => (
            <button key={t} id={`tab-${t}`} role="tab" type="button" aria-selected={tab === t} aria-controls="panel" tabIndex={tab === t ? 0 : -1} onClick={() => setTab(t)}
              className={`min-h-12 rounded-t-md px-4 font-display text-lg font-bold sm:px-6 ${tab === t ? "bg-ink text-white" : "hover:bg-wash"}`}>
              {t}{t === "Questions" && shown.length > 0 ? ` (${shown.length})` : ""}
            </button>
          ))}
        </div>

        <div id="panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="pt-6">
          {tab === "Brief" && (
            <>
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3 sm:flex-nowrap sm:gap-6">
                <p className="max-w-prose">Edit anything. Only confirmed points go into the brief as facts. The rest is copied as “to be confirmed”.</p>
                <CopyButton primary label="Copy brief" text={() => briefText(labelled)} />
              </div>
              {SECTIONS.map(({ category, title }) => {
                const rows = items.filter((i) => i.category === category);
                return (
                  <section key={category} aria-label={title} className="mb-8">
                    <div className="flex items-end justify-between pb-1">
                      <h2 className="text-xl font-bold">{title}</h2>
                      <button type="button" onClick={() => add(category)} aria-label={`Add to ${title}`} className="min-h-11 px-2 font-semibold text-teal underline underline-offset-4 hover:text-ink">Add</button>
                    </div>
                    {rows.length ? (
                      <ul className="border-b border-line">
                        {rows.map((i) => <Row key={i.id} item={i} active={active === i.id} onChange={(p) => change(i.id, p)} onRemove={() => remove(i.id)} onShow={() => showMark(i.id)} />)}
                      </ul>
                    ) : <p className="border-t border-line py-3 text-soft">Nothing found in the request.</p>}
                  </section>
                );
              })}
              {review.unsorted.length > 0 && (
                <section aria-label="Lines to read yourself" className="mb-8">
                  <h2 className="text-xl font-bold">Lines to read yourself</h2>
                  <p className="mt-1 text-soft">BriefReady couldn’t sort these, so they aren’t in the brief.</p>
                  <ul className="mt-2 border-b border-line">
                    {review.unsorted.map((u) => (
                      <li key={u.start} className="flex items-start justify-between gap-4 border-t border-line py-3">
                        <q className="min-w-0 [overflow-wrap:anywhere]">{u.text}</q>
                        <button type="button" onClick={() => addLine(u)} className="shrink-0 px-2 font-semibold text-teal underline underline-offset-4 hover:text-ink">Add to brief</button>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}

          {tab === "Checklist" && (
            <>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 sm:flex-nowrap sm:gap-6">
                <p className="max-w-prose">Only confirmed deliverables and features are listed here.</p>
                <CopyButton primary label="Copy checklist" text={() => checklistText(labelled, done)} />
              </div>
              {checks.length ? (
                <ul className="border-b border-line">
                  {checks.map((i) => (
                    <li key={i.id} className="border-t border-line">
                      <label className="flex min-h-12 cursor-pointer items-center gap-3 py-2 text-lg">
                        <input type="checkbox" checked={done.has(i.id)} className="size-5 shrink-0 accent-teal"
                          onChange={(e) => setDraft((d) => ({ ...d, done: e.target.checked ? [...d.done, i.id] : d.done.filter((x) => x !== i.id) }))} />
                        <span className={done.has(i.id) ? "line-through decoration-2" : ""}>{i.label}</span>
                        {i.confirmedByUser && <span className="text-base text-soft">Added by you</span>}
                      </label>
                    </li>
                  ))}
                </ul>
              ) : <p className="border-y border-line py-4">Nothing is confirmed yet. Send the questions first, then confirm points in the brief.</p>}
            </>
          )}

          {tab === "Questions" && (
            <>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3 sm:flex-nowrap sm:gap-6">
                <p className="max-w-prose">Most important first. Edit them to sound like you, then paste the message into your chat or email.</p>
                <CopyButton primary label="Copy questions" text={() => questionsText(sendable)} />
              </div>
              {shown.length ? (
                <ol className="border-b border-line">
                  {shown.map((q, n) => {
                    const own = draft.added.some((a) => a.id === q.id);
                    return (
                      <li key={q.id} className="flex items-start gap-3 border-t border-line py-3 text-lg">
                        <span className="w-6 shrink-0 pt-1 font-display font-bold" aria-hidden>{n + 1}</span>
                        <textarea id={`q-${q.id}`} aria-label={`Question ${n + 1}`} rows={1} value={q.text} className="field block"
                          onChange={(e) => { const text = e.target.value.replace(/\n/g, " ");
                            setDraft((d) => own ? { ...d, added: d.added.map((a) => (a.id === q.id ? { ...a, text } : a)) } : { ...d, edits: { ...d.edits, [q.id]: text } }); }} />
                        <button type="button" aria-label={`Remove question ${n + 1}`} className="grid size-9 shrink-0 place-items-center rounded-md text-xl text-soft hover:bg-plum-tint hover:text-plum"
                          onClick={() => setDraft((d) => own ? { ...d, added: d.added.filter((a) => a.id !== q.id) } : { ...d, removed: [...d.removed, q.id] })}>×</button>
                      </li>
                    );
                  })}
                </ol>
              ) : <p className="border-y border-line py-4">Every point is settled, so there is nothing to ask.</p>}
              <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-1">
                <button type="button" className="min-h-11 font-semibold text-teal underline underline-offset-4 hover:text-ink"
                  onClick={() => { const id = newId("q"); setDraft((d) => ({ ...d, added: [...d.added, { id, text: "" }] })); setTimeout(() => document.getElementById(`q-${id}`)?.focus(), 0); }}>Add a question</button>
                {held > 0 && <p className="text-soft">{held} less important {held === 1 ? "question is" : "questions are"} held back to keep this short. Remove one to see the next.</p>}
              </div>
            </>
          )}
        </div>
      </section>

      {undo && (
        <div role="status" className="fixed inset-x-4 bottom-4 z-10 mx-auto flex max-w-md items-center justify-between gap-4 rounded-md bg-ink px-4 py-2 text-white">
          <span className="min-w-0 truncate">Removed “{undo.item.label || "empty line"}”</span>
          <span className="flex shrink-0"><button type="button" onClick={restore} className="min-h-11 px-3 font-semibold underline underline-offset-4">Undo</button>
          <button type="button" onClick={() => setUndo(null)} aria-label="Dismiss" className="min-h-11 px-3 text-xl">×</button></span>
        </div>
      )}
    </main>
  );
}
