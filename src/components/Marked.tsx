"use client";
import { useMemo } from "react";
import type { Item } from "@/lib/types";

type Piece = { text: string; item: Item | null; first: boolean };

/** Cuts the request into runs so overlapping quotes each stay clickable. The shortest quote wins. */
export function pieces(request: string, items: Item[]): Piece[] {
  const spans = items.filter((i) => i.start !== null && i.end !== null && i.status !== "missing");
  const cuts = [...new Set([0, request.length, ...spans.flatMap((i) => [i.start!, i.end!])])].sort((a, b) => a - b);
  const seen = new Set<string>();
  const out: Piece[] = [];
  for (let n = 0; n < cuts.length - 1; n++) {
    const [s, e] = [cuts[n]!, cuts[n + 1]!];
    const item = spans.filter((i) => i.start! <= s && i.end! >= e).sort((a, b) => a.end! - a.start! - (b.end! - b.start!))[0] ?? null;
    const last = out.at(-1);
    if (last && last.item?.id === item?.id) last.text += request.slice(s, e);
    else out.push({ text: request.slice(s, e), item, first: !!item && !seen.has(item.id) });
    if (item) seen.add(item.id);
  }
  return out;
}

export function Marked({ request, items, active = null, onPick, className = "" }: {
  request: string; items: Item[]; active?: string | null; onPick?: (id: string) => void; className?: string;
}) {
  const parts = useMemo(() => pieces(request, items), [request, items]);
  return (
    <p className={`whitespace-pre-wrap [overflow-wrap:anywhere] ${className}`}>
      {parts.map((p, n) => {
        const { item } = p;
        if (!item) return <span key={n}>{p.text}</span>;
        // A point settled by the user stays amber here: the client's own words are still unclear.
        const status = (item.before?.status ?? item.status) === "confirmed" && !item.confirmedByUser ? "confirmed" : "unclear";
        const look = `mark mark-${status} ${active === item.id ? "mark-on" : ""}`;
        if (!onPick) return <span key={n} className={look}>{p.text}</span>;
        return (
          <span key={n} id={p.first ? `mark-${item.id}` : undefined} role="button" tabIndex={p.first ? 0 : -1}
            aria-label={`${p.text}. ${status === "confirmed" ? "Confirmed" : "Unclear"}: ${item.label}`} className={look}
            onClick={() => onPick(item.id)}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onPick(item.id); } }}>
            {p.text}
          </span>
        );
      })}
    </p>
  );
}
