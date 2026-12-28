"use client";
import { STATUSES, type Item, type Status } from "@/lib/types";

const TONE: Record<Status, string> = {
  confirmed: "bg-teal text-white",
  unclear: "bg-amber text-ink",
  missing: "bg-plum text-white",
};
export const STATUS_NAME: Record<Status, string> = { confirmed: "Confirmed", unclear: "Unclear", missing: "Missing" };

export function Row({ item, active, onChange, onRemove, onShow }: {
  item: Item; active: boolean;
  onChange: (patch: Partial<Item>) => void; onRemove: () => void; onShow: () => void;
}) {
  const yours = item.origin === "user" || item.confirmedByUser;
  // Missing means nobody wrote it, so an item with a quote can't be set to Missing.
  const options = STATUSES.filter((s) => (s === "missing" ? item.quote === null : true));
  return (
    <li id={`row-${item.id}`} data-status={item.status}
      className={`grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 border-t border-line py-3 sm:grid-cols-[7.5rem_1fr_auto] ${active ? "bg-wash" : ""}`}>
      <div className="order-1 col-start-1 sm:order-none">
        <select aria-label={`Status of ${item.label}`} value={item.status}
          onChange={(e) => {
            const status = e.target.value as Status;
            onChange({ status });
            // "Deadline" alone settles nothing, so move to the wording to type the answer.
            if (status === "confirmed" && item.status !== "confirmed" && !item.sourced) { const f = document.querySelector<HTMLTextAreaElement>(`#row-${item.id} textarea`); f?.focus(); f?.setSelectionRange(f.value.length, f.value.length); }
          }}
          className={`h-8 w-[7.25rem] cursor-pointer rounded-md px-2 text-sm font-semibold ${TONE[item.status]}`}>
          {options.map((s) => <option key={s} value={s} className="bg-white text-ink">{STATUS_NAME[s]}</option>)}
        </select>
      </div>
      <div className="order-3 col-span-2 min-w-0 sm:order-none sm:col-span-1">
        <textarea aria-label="Wording" rows={1} value={item.label} className="field block font-semibold"
          onChange={(e) => onChange({ label: e.target.value.replace(/\n/g, " ") })} />
        {item.quote && (
          <button type="button" onClick={onShow} className="block text-left text-[0.95rem] text-soft underline decoration-line underline-offset-4 hover:decoration-ink">
            <span className="sr-only">Show in the request: </span>“{item.quote}”
          </button>
        )}
        {yours ? <p className="text-[0.95rem] text-soft">{item.quote ? "Confirmed by you, not by these words alone." : "Added by you. The request doesn’t say this."}</p>
          : item.edited && item.quote ? <p className="text-[0.95rem] text-soft">Reworded by you.</p>
          : item.reason && item.status !== "confirmed" ? <p className="text-[0.95rem] text-soft">{item.reason}</p> : null}
      </div>
      <button type="button" onClick={onRemove} aria-label={`Remove ${item.label}`}
        className="order-2 grid size-8 place-items-center rounded-md text-xl text-soft hover:bg-plum-tint hover:text-plum sm:order-none">×</button>
    </li>
  );
}
