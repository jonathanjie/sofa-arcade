import { observations } from "../lib/observations";
import { useState } from "react";
import { activeItems, recallItem, TABLE_ITEMS, type Grant, type ItemId } from "../../shared/tableTypes";
import { NOTE_LABELS, type NoteId } from "../../shared/tableWork";
import type { RoomState } from "../../shared/types";
import type { Send } from "../lib/roomClient";
import { porterFor } from "../lib/porters";

export function holderName(state: RoomState, id: ItemId) {
  const owner = state.table?.items[id].owner;
  return owner ? state.players[owner]?.name : undefined;
}

export function TableRecall({ state, send }: { state: RoomState; send: Send }) {
  const [pending, setPending] = useState<Grant | null>(null);
  const table = state.table;
  if (!table || state.paused || state.storySlide) return null;
  const held = activeItems(state).filter(id => table.items[id].owner);
  if (!held.length) return null;
  return (
    <section aria-label="Items in use" className="border-t border-[#D89B2B]/30 pt-2">
      <h3 className="font-serif text-lg font-semibold text-[#F4C173]">In hand</h3>
      {held.map(id => {
        const title = TABLE_ITEMS[id].title;
        const { gen } = table.items[id];
        const confirm = pending?.id === id && pending.gen === gen;
        const holder = holderName(state, id);
        return (
          <div key={id} className="border-b border-[#D89B2B]/20 py-1 font-serif text-base">
            <div className="flex min-h-11 items-center justify-between gap-2">
              <div className="min-w-0 leading-tight">
                <h4>{title}</h4>
                <bdi className="block truncate italic text-[#EAC78E]" title={holder}>{holder}</bdi>
              </div>
              {!confirm && (
                <button type="button" aria-label={`Recall ${title}`} className="min-h-11 px-2 underline underline-offset-4"
                  onClick={() => setPending({ id, gen })}>Recall</button>
              )}
            </div>
            {confirm && (
              <div className="flex items-center justify-between">
                <button type="button" className="min-h-11 font-bold text-[#F8CC79]" onClick={() => {
                  send(recallItem(table, id));
                  setPending(null);
                }}>Return to table</button>
                <button type="button" className="min-h-11 px-2" onClick={() => setPending(null)}>Cancel</button>
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}

// The lower margin shows two slips. Keep every signed reading available
// alongside the pinned passages, including those displaced by a later one.
export function TableMargin({ state }: { state: RoomState }) {
  const pages = observations(state.tableWork);
  const notes = state.tableWork?.notes ?? {};
  const ids = (Object.keys(notes) as NoteId[]).reverse();
  const slips = Object.values(state.tableWork?.weighings ?? {}).reverse();
  // The customs passage already has a permanent place under the ledger.
  const last = ids.find(id => id !== "customs");
  const note = last && notes[last];
  if (!ids.length && !slips.length && !pages.length) return state.guidance === "GUIDED" ? <p className="text-lg italic">Pin a passage on your phone to share it here.</p> : null;
  return (
    <details className="relative mx-auto w-full max-w-[1390px] text-left text-lg leading-tight">
      <summary className="flex cursor-pointer items-center justify-between gap-5 py-1 font-serif">
        {pages.length ? <span className="truncate">
          <strong className="text-[#F6C573]">{pages[0].title}</strong> · {pages[0].text} · <bdi>{pages[0].by}</bdi>
        </span> : last && note ? <span>
          <strong className="text-[#F6C573]">{NOTE_LABELS[last]}</strong>
          <span className="italic"> · <bdi>{note.by}</bdi></span> — {note.text}
        </span> : <span className="italic">{slips.length > 2
          ? "Two slips fit under the ledger. Open all notes to compare the rest."
          : "Anyone can present an appeal on their phone, even with empty hands."}</span>}
        <span className="shrink-0 underline underline-offset-4">All notes ({ids.length + slips.length + pages.length})</span>
      </summary>
      <ol className="folio-sheet absolute inset-x-0 bottom-full max-h-[68dvh] divide-y divide-[#985832]/30 overflow-y-auto px-6 py-2">
        {pages.map(page => (
          <li key={page.title + page.text} className="grid gap-x-5 py-3 md:grid-cols-[17rem_1fr]">
            <div>
              <strong className="text-[#772B20]">{page.title}</strong>
              <bdi className="ml-2 italic [overflow-wrap:anywhere]">{page.by}</bdi>
            </div>
            <p>{page.text}</p>
          </li>
        ))}
        {slips.map(slip => (
          <li key={slip.id} className="grid gap-x-5 py-3 md:grid-cols-[17rem_1fr]">
            <div>
              <strong className="text-[#772B20]">{porterFor(slip.id)} · {slip.seal}</strong>
              <bdi className="ml-2 italic [overflow-wrap:anywhere]">{slip.by}</bdi>
            </div>
            <p>{slip.category} · {slip.gross} minas gross · {slip.net} minas net</p>
          </li>
        ))}
        {ids.map(id => (
          <li key={id} className="grid gap-x-5 py-3 md:grid-cols-[17rem_1fr]">
            <div>
              <strong className="text-[#772B20]">{NOTE_LABELS[id]}</strong>
              <bdi className="ml-2 italic [overflow-wrap:anywhere]">{notes[id]?.by}</bdi>
            </div>
            <p>{notes[id]?.text}</p>
          </li>
        ))}
      </ol>
    </details>
  );
}
