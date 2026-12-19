import { observations } from "../lib/observations";
import { NOTE_LABELS, type NoteId, type TableWork } from "../../shared/tableWork";
import type { RoomState, TrayId } from "../../shared/types";
import type { Send } from "../lib/roomClient";
import { porterFor } from "../lib/porters";
import { UiActionIcon } from "./art/PhoneAssets";

export type LedgerDesk = {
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

export function SharedNotes({ state }: { state: RoomState }) {
  const notes = state.tableWork?.notes ?? {};
  const slips = Object.values(state.tableWork?.weighings ?? {});
  const pages = observations(state.tableWork);
  const findings = Object.keys(state.pinnedFindings) as TrayId[];
  const entries = Object.keys(notes) as NoteId[];
  return (
    <details className="table-notes">
      <summary>
        <span>Shared notes · {entries.length + slips.length + pages.length}</span>
        <span className="flex items-center gap-1" aria-label={`${findings.length} of 4 findings logged`}>
          {(["A", "B", "C", "D"] as const).map(tray => (
            <span key={tray} data-logged={state.pinnedFindings[tray] && tray}>{tray}</span>
          ))}
        </span>
      </summary>
      <div className="folio-sheet divide-y divide-[#6b4b29]/30 px-4">
        {!entries.length && !slips.length && !pages.length && <p className="py-3 text-base italic">Pin a loose slip or a passage from the gate log for everyone to read.</p>}
        {pages.map(page => (
          <article key={page.title + page.text}>
            <h3>{page.title} <bdi>{page.by}</bdi></h3>
            <p>{page.text}</p>
          </article>
        ))}
        {entries.map(id => (
          <article key={id}>
            <h3>{NOTE_LABELS[id]} <bdi>{notes[id]!.by}</bdi></h3>
            <p>{notes[id]!.text}</p>
          </article>
        ))}
        {slips.map(slip => (
          <article key={slip.id}>
            <h3>{porterFor(slip.id)} · {slip.seal} <bdi>{slip.by}</bdi></h3>
            <p>{slip.category} · {slip.gross} minas loaded · {slip.net} minas of cargo</p>
          </article>
        ))}
        {findings.map(tray => {
          const finding = state.pinnedFindings[tray]!;
          return (
            <article key={tray}>
              <h3>Ledger {tray} <bdi>{finding.pinnedBy}</bdi></h3>
              <p>{finding.label}</p>
              {finding.readBy && finding.readBy !== finding.pinnedBy && <p>Reading by {finding.readBy}</p>}
            </article>
          );
        })}
      </div>
    </details>
  );
}
