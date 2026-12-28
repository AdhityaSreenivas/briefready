"use client";
import { useState } from "react";
import { isYesNo } from "@/lib/answer";
import type { Item } from "@/lib/types";

const HINT: Record<string, string> = {
  deadline: "5 March 2027", budget: "₹30,000", size: "Home, Menu, Contact", content: "Client sends text by 10 March",
  done: "Meera approves, 2 rounds of changes", look: "Like example.com, plain and light", platform: "Android only",
  features: "Book a table, see the menu", deliverable: "Website", purpose: "Local families looking for cakes", hosting: "Client owns the domain",
};

/** One undecided point, with the quickest way to settle it. */
export function OpenPoint({ item, active, onAnswer, onInclude, onExclude, onRemove, onShow }: {
  item: Item; active: boolean; onAnswer: (text: string) => void;
  onInclude: () => void; onExclude: () => void; onRemove: () => void; onShow: () => void;
}) {
  const [text, setText] = useState("");
  const missing = item.status === "missing";
  return (
    <li id={`row-${item.id}`} data-status={item.status} className={`scroll-mt-24 border-t border-line px-4 py-4 sm:px-6 ${active ? "bg-amber-tint" : ""}`}>
      <div className="flex items-start gap-3">
        <span className={`mt-0.5 shrink-0 rounded-[3px] px-2 text-sm leading-6 font-semibold ${missing ? "bg-plum text-white" : "bg-amber"}`}>{missing ? "Missing" : "Unclear"}</span>
        <div className="min-w-0 flex-1">
          <h3 className="font-sans text-base font-semibold">
            {item.label}{" "}
            {item.quote && <button type="button" onClick={onShow} className="link text-left font-normal!"><span className="sr-only">Show in the request: </span>“{item.quote}”</button>}
          </h3>
          {item.reason && <p className="text-[0.95rem] text-soft">{item.reason}</p>}
        </div>
        <button type="button" onClick={onRemove} aria-label={`Remove ${item.label}`} className="-mt-1 grid size-9 shrink-0 place-items-center rounded-md text-xl text-soft hover:bg-plum-tint hover:text-plum">×</button>
      </div>
      {isYesNo(item) ? (
        <div className="mt-2 flex flex-wrap gap-2 sm:pl-[5.4rem]" role="group" aria-label={`Include ${item.label}?`}>
          <button type="button" onClick={onInclude} className="min-h-10 rounded-md border border-ink bg-white px-4 font-semibold hover:bg-ink hover:text-white">Include it</button>
          <button type="button" onClick={onExclude} className="min-h-10 rounded-md border border-ink bg-white px-4 font-semibold hover:bg-ink hover:text-white">Leave it out</button>
        </div>
      ) : (
        <form className="mt-2 flex gap-2 sm:pl-[5.4rem]" onSubmit={(e) => { e.preventDefault(); if (text.trim()) onAnswer(text); }}>
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={200} aria-label={`Answer for ${item.label}`}
            placeholder={`e.g. ${HINT[item.topic ?? ""] ?? "what the client told you"}`}
            className="min-h-10 min-w-0 flex-1 rounded-md border border-soft bg-white px-3 placeholder:text-soft" />
          <button type="submit" disabled={!text.trim()} className="min-h-10 shrink-0 rounded-md bg-ink px-4 font-semibold text-white hover:bg-teal disabled:bg-soft">Settle</button>
        </form>
      )}
    </li>
  );
}
