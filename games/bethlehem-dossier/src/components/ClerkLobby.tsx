import { LEVELS, guidance, guided } from "../../shared/guidance";
import { useState } from "react";
import type { RoomState } from "../../shared/types";
import { assignedSlip } from "../../shared/puzzleData";
import { evidenceFor } from "../lib/evidence";
import { sfx } from "../lib/sfx";
import { DeskStandbySvg } from "./art/PhoneAssets";
import { WatchMark } from "./art/WatchMark";
import { WaxSeal } from "./art/Packet";
import { Folio, Leaf } from "./Folio";

// This scrap stays on the phone. Its colours and dies are distinct from
// the five real dispatches, so a practice choice can't spoil a watch.
const samples = [
  { wax: "Forest", glyph: "Gate", label: "Green gate", note: "Right wax. That stamp shows a gate." },
  { wax: "Ochre", glyph: "Quill", label: "Gold quill", note: "Right stamp. Check the wax colour." },
  { wax: "Forest", glyph: "Quill", label: "Green quill", note: "Sealed. Both the colour and stamp match." },
];

function Practice() {
  const [pick, setPick] = useState<number | null>(null);
  return (
    <article className="folio-sheet seal-practice">
      <h2>Try the scribe’s seal</h2>
      <p>Find a quill pressed into green wax.</p>
      <div role="group" aria-label="Practice seals">
        {samples.map(({ label, glyph, wax }, i) => (
          <button type="button" key={label} aria-label={label} aria-pressed={pick === i}
            onClick={() => { setPick(i); sfx.play("wax"); }}>
            <WaxSeal glyph={glyph} wax={wax} className="w-full" />
          </button>
        ))}
      </div>
      <p role="status">{pick === null ? "Tap a seal to try it." : samples[pick].note}</p>
    </article>
  );
}

export function ClerkLobby({ state, playerId }: { state: RoomState; playerId: string }) {
  const book = evidenceFor(state);
  const players = Object.values(state.players);
  const slip = !state.table && assignedSlip(state, state.players[playerId]);
  return (
    <section className="clerk-lobby" aria-label="Waiting for the host">
      <header>
        <DeskStandbySvg className="lobby-sketch" />
        <h1>Seated at the Desk</h1>
        <p role="status">
          <WatchMark edition={book.edition} className="size-8 shrink-0" />
          Watch {book.numeral} · {book.title}
        </p>
      </header>
      <Folio name="Before the case">
        <Leaf id="brief" title="First task">
          {state.table ? (
            <article className="folio-sheet">
              <h2>Two slips, one dispatch</h2>
              <p>{guided(state) ? "Take the gate watch or the wax standard. Find the two packets that fit your slip." : "Five packets arrived after dark. Only one came from the envoys."}</p>
              <p>{players.length === 1
                ? "Take either slip, file its report, then pick up the other slip."
                : players.length === 2
                  ? "Take one slip each. Compare your reports aloud."
                  : "While two clerks compare slips, the rest can repair packets or investigate a copied seal."}</p>
            </article>
          ) : (
            <article className="folio-sheet">
              <h2>{slip === "gate" ? "The Gate clerks" : "The Wax clerks"}</h2>
              <p>{!guided(state) ? "Five packets arrived after dark. Only one came from the envoys. Compare your report with the other clerks’." : slip === "gate"
                ? "Read out the gate, hour and weight on your slip. Ask the Wax clerks what was pressed into the seal."
                : "Look at the impression in the wax. The Gate clerks can tell you where and when the packet arrived."}</p>
              <p aria-live="polite" className="italic">{players.filter(p => assignedSlip(state, p) === slip).map(p => p.name).join(" · ")}</p>
            </article>
          )}
        </Leaf>
        <Leaf id="practice" title="Practice">
          <Practice />
        </Leaf>
      </Folio>
      <footer><strong>{LEVELS[guidance(state)].title}</strong> · Hints stay on your phone.</footer>
    </section>
  );
}
