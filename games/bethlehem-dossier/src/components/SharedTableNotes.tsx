import { useState, type ReactElement } from "react";
import { Folio, Leaf, Register } from "./Folio";
import type { ItemId } from "../../shared/tableTypes";
import { observations } from "../lib/observations";
import { NOTE_LABELS, type NoteId, type TableWork } from "../../shared/tableWork";
import type { RoomState, TrayId } from "../../shared/types";
import type { Send } from "../lib/roomClient";
import { porterFor } from "../lib/porters";
import { UiActionIcon } from "./art/PhoneAssets";

export type LedgerDesk = {
  active?: ItemId;
  paired: boolean;
  hasPage: boolean;
  hasTool: boolean;
  work?: TableWork;
  state: RoomState;
  playerId: string;
  send: Send;
};

// A pin identifies an excerpt. Its wording and credit come back from the TV.
export function PinNote({ desk, note }: { desk?: LedgerDesk; note: NoteId }) {
  if (!desk) return null;
  const saved = desk.work?.notes[note];
  return (
    <button type="button" className="table-pin" data-note={note} disabled={!!saved}
      aria-label={`${saved ? "Pinned" : "Pin"} ${NOTE_LABELS[note]}`}
      onClick={() => desk.send({ type: "TABLE_NOTE", note })}>
      <UiActionIcon name={saved ? "verifiedStamp" : "pinTack"} className="size-5 shrink-0" />
      {saved ? <span>{NOTE_LABELS[note]} · <bdi>{saved.by}</bdi></span> : <>Pin {NOTE_LABELS[note]}</>}
    </button>
  );
}

export function noteCount(state: RoomState) {
  const work = state.tableWork;
  return Object.keys(work?.notes ?? {}).length + Object.keys(work?.weighings ?? {}).length
    + observations(work).length + Object.keys(state.pinnedFindings).length;
}

function NoteBook({ title, records, size, empty }: {
  title: string; records: ReactElement[]; size: number; empty: string;
}) {
  // The TV sorts fresh signatures first. Once a phone has the notes
  // open, append new ones so an incoming observation never turns its page.
  const [order, setOrder] = useState(() => records.map(record => record.key));
  const byKey = new Map(records.map(record => [record.key, record]));
  const fresh = records.filter(record => !order.includes(record.key));
  if (fresh.length) setOrder([...order, ...fresh.map(record => record.key)]);
  return (
    <div className="folio-sheet px-4">
      {records.length ? (
        <Register label={title} size={size} className="divide-y divide-[#6b4b29]/30">
          {order.map(id => byKey.get(id))}
        </Register>
      ) : <p className="py-4 text-lg italic">{empty}</p>}
    </div>
  );
}

export function SharedNotes({ state }: { state: RoomState }) {
  const notes = state.tableWork?.notes ?? {};
  const slips = Object.values(state.tableWork?.weighings ?? {});
  const pages = observations(state.tableWork);
  const findings = Object.keys(state.pinnedFindings) as TrayId[];
  const entries = Object.keys(notes) as NoteId[];
  const total = entries.length + pages.length + slips.length + findings.length;
  return (
    <section className="table-notes">
      <h2 className="desk-heading">
        <span>Shared notes · {total}</span>
        <span className="flex items-center gap-1" aria-label={`${findings.length} of 4 findings logged`}>
          {(["A", "B", "C", "D"] as const).map(tray => (
            <span key={tray} data-logged={state.pinnedFindings[tray] && tray}>{tray}</span>
          ))}
        </span>
      </h2>
      {total === 0 ? (
        <article className="folio-sheet px-4">
          <h3>Leave a note for the table</h3>
          <p>Pin a clue from Loose slips, a passage from the gate log or a reading from a tool. Everyone can use it, even after you put the item down.</p>
        </article>
      ) : (
        <Folio name="Notebook" start={entries.length ? "clues" : pages.length ? "readings" : slips.length ? "weights" : "findings"}>
          <Leaf id="clues" title={"Clues " + entries.length}>
            <NoteBook title="clues" size={2} empty="Pin a loose slip or a passage from the gate log." records={
              entries.map(id => (
                <article key={id}>
                  <h3>{NOTE_LABELS[id]} <bdi>{notes[id]!.by}</bdi></h3>
                  <p>{notes[id]!.text}</p>
                </article>
              ))
            } />
          </Leaf>
          <Leaf id="readings" title={"Readings " + pages.length}>
            <NoteBook title="readings" size={3} empty="Sign a reading on a tool or check a lead." records={
              pages.map(page => (
                <article key={page.title + page.text}>
                  <h3>{page.title} <bdi>{page.by}</bdi></h3>
                  <p>{page.text}</p>
                </article>
              ))
            } />
          </Leaf>
          <Leaf id="weights" title={"Cargo " + slips.length}>
            <NoteBook title="weighings" size={3} empty="Pin a weighing from the caravan manifest." records={
              slips.map(slip => (
                <article key={slip.id}>
                  <h3>{porterFor(slip.id)} · {slip.seal} <bdi>{slip.by}</bdi></h3>
                  <p>{slip.category} · {slip.gross} minas loaded · {slip.net} minas of cargo</p>
                </article>
              ))
            } />
          </Leaf>
          <Leaf id="findings" title={"Filed " + findings.length}>
            <NoteBook title="findings" size={2} empty="File a finding to see its evidence here." records={
              findings.map(tray => {
                const finding = state.pinnedFindings[tray]!;
                return (
                  <article key={tray}>
                    <h3>Ledger {tray} <bdi>{finding.pinnedBy}</bdi></h3>
                    <p>{finding.label}</p>
                    {finding.readBy && finding.readBy !== finding.pinnedBy && <p>Reading by {finding.readBy}</p>}
                  </article>
                );
              })
            } />
          </Leaf>
        </Folio>
      )}
    </section>
  );
}
