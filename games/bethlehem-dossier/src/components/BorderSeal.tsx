import { useState } from "react";
import type { Casebook } from "../../shared/casebook";
import { sfx } from "../lib/sfx";
import { DeskDialog } from "./DeskDialog";
import { GiftChestIcon } from "./art/PhoneAssets";

type Road = Casebook["roads"][number];

function RoadMark({ road }: { road: Road }) {
  const clear = road.status === "Clear";
  return (
    <>
      <span className="road-bearing">
        <b>{road.beacon}</b> {road.bearing}
      </span>
      <span>
        <strong>{road.name}</strong>
        <span>{road.code} · <em data-clear={clear}>{road.status}</em></span>
      </span>
    </>
  );
}

export function ReturnRoad({ roads, code, choose }: {
  roads: Road[]; code: string; choose: (road: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const selected = roads.find(r => r.code === code);
  return (
    <>
      <button type="button" aria-haspopup="dialog" data-choose-road className="folio-sheet return-road"
        onClick={() => setOpen(true)}>
        {selected
          ? <><span className="sr-only">Return road</span><RoadMark road={selected} /></>
          : <strong>Choose the return road</strong>}
        <span aria-hidden="true">→</span>
      </button>
      {open && (
        <DeskDialog label="Return roads" className="folio-sheet road-register" onClose={() => setOpen(false)}>
          <header><h2>Return roads</h2><button type="button" onClick={() => setOpen(false)}>Close</button></header>
          {roads.map(r => (
            <button key={r.code} type="button" className="return-road" data-return-road={r.code}
              aria-pressed={code === r.code} onClick={() => {
                sfx.play("slide");
                choose(r.code);
                setOpen(false);
              }}>
              <RoadMark road={r} />
            </button>
          ))}
        </DeskDialog>
      )}
    </>
  );
}

type TallyProps = {
  guided: boolean;
  name: string;
  gift?: string;
  value: string;
  onMark: (value: string) => void;
};

// The seal always has two places, including a possible leading zero.
// Net weights use the same four-digit range as the room service.
function Imprint({ value }: { value: string }) {
  return (
    <span className="stamp-digits" aria-hidden="true">
      {[...value.padEnd(2, "·")].map((digit, i) => <b key={i}>{digit}</b>)}
    </span>
  );
}

function StampDesk({ guided, name, gift, value, onMark, close }: TallyProps & { close: () => void }) {
  const seal = !gift || name === "Seal digits";
  const limit = seal ? 2 : 4;
  const [draft, setDraft] = useState(value);
  const [replace, setReplace] = useState(!!value);
  const ready = seal ? draft.length === 2 : draft.length > 0;
  const title = gift ? gift + " · " + name : name;
  function enterDigit(digit: string) {
    if (!replace && draft.length === limit) return;
    setDraft(old => (replace ? "" : old) + digit);
    setReplace(false);
    sfx.play("detent");
  }
  function erase() {
    setReplace(false);
    setDraft(old => old.slice(0, -1));
    sfx.play("click");
  }
  function save() {
    if (!ready) return;
    onMark(draft);
    sfx.play("wax");
    close();
  }
  return (
    <DeskDialog label={title} className="folio-sheet stamp-desk" onClose={close}>
      <div tabIndex={-1} onKeyDown={event => {
        if (event.metaKey || event.ctrlKey || event.altKey) return;
        if (/^[0-9]$/.test(event.key)) enterDigit(event.key);
        else if (event.key === "Backspace") erase();
        else if (event.key === "Delete") { setDraft(""); setReplace(false); }
        else if (event.key === "Enter" && event.target === event.currentTarget) save();
        else return;
        // After a typed digit, Enter should set the value. Tab still
        // reaches Cancel and each key without an input or soft keyboard.
        event.preventDefault();
        event.currentTarget.focus({ preventScroll: true });
      }}>
        <header><h2>{gift || name}</h2><button type="button" onClick={close}>Cancel</button></header>
        <div className="stamp-impression">
          <span>{gift ? name : "Lamp signal"}</span>
          <output aria-label={title}>
            <span className="sr-only">{draft || "Blank"}</span><Imprint value={draft} />
          </output>
        </div>
        <p>{replace ? "Tap a digit to start again." : !guided ? (gift ? "Enter the declared amount." : "Set a two-digit pulse.") : seal ? "Copy both digits from the seal." : "Add the net weights in the File."}</p>
        <div className="stamp-block">
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map(digit => (
            <button type="button" key={digit} disabled={!replace && draft.length >= limit} onClick={() => enterDigit(digit)}>{digit}</button>
          ))}
          <button type="button" aria-label="Erase last digit" disabled={!draft} onClick={erase}>⌫</button>
          <button type="button" disabled={!replace && draft.length >= limit} onClick={() => enterDigit("0")}>0</button>
          <button type="button" className="stamp-commit" disabled={!ready} onClick={save}>Set</button>
        </div>
      </div>
    </DeskDialog>
  );
}

export function BorderSeal(props: TallyProps) {
  const { gift, name, value } = props;
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="mark-amount" data-stamp={gift || "signal"}
        aria-haspopup="dialog" onClick={() => setOpen(true)}>
        {gift && <GiftChestIcon category={gift} className="cargo-emblem" />}
        <span className="amount-name">{gift && <strong>{gift}</strong>}<span>{name}</span></span>
        <span className="sr-only">{value || "Unset"}</span>
        <Imprint value={value} />
        <span className="stamp-arrow" aria-hidden="true">→</span>
      </button>
      {open && <StampDesk {...props} close={() => setOpen(false)} />}
    </>
  );
}
