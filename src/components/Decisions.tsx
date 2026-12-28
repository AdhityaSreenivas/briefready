"use client";
import type { Decision } from "@/lib/brief";

const TONE = { confirmed: "bg-teal", unclear: "bg-amber", missing: "bg-plum" };
const WORD = { confirmed: "settled", unclear: "unclear", missing: "missing" };

/** Every decision the project needs, at a glance. Each one jumps to its line in the brief. */
export function Decisions({ list, onPick }: { list: Decision[]; onPick: (id: string) => void }) {
  return (
    <ol className="grid grid-cols-3 gap-x-1 gap-y-3 min-[480px]:grid-cols-4 sm:grid-cols-6" aria-label="Decisions">
      {list.map((d) => (
        <li key={d.topic} className="min-w-0">
          <button type="button" onClick={() => onPick(d.itemId)} className="group block w-full text-left">
            <span className={`block h-3 ${TONE[d.state]} group-hover:h-4 group-hover:-mt-1`} />
            <span className="mt-1.5 block text-[0.95rem] font-semibold group-hover:underline">{d.name}</span>
            <span className="block text-sm text-soft">{WORD[d.state]}</span>
          </button>
        </li>
      ))}
    </ol>
  );
}
