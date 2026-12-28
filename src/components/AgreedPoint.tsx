"use client";
import type { Item } from "@/lib/types";

/** With a mouse, row actions appear when you point at the row. On touch screens they are always there. */
const QUIET = "pointer-fine:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100";

/** One confirmed line of the brief, with its proof. */
export function AgreedPoint({ item, active, fresh, onLabel, onReopen, onRemove, onShow }: {
  item: Item; active: boolean; fresh: boolean;
  onLabel: (label: string) => void; onReopen: () => void; onRemove: () => void; onShow: () => void;
}) {
  return (
    <li id={`row-${item.id}`} data-status="confirmed"
      className={`group flex scroll-mt-24 items-start gap-2 px-4 py-1.5 sm:px-6 ${active ? "bg-teal-tint" : ""} ${fresh ? "just-settled" : ""}`}>
      <svg viewBox="0 0 20 20" aria-hidden className={`mt-2 size-4 shrink-0 ${item.confirmedByUser ? "text-soft" : "text-teal"}`}>
        <path d="M3 10.5l4.5 4.5L17 5" fill="none" stroke="currentColor" strokeWidth="2.6" />
      </svg>
      <div className="min-w-0 flex-1">
        <textarea aria-label="Wording" rows={1} value={item.label} className="field block text-[1.06rem] font-medium"
          onChange={(e) => onLabel(e.target.value.replace(/\n/g, " "))} />
        <p className="text-[0.95rem] text-soft">
          {item.confirmedByUser
            ? <>Added by you{item.quote && <>. The client wrote <button type="button" onClick={onShow} className="underline decoration-line underline-offset-4 hover:decoration-ink">“{item.quote}”</button></>}</>
            : <>Confirmed by <button type="button" onClick={onShow} className="text-left underline decoration-line underline-offset-4 hover:decoration-ink"><span className="sr-only">Show in the request: </span>“{item.quote}”</button></>}
          {item.edited && !item.confirmedByUser && ", reworded by you"}
        </p>
      </div>
      <button type="button" onClick={onReopen} className={`min-h-9 shrink-0 rounded-md px-2 text-[0.95rem] text-soft underline-offset-4 hover:text-ink hover:underline ${item.before ? "" : QUIET}`} aria-label={`${item.before ? "Undo" : "Not sure about"} ${item.label}`}>{item.before ? "Undo" : "Not sure"}</button>
      <button type="button" onClick={onRemove} aria-label={`Remove ${item.label}`} className={`grid size-9 shrink-0 place-items-center rounded-md text-xl text-soft hover:bg-plum-tint hover:text-plum ${QUIET}`}>×</button>
    </li>
  );
}
