"use client";
import { useDeferredValue, useMemo, useRef, useState } from "react";
import { buildReview } from "@/lib/engine";
import { buildQuestions } from "@/lib/brief";
import { MAX_REQUEST, MIN_REQUEST } from "@/lib/types";
import { Marked } from "./Marked";
import { SAMPLES } from "./samples";

export function Start({ text, setText, ai, useAi, setUseAi, busy, onReview }: {
  text: string; setText: (t: string) => void; ai: boolean; useAi: boolean; setUseAi: (v: boolean) => void; busy: boolean; onReview: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const late = useDeferredValue(text);
  const typed = late.trim().length >= MIN_REQUEST;
  const shown = typed ? late : SAMPLES[0]!.text;
  const live = useMemo(() => buildReview(shown), [shown]);
  const ask = useMemo(() => buildQuestions(live.items).slice(0, 3), [live]);
  const count = (s: string) => live.items.filter((i) => i.status === s).length;

  const submit = () => {
    if (text.trim().length < MIN_REQUEST) {
      setError("Paste the client’s message first. A sentence or two is enough.");
      input.current?.focus();
      return;
    }
    onReview();
  };

  return (
    <main className="grid lg:min-h-[calc(100dvh-4rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="bg-sheet px-4 pt-8 pb-12 sm:px-10 lg:px-14 lg:pt-14">
        <div className="mx-auto max-w-2xl lg:mr-0">
          <h1 className="text-[2.7rem] leading-[1.02] font-bold tracking-[-0.02em] sm:text-6xl">Know what the client actually said</h1>
          <p className="mt-5 max-w-xl text-lg">Paste a project request. You get a brief built only from the client’s words, and the questions to ask before you start.</p>
          <form className="mt-8" noValidate onSubmit={(e) => { e.preventDefault(); submit(); }}>
            <label htmlFor="request" className="font-display text-xl font-bold">Client’s request</label>
            <textarea id="request" ref={input} value={text} maxLength={MAX_REQUEST} rows={6} aria-describedby="request-help" aria-invalid={error ? true : undefined}
              onChange={(e) => { setText(e.target.value); setError(null); }}
              onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submit(); } }}
              placeholder="Paste the chat message or email here"
              className="mt-2 block w-full rounded-md border-2 border-ink bg-white p-4 text-lg leading-relaxed placeholder:text-soft" />
            <p id="request-help" className="mt-2 text-soft">
              {error ? <span role="alert" className="font-semibold text-plum">{error}</span>
                : <>Remove names, passwords and other private details first.{text.length > MAX_REQUEST - 500 && ` ${MAX_REQUEST - text.length} characters left.`}</>}
            </p>
            {ai && (
              <label className="mt-4 flex cursor-pointer gap-3">
                <input type="checkbox" checked={useAi} onChange={(e) => setUseAi(e.target.checked)} className="mt-1 size-5 shrink-0 accent-teal" />
                <span><b>Read it with AI as well.</b> This sends the text to Google Gemini, which may use it to improve its products. Leave it off to keep the text in this browser.</span>
              </label>
            )}
            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
              <button type="submit" disabled={busy} className="min-h-13 w-full rounded-md bg-teal px-8 text-lg font-semibold text-white hover:bg-ink disabled:bg-soft sm:w-auto">
                <span aria-live="polite">{busy ? "Reviewing…" : "Review request"}</span>
              </button>
              <p className="flex flex-wrap gap-x-4">
                <span>Or try:</span>
                {SAMPLES.map((s) => <button key={s.name} type="button" className="link" onClick={() => { setText(s.text); setError(null); }}>{s.name}</button>)}
              </p>
            </div>
          </form>
        </div>
      </div>

      <section aria-label={typed ? "Live preview" : "Example"} className="on-ink px-4 py-10 sm:px-10 lg:px-14 lg:py-14">
        <div className="max-w-2xl lg:sticky lg:top-14">
          <h2 className="text-xl font-bold">{typed ? "Your request, marked up as you type" : "What BriefReady sees in a request"}</h2>
          <div className="mt-6 max-h-[60dvh] overflow-y-auto pr-2" tabIndex={0} role="region" aria-label="Marked request">
            <Marked request={shown} items={live.items} className={shown.length > 400 ? "text-lg leading-[1.85]" : "text-2xl leading-[1.75] sm:text-[1.9rem]"} />
          </div>
          <dl className="mt-8 grid gap-5 sm:grid-cols-3">
            {([["confirmed", "Confirmed", "The client wrote it.", "mark mark-confirmed"], ["unclear", "Unclear", "It could mean two things.", "mark mark-unclear"], ["missing", "Missing", "Nobody has decided it.", "border-b-2 border-dashed border-mist pb-0.5"]] as const).map(([k, name, note, look]) => (
              <div key={k}>
                <dt className="font-display text-xl font-bold"><span className={look}>{count(k)} {name.toLowerCase()}</span></dt>
                <dd className="mt-1.5 text-mist">{note}</dd>
              </div>
            ))}
          </dl>
          {ask.length > 0 && (
            <div className="mt-10 border-t border-soft pt-6">
              <h3 className="text-xl font-bold">First things to ask</h3>
              <ol className="mt-3 list-decimal space-y-2 pl-5 text-lg marker:font-bold">
                {ask.map((q) => <li key={q.id} className="pl-1">{q.text}</li>)}
              </ol>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
