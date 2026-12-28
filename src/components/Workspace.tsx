"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { answerItem, excludeItem, includeItem, reopenItem } from "@/lib/answer";
import { MAX_QUESTIONS, SECTIONS, SIGN_OFF, briefText, buildQuestions, checklistItems, checklistText, decisionStates, greeting, questionsText, suggestTitle } from "@/lib/brief";
import { decisionFor } from "@/lib/decisions";
import type { Category, Item, Review } from "@/lib/types";
import { AgreedPoint } from "./AgreedPoint";
import { CopyButton } from "./CopyButton";
import { Decisions } from "./Decisions";
import { Marked } from "./Marked";
import { OpenPoint } from "./OpenPoint";
import type { Saved } from "./store";

const TABS = ["Brief", "Checklist", "Questions"] as const;
type Tab = (typeof TABS)[number];
const newId = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const smooth = (): ScrollBehavior => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");

export function Workspace({ review, draft, setDraft, titleRef }: {
  review: Review; draft: Saved; setDraft: React.Dispatch<React.SetStateAction<Saved>>; titleRef: React.RefObject<HTMLHeadingElement | null>;
}) {
  const [tab, setTab] = useState<Tab>("Brief");
  const [active, setActive] = useState<string | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);
  const [undo, setUndo] = useState<{ item: Item; at: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const { items } = review;

  const setItems = useCallback((fn: (items: Item[]) => Item[]) =>
    setDraft((d) => (d.review ? { ...d, review: { ...d.review, items: fn(d.review.items) } } : d)), [setDraft]);
  const change = (id: string, fn: (i: Item) => Item) => setItems((all) => all.map((i) => (i.id === id ? fn(i) : i)));
  const settle = (id: string, fn: (i: Item) => Item) => { change(id, fn); setFresh(id); };
  const reword = (id: string, label: string) => change(id, (i) => ({ ...i, label, edited: i.origin === "user" ? i.edited : true }));
  const reopen = (i: Item) => change(i.id, (x) => x.before ? reopenItem(x)
    : { ...x, status: "unclear", reason: "You weren’t sure about this one.", question: x.question ?? `Can you confirm this: ${x.label}?` });
  const remove = (id: string) => {
    const at = items.findIndex((i) => i.id === id);
    if (at < 0) return;
    setUndo({ item: items[at]!, at });
    setItems((all) => all.filter((i) => i.id !== id));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setUndo(null), 10_000);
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
  const addLine = (line: Review["unsorted"][number]) => setDraft((d) => (d.review ? { ...d, review: { ...d.review,
    unsorted: d.review.unsorted.filter((u) => u.start !== line.start),
    items: [...d.review.items, { id: newId("u"), category: "detail", topic: null, label: "Note", status: "unclear", quote: line.text, start: line.start, end: line.end, reason: "Write what this means for the project.", question: `You wrote “${line.text}”. What does that mean for the project?`, origin: "user" }] } } : d));

  const goTo = (id: string) => {
    setActive(id);
    setTab("Brief");
    setTimeout(() => {
      const row = document.getElementById(`row-${id}`);
      row?.scrollIntoView({ block: "center", behavior: smooth() });
      row?.querySelector<HTMLElement>("input, textarea, button")?.focus({ preventScroll: true });
    }, 0);
  };
  const showMark = (id: string) => {
    setActive(id);
    document.getElementById(`mark-${id}`)?.scrollIntoView({ block: "center", behavior: smooth() });
  };

  const labelled = useMemo(() => items.filter((i) => i.label.trim()), [items]);
  const agreed = items.filter((i) => i.status === "confirmed");
  const open = items.filter((i) => i.status !== "confirmed").sort((a, b) => (decisionFor(b.topic)?.priority ?? 55) - (decisionFor(a.topic)?.priority ?? 55));
  const decisions = decisionStates(items);
  const settled = decisions.filter((d) => d.state === "confirmed").length;
  const next = decisions.find((d) => d.state !== "confirmed");
  const title = draft.title ?? suggestTitle(items);

  const allQuestions = useMemo(() => buildQuestions(labelled).filter((q) => !draft.removed.includes(q.id))
    .map((q) => ({ ...q, text: draft.edits[q.id] ?? q.text })), [labelled, draft.removed, draft.edits]);
  const shown = [...allQuestions.slice(0, MAX_QUESTIONS), ...draft.added.map((a) => ({ ...a, priority: 0 }))];
  const held = Math.max(0, allQuestions.length - MAX_QUESTIONS);
  const sendable = shown.filter((q) => q.text.trim());
  const intro = draft.intro ?? greeting(sendable.length);
  const outro = draft.outro ?? SIGN_OFF;
  const checks = checklistItems(labelled);
  const done = new Set(draft.done);

  const onTabKey = (e: React.KeyboardEvent) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    const to = TABS[(TABS.indexOf(tab) + step + TABS.length) % TABS.length]!;
    setTab(to);
    document.getElementById(`tab-${to}`)?.focus();
  };

  return (
    <main className="lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <section aria-labelledby="original" className="on-ink px-4 py-8 sm:px-10 lg:sticky lg:top-0 lg:h-dvh lg:overflow-y-auto lg:px-12 lg:py-10">
        <h2 id="original" className="text-xl font-bold">What the client wrote</h2>
        <p className="mt-1 mb-6 text-mist">Select a highlight to see it in the brief.</p>
        <Marked request={review.request} items={items} active={active} onPick={goTo}
          className={review.request.length > 400 ? "text-lg leading-[1.85]" : "text-xl leading-[1.85] sm:text-2xl sm:leading-[1.8]"} />
        {review.notice && <p role="status" className="mt-8 border-t-2 border-amber pt-3">{review.notice}</p>}
        {review.mode === "ai" && (
          <p className="mt-8 border-t border-soft pt-3 text-mist">
            Read with AI and checked against the request.{review.rejected > 0 && ` ${review.rejected} AI ${review.rejected === 1 ? "point was" : "points were"} discarded because the quote wasn’t in the text.`}
          </p>
        )}
      </section>

      <div className="px-3 py-6 sm:px-8 lg:px-12 lg:py-10">
        <div className="mx-auto max-w-3xl">
          <h1 ref={titleRef} tabIndex={-1} className="text-3xl leading-tight font-bold outline-none sm:text-4xl">
            {settled} of {decisions.length} decisions settled
          </h1>
          <p className="mt-1 mb-5 text-lg" aria-live="polite">
            {next ? <>Most important to ask next: <button type="button" className="link" onClick={() => goTo(next.itemId)}>{next.name.toLowerCase()}</button>.</> : "Everything is settled. You can start."}
          </p>
          <Decisions list={decisions} onPick={goTo} />

          <div role="tablist" aria-label="Results" onKeyDown={onTabKey} className="mt-8 flex gap-1">
            {TABS.map((t) => (
              <button key={t} id={`tab-${t}`} role="tab" type="button" aria-selected={tab === t} aria-controls="panel" tabIndex={tab === t ? 0 : -1} onClick={() => setTab(t)}
                className={`min-h-12 rounded-t-md px-4 font-display text-lg font-bold sm:px-6 ${tab === t ? "bg-sheet" : "text-soft hover:text-ink hover:underline underline-offset-4"}`}>
                {t}{t === "Questions" && shown.length > 0 ? ` (${shown.length})` : ""}
              </button>
            ))}
          </div>

          <div id="panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className={`rounded-b-md bg-sheet pb-6 ${tab === "Brief" ? "rounded-tr-md" : "rounded-t-md"}`}>
            {tab === "Brief" && (
              <>
                <div className="flex items-start justify-between gap-4 px-4 pt-6 pb-5 sm:px-6">
                  <textarea aria-label="Brief title" rows={1} value={title} maxLength={120} onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value.replace(/\n/g, " ") }))}
                    className="field font-display text-2xl leading-tight font-bold sm:text-3xl" />
                  <CopyButton primary label="Copy brief" text={() => briefText(labelled, title)} />
                </div>

                <section aria-labelledby="agreed">
                  <h2 id="agreed" className="sr-only">Confirmed</h2>
                  {SECTIONS.map(({ category, title: name }) => {
                    const rows = agreed.filter((i) => i.category === category);
                    return (
                      <section key={category} aria-label={name} className="border-t border-line py-3">
                        <div className="flex items-center justify-between px-4 sm:px-6">
                          <h3 className="text-lg font-bold">{name}</h3>
                          <button type="button" onClick={() => add(category)} aria-label={`Add to ${name}`} className="link min-h-10 px-1 text-teal">Add</button>
                        </div>
                        {rows.length ? (
                          <ul>
                            {rows.map((i) => <AgreedPoint key={i.id} item={i} active={active === i.id} fresh={fresh === i.id}
                              onLabel={(l) => reword(i.id, l)} onReopen={() => reopen(i)} onRemove={() => remove(i.id)} onShow={() => showMark(i.id)} />)}
                          </ul>
                        ) : <p className="px-4 pb-1 text-soft sm:px-6">Nothing confirmed yet.</p>}
                      </section>
                    );
                  })}
                </section>

                {open.length > 0 && (
                  <section aria-labelledby="open" className="mt-4 bg-wash">
                    <div className="px-4 pt-6 pb-4 sm:px-6">
                      <h2 id="open" className="text-2xl font-bold">To be confirmed</h2>
                      <p className="mt-1 text-soft">Settle a point when the client answers. It will be marked as added by you.</p>
                    </div>
                    <ul>
                      {open.map((i) => <OpenPoint key={i.id} item={i} active={active === i.id}
                        onAnswer={(t) => settle(i.id, (x) => answerItem(x, t))} onInclude={() => settle(i.id, includeItem)} onExclude={() => settle(i.id, excludeItem)}
                        onRemove={() => remove(i.id)} onShow={() => showMark(i.id)} />)}
                    </ul>
                  </section>
                )}

                {review.unsorted.length > 0 && (
                  <section aria-labelledby="unsorted" className="mt-6 px-4 sm:px-6">
                    <h2 id="unsorted" className="text-2xl font-bold">Read these yourself</h2>
                    <p className="mt-1 text-soft">BriefReady couldn’t sort these lines, so they aren’t in the brief.</p>
                    <ul className="mt-3">
                      {review.unsorted.map((u) => (
                        <li key={u.start} className="flex items-start justify-between gap-4 border-t border-line py-3">
                          <q className="min-w-0 [overflow-wrap:anywhere]">{u.text}</q>
                          <button type="button" onClick={() => addLine(u)} className="link shrink-0 text-teal">Add to brief</button>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </>
            )}

            {tab === "Checklist" && (
              <div className="px-4 pt-6 sm:px-6">
                <div className="mb-4 flex items-start justify-between gap-4">
                  <p className="max-w-prose">Only confirmed deliverables and features are here. The list grows as you settle points.</p>
                  <CopyButton primary label="Copy checklist" text={() => checklistText(labelled, done)} />
                </div>
                {checks.length ? (
                  <ul className="border-b border-line">
                    {checks.map((i) => (
                      <li key={i.id} className="border-t border-line">
                        <label className="flex min-h-13 cursor-pointer items-center gap-3 py-2 text-lg">
                          <input type="checkbox" checked={done.has(i.id)} className="size-6 shrink-0 accent-teal"
                            onChange={(e) => setDraft((d) => ({ ...d, done: e.target.checked ? [...d.done, i.id] : d.done.filter((x) => x !== i.id) }))} />
                          <span className={done.has(i.id) ? "line-through decoration-2" : ""}>{i.label}</span>
                          {i.confirmedByUser && <span className="text-base text-soft">Added by you</span>}
                        </label>
                      </li>
                    ))}
                  </ul>
                ) : <p className="border-y border-line py-4">Nothing is confirmed yet. Send the questions first, then settle points in the brief.</p>}
              </div>
            )}

            {tab === "Questions" && (
              <div className="px-4 pt-6 sm:px-6">
                <div className="mb-4 flex items-start justify-between gap-4">
                  <p className="max-w-prose">A message you can send as it is. Click any line to make it sound like you.</p>
                  {sendable.length > 0 && <CopyButton primary label="Copy message" text={() => questionsText(sendable, intro, outro)} />}
                </div>
                {shown.length ? (
                  <div className="border-y border-line py-4 text-lg">
                    <textarea aria-label="Greeting" rows={1} value={intro} className="field block" onChange={(e) => setDraft((d) => ({ ...d, intro: e.target.value }))} />
                    <ol className="my-3 space-y-1">
                      {shown.map((q, n) => {
                        const own = draft.added.some((a) => a.id === q.id);
                        return (
                          <li key={q.id} className="flex items-start gap-2">
                            <span className="w-7 shrink-0 pt-1 font-display font-bold" aria-hidden>{n + 1}.</span>
                            <textarea id={`q-${q.id}`} aria-label={`Question ${n + 1}`} rows={1} value={q.text} className="field block"
                              onChange={(e) => { const text = e.target.value.replace(/\n/g, " ");
                                setDraft((d) => own ? { ...d, added: d.added.map((a) => (a.id === q.id ? { ...a, text } : a)) } : { ...d, edits: { ...d.edits, [q.id]: text } }); }} />
                            <button type="button" aria-label={`Remove question ${n + 1}`} className="grid size-9 shrink-0 place-items-center rounded-md text-xl text-soft hover:bg-plum-tint hover:text-plum"
                              onClick={() => setDraft((d) => own ? { ...d, added: d.added.filter((a) => a.id !== q.id) } : { ...d, removed: [...d.removed, q.id] })}>×</button>
                          </li>
                        );
                      })}
                    </ol>
                    <textarea aria-label="Closing line" rows={1} value={outro} className="field block" onChange={(e) => setDraft((d) => ({ ...d, outro: e.target.value }))} />
                  </div>
                ) : <p className="border-y border-line py-4">Every point is settled, so there is nothing to ask.</p>}
                <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-1">
                  <button type="button" className="link min-h-11 text-teal"
                    onClick={() => { const id = newId("q"); setDraft((d) => ({ ...d, added: [...d.added, { id, text: "" }] })); setTimeout(() => document.getElementById(`q-${id}`)?.focus(), 0); }}>Add a question</button>
                  {held > 0 && <p className="text-soft">{held} less important {held === 1 ? "question is" : "questions are"} held back to keep this short. Remove one to see the next.</p>}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {undo && (
        <div role="status" className="on-ink fixed inset-x-4 bottom-4 z-10 mx-auto flex max-w-md items-center justify-between gap-4 rounded-md px-4 py-2 ring-2 ring-white">
          <span className="min-w-0 truncate">Removed “{undo.item.label || "empty line"}”</span>
          <button type="button" onClick={restore} className="link min-h-11 shrink-0 px-3">Undo</button>
        </div>
      )}
    </main>
  );
}
