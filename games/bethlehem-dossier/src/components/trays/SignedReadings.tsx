import { hora } from "../../../shared/patrols";
import { Register } from "../Folio";
import type { LedgerDesk } from "../SharedTableNotes";
import { UiActionIcon } from "../art/PhoneAssets";

type Instrument = "A" | "B" | "C";

function describe(tray: Instrument, evidence: number) {
  if (tray === "C") return hora(evidence);
  if (tray === "B") return `Bull · TA-2 · ${evidence}°`;
  return `${evidence} ${evidence === 1 ? "denarius" : "denarii"} per shekel`;
}

export function ShareReading({ desk, tray, evidence, disabled }: {
  desk: LedgerDesk; tray: Instrument; evidence: number; disabled?: boolean;
}) {
  const saved = desk.work?.readings?.find(r => r.tray === tray && r.evidence === evidence);
  return (
    <button type="button" className="table-pin" data-share-reading={tray}
      data-send-hour={tray === "C" ? evidence : undefined} disabled={disabled || !!saved}
      onClick={() => desk.send({ type: "TABLE_READING", tray, evidence })}>
      <UiActionIcon name={saved ? "verifiedStamp" : "pinTack"} className="size-5 shrink-0" />
      <span>{saved ? "Pinned" : "Pin"} {describe(tray, evidence)}
        {saved && <> · <bdi>{saved.by}</bdi></>}
      </span>
    </button>
  );
}

// Choosing a slip is deliberate. A later observation must never change a
// pending submission, even if two clerks pin different sightings in a row.
export function SignedReadings({ desk, tray, choice, onChoose }: {
  desk: LedgerDesk; tray: Instrument; choice: number | null; onChoose: (value: number | null) => void;
}) {
  const readings = desk.work?.readings?.filter(r => r.tray === tray);
  if (!readings?.length) return null;
  return (
    <fieldset className="signed-readings folio-sheet">
      <legend>{{ A: "Signed exchange rates", B: "Signed sightings", C: "Signed arrival times" }[tray]}</legend>
      <Register size={1} label="signed reading" titles={readings.map(r => describe(tray, r.evidence) + " · " + r.by)}>
        {readings.map(({ evidence, by }) => (
          <button key={evidence} type="button" data-saved-reading={tray}
            data-use-hour={tray === "C" ? evidence : undefined} data-evidence={evidence}
            aria-pressed={choice === evidence} onClick={() => onChoose(choice === evidence ? null : evidence)}>
            <span>{describe(tray, evidence)}<bdi>{by}</bdi></span>
            <em>{choice === evidence ? "Using" : "Use"}</em>
          </button>
        ))}
      </Register>
    </fieldset>
  );
}
