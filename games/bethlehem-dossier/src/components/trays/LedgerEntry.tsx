import { useId, useState } from "react";
import type { PinnedFinding } from "../../../shared/types";
import { sfx } from "../../lib/sfx";
import { DeskDialog } from "../DeskDialog";
import { DeskMark } from "../art/DeskMarks";
import { RecordSeal } from "../art/LedgerTools";

interface Candidate {
  code: string;
  detail?: string;
  crossed?: boolean;
}

interface Props {
  label: string;
  code: string;
  onSelect: (code: string) => void;
  evidence: number | null;
  reading: string;
  onPin: (code: string, evidence: number) => void;
  candidates: Candidate[];
}

// A private pencil mark may guide a choice, but never prevent a player
// from reconsidering one. Choosing an entry never submits it to the TV.
export function LedgerEntry({ label, code, onSelect, evidence, reading, onPin, candidates }: Props) {
  const [choosing, setChoosing] = useState(false);
  const id = useId();
  const picked = candidates.find(item => item.code === code);
  const ready = picked && evidence !== null;
  return (
    <div className="folio-sheet ledger-entry">
      <div className="filing-heading" aria-hidden="true">
        <DeskMark name="pen" /> Clerk’s finding
      </div>
      <h3>{label}</h3>
      <button className="entry-choice" type="button" data-candidate={code} aria-haspopup="dialog"
        onClick={() => { sfx.play("slide"); setChoosing(true); }}>
        {picked ? (
          <span><strong>{picked.code}</strong>{picked.detail && " · " + picked.detail}</span>
        ) : <span>Choose {label.toLowerCase()}</span>}
        <em>{picked ? "Change" : ""} →</em>
      </button>
      <div className="entry-seal">
        <p id={id} role="status">{reading}</p>
        <button type="button" aria-label="Log" aria-describedby={id} disabled={!ready}
          onClick={() => { if (picked && evidence !== null) onPin(code, evidence); }}>
          <RecordSeal fresh={false} />
          Log
        </button>
      </div>
      {choosing && (
        <DeskDialog label={label} onClose={() => setChoosing(false)} className="folio-sheet entry-book">
          <header>
            <h2>{label}</h2>
            <button type="button" onClick={() => setChoosing(false)}>Cancel</button>
          </header>
          <div className={candidates.length > 6 ? "beacon-rows" : "entry-rows"}>
            {candidates.map(row => (
              <button key={row.code} type="button" data-option={row.code} aria-pressed={row === picked}
                data-crossed={row.crossed || undefined}
                onClick={() => {
                  sfx.play("click");
                  onSelect(row.code);
                  setChoosing(false);
                }}>
                <strong>{row.code}</strong>
                {row.detail && <span>{row.detail}</span>}
                {row.crossed && <span className="sr-only">Crossed out</span>}
              </button>
            ))}
          </div>
          {candidates.some(row => row.crossed) && <p>Choose a crossed-out entry to restore it.</p>}
        </DeskDialog>
      )}
    </div>
  );
}

export function Receipt({ finding }: { finding: PinnedFinding }) {
  return (
    <article className="folio-sheet finding-receipt" role="status">
      <RecordSeal fresh />
      <h3>Finding logged</h3>
      <p>{finding.label}</p>
      {finding.readBy && <p>Reading by <bdi>{finding.readBy}</bdi></p>}
      <p>Filed by <bdi>{finding.pinnedBy}</bdi></p>
    </article>
  );
}
