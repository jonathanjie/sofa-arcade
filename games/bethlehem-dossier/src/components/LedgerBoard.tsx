import type { RoomState, TrayId } from "../../shared/types";
import { TABLE_ITEMS } from "../../shared/tableTypes";
import { guided } from "../../shared/guidance";
import { PAIRS, TOOL_ORDER, type TableWork, type Weighing } from "../../shared/tableWork";
import { porterFor } from "../lib/porters";
import { BrassAstrolabe, LedgerTool, RecordSeal } from "./art/LedgerTools";
import { holderName } from "./TableBoard";

const entries = {
  A: {
    title: "Census roll",
    cue: "Check the carpenter’s arrears on the abacus. Ask D for the tariff and C where late arrivals slept."
  },
  B: {
    title: "Star chart",
    cue: "Turn the Lion to the bearing on A’s survey. Read the Bull’s beacon. Flip the dial for C’s watch."
  },
  C: {
    title: "Gate watch",
    cue: "Mark the shepherds’ arrival using B’s watch. Light the lamp to find the rules for A and D."
  },
  D: {
    title: "Caravan manifest",
    cue: "Break the wax and weigh the chests. Ask C for the empty weights. Pass the tariff to A."
  }
};

type Props = { state: RoomState; justPinned?: TrayId; justCleared?: boolean };

const questions = {
  A: "Which household?",
  B: "Which beacon?",
  C: "Where did they sleep?",
  D: "Which chest?"
};

function LooseSlips({ state }: { state: RoomState }) {
  return (
    <section className="ledger-references" aria-label="Loose slips">
      {guided(state) && <h3>Loose slips</h3>}
      {(["survey", "tariff", "hours", "witness"] as const).map(id => {
        const holder = holderName(state, id);
        const shared = state.tableWork?.notes[id];
        return (
          <div key={id}>
            <strong>{TABLE_ITEMS[id].title}</strong>
            {shared && <span title={`Shared by ${shared.by}`}>✓<span className="sr-only"> Shared</span></span>}
            <bdi title={holder}>{holder ?? (guided(state) ? "Free" : "")}</bdi>
          </div>
        );
      })}
    </section>
  );
}

function TableLeaf({ state, justPinned, tools }: Props & { tools?: boolean }) {
  // Keep the same row order as the index on the phones.
  const rows: TrayId[] = tools && !guided(state) ? TOOL_ORDER : ["A", "B", "C", "D"];
  return (
    <section className={tools && !guided(state) ? "ledger-leaf ledger-instruments" : "ledger-leaf"} aria-label={tools ? "Tools" : "Clues"}>
      {rows.map(tray => {
        const id = PAIRS[tray][tools ? 1 : 0];
        const holder = holderName(state, id);
        const pin = !tools && state.pinnedFindings[tray];
        return (
          <article key={id} className="ledger-line">
            {tools ? <div className="ledger-figure"><LedgerTool tray={tray} /></div> : (
              <div className="ledger-initial">{pin ? <RecordSeal fresh={justPinned === tray} /> : tray}</div>
            )}
            <div className="min-w-0 flex-1">
              <h3>{TABLE_ITEMS[id].title}</h3>
              {!tools && (pin
                ? <p className="truncate" title={pin.label}><strong>{pin.code}</strong> · <bdi>{pin.pinnedBy}</bdi></p>
                : guided(state) && <p className="italic">{questions[tray]}</p>)}
            </div>
            <bdi className="ledger-holder" title={holder}>{holder ?? (guided(state) ? "Free" : "")}</bdi>
          </article>
        );
      })}
    </section>
  );
}

function Receipt({ slip }: { slip?: Weighing }) {
  if (!slip) return <p className="ledger-blank">Awaiting a weighing</p>;
  return (
    <article className="folio-sheet ledger-receipt" data-tv-weighing={slip.id}>
      <h4>{porterFor(slip.id)} · {slip.seal}</h4>
      <p>{slip.gross} gross · {slip.net} net</p>
      <div>{slip.category} · <bdi title={slip.by}>{slip.by}</bdi></div>
    </article>
  );
}

function AppealMargin({ work, justCleared, showLinks }: { work: TableWork; justCleared?: boolean; showLinks: boolean }) {
  const { notes, appeal, weighings = {} } = work;
  const rule = notes.customs;
  // Show the two most recent public slips in posting order, never a hint
  // about a matching pair. Freeze the evidence cited in the accepted appeal.
  if (!showLinks && !appeal && !rule && !Object.keys(weighings).length) return null;
  const pair = appeal ? [weighings[appeal.release], weighings[appeal.detain]]
    : Object.values(weighings).slice(-2);
  return (
    <section className="ledger-appeal" aria-label="The Porter’s Appeal" aria-live="polite">
      {appeal ? (
        <div className="ledger-verdict" data-appeal-verdict>
          <RecordSeal fresh={!!justCleared} />
          <div className="min-w-0">
            <h3>{porterFor(appeal.release)} walks free</h3>
            <p>Inspect {porterFor(appeal.detain)}’s chest</p>
            <bdi title={appeal.by}>Appeal by {appeal.by}</bdi>
          </div>
        </div>
      ) : (
        <div>
          <h3>The Porter’s Appeal {showLinks && <em>Optional</em>}</h3>
          <p>“Our empty chests balanced perfectly. Why am I the one in irons?”</p>
        </div>
      )}
      {rule ? (
        <div className="ledger-rule" data-tv-customs>
          <h4>Customs rule <bdi title={rule.by}>{rule.by}</bdi></h4>
          <p>{rule.text}</p>
        </div>
      ) : showLinks ? <p className="ledger-blank">Pin the customs passage from the gate log.</p> : <div />}
      {pair.length ? <>
        <Receipt slip={pair[0]} />
        {(showLinks || pair[1]) && <Receipt slip={pair[1]} />}
      </> : showLinks && <p className="ledger-blank ledger-await">Share two weighings from the manifest.<br />Anyone can make the case on a phone.</p>}
    </section>
  );
}

function Entry({ tray, state, justPinned }: Props & { tray: TrayId }) {
  const pin = state.pinnedFindings[tray];
  const owner = state.trayOwners[tray];
  const holder = owner && state.players[owner];
  const rightHand = tray === "B" || tray === "D";
  return (
    <article className={`ledger-entry${rightHand ? " ledger-right" : ""}`}>
      <div className="ledger-figure">
        <LedgerTool tray={tray} />
        {pin && <RecordSeal fresh={justPinned === tray} />}
      </div>
      <div className="ledger-copy">
        <h3><span>{tray}</span>{entries[tray].title}</h3>
        {pin ? (
          <>
            <p className="ledger-verified">{pin.code}</p>
            <p>{pin.label.replace(/^[^·]+ · /, "")}</p>
            <p className="ledger-hand">Entered by {pin.pinnedBy}</p>
          </>
        ) : (
          <>
            <p className="ledger-hand">{holder ? `With ${holder.name}` : "Open"}</p>
            {guided(state) && <p>{entries[tray].cue}</p>}
          </>
        )}
      </div>
    </article>
  );
}

export function LedgerBoard({ state, justPinned, justCleared }: Props) {
  const { shelter, cache } = state.archive ?? {};
  const records = [shelter && `Shelter by ${shelter}`, cache && `Cache by ${cache}`].filter(Boolean);
  const sealed = Object.keys(state.pinnedFindings).length;
  const sighting = state.projectedBearingDeg;
  return (
    <section className={state.table ? "chancery-ledger shared-ledger mx-auto w-full max-w-[170dvh]" : "chancery-ledger"}>
      <style>{styles}</style>
      <div className="ledger-heading">
        <div>
          <h2>The four ledgers</h2>
          {!guided(state) ? <p>“By dawn I want the name of the house that took them in.” — Herod</p> : <p>{state.table ? `${sealed} of 4 sealed. Share a reading or file it.` : sealed
            ? `${sealed} of 4 sealed. Read your clues aloud before you change desks.`
            : "Take a desk on your phone. Read your clues aloud."}</p>}
        </div>
        {(guided(state) || records.length > 0) && <div className="ledger-archive" aria-live="polite">
          <strong>Archive · {records.length}/2</strong>
          <p>{records.length ? records.join(" · ") : "Optional records on any phone"}</p>
        </div>}
      </div>
      {state.table && <LooseSlips state={state} />}
      <div className="ledger-binding">
        <div className="folio-sheet ledger-pages">
          {state.table ? <TableLeaf state={state} justPinned={justPinned} />
            : <Entry tray="A" state={state} justPinned={justPinned} />}
          <div className="ledger-hinge">
            {(guided(state) || state.astrolabeRotationDeg !== 0 || sighting !== null || state.table?.items.astrolabe.owner) && <>
            <BrassAstrolabe offset={state.astrolabeRotationDeg} sighting={sighting} />
            <div className="ledger-engraving">
              {guided(state) && <p>Astrolabe Offset</p>}
              <strong>{state.astrolabeRotationDeg}°</strong>
              {sighting !== null && <p className="ledger-sighting">Sighting: {sighting}°</p>}
            </div>
            </>}
          </div>
          {state.table ? <TableLeaf state={state} tools /> : <>
            <Entry tray="B" state={state} justPinned={justPinned} />
            <Entry tray="C" state={state} justPinned={justPinned} />
            <Entry tray="D" state={state} justPinned={justPinned} />
          </>}
        </div>
      </div>
      {state.table && state.tableWork && <AppealMargin work={state.tableWork} showLinks={guided(state)} justCleared={justCleared} />}
    </section>
  );
}

const styles = `
.chancery-ledger {
  container-type: inline-size;
  min-width: 0;
  font-family: var(--font-serif);
  --mahogany: #842b21;
  --gilt: #efc47a;
}
.ledger-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 2em;
  padding: 0 1.2cqw 1.5cqw;
  line-height: 1.2;
  text-shadow: 0 2px 5px #101b2b;
}
.ledger-heading h2 {
  font-size: clamp(32px, 3.25cqw, 48px);
  font-weight: 600;
  color: #ffefd2;
}
.ledger-heading p {
  font-size: clamp(17px, 1.75cqw, 25px);
  color: #ecd8b7;
  font-style: italic;
}
.ledger-archive { text-align: right; max-width: 43%; min-width: 0; }
.ledger-archive strong { color: var(--gilt); font-size: clamp(21px, 2cqw, 29px); }
.ledger-archive p { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ledger-references {
  display: grid;
  grid-template-columns: auto repeat(4, minmax(0, 1fr));
  align-items: baseline;
  margin: -.4cqw 1.2cqw 1.25cqw;
  padding-top: .8cqw;
  border-top: 1px solid #edc07959;
  font-size: clamp(16px, 1.55cqw, 23px);
  line-height: 1.15;
  text-shadow: 0 1px 4px #070e1a;
}
@container (min-width: 881px) { .ledger-references:not(:has(h3)) { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
.ledger-references h3 { margin-right: .9cqw; color: var(--gilt); font-style: italic; }
.ledger-references > div {
  display: flex;
  align-items: baseline;
  gap: .48cqw;
  border-left: 1px solid #edc07959;
  padding: 0 .95cqw;
}
.ledger-references strong { flex-shrink: 0; font-weight: 600; }
.ledger-references span { color: var(--gilt); }
.ledger-references bdi {
  font-style: italic;
  color: #f5d3a2;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.ledger-binding {
  margin: 0 0 12px;
  padding: .7cqw .9cqw 1.1cqw;
  border-radius: 10px;
  background: linear-gradient(to right, #704029, #392014 4%, #733d1d 42%, #201312 50%, #733d1d 58%, #48271a 94%, #703e24);
  box-shadow: inset 0 2px 2px #c78e55, inset 0 -4px 2px #3c201a, 0 3px #170e0c, 0 15px 20px #01071596;
}
.ledger-pages {
  isolation: isolate;
  position: relative;
  display: grid;
  grid-template-columns: minmax(0,1fr) 18% minmax(0,1fr);
  grid-template-rows: repeat(2, minmax(0,1fr));
  min-height: min(34cqw, 49vh);
  align-items: stretch;
  border-radius: 4% 4% 1% 1% / 7px 7px 2px 3px;
  box-shadow: 0 2px #9c7343, 0 4px #e4c98e, 0 5px #73512e, 0 7px #be8d53;
}
.ledger-pages::before {
  content: "";
  position: absolute;
  z-index: -1;
  inset: 0;
  background:
    linear-gradient(to right, #79492433, transparent 6%, transparent 38%, #7f4b2324 43%, #6641206e 49%, #57351f 50%, #eacf90 51%, transparent 63%, transparent 94%, #8753292e),
    linear-gradient(#ad792715, transparent 5%, transparent 85%, #b1762440);
}
.ledger-entry {
  margin: 0 1.3cqw;
  display: flex;
  align-items: center;
  gap: 1cqw;
  padding: 1.15cqw 0;
  position: relative;
}
.ledger-entry.ledger-right { flex-direction: row-reverse; }
.ledger-entry:nth-last-child(-n+2) { border-top: 1px solid #99633482; }
.ledger-figure { position: relative; flex: 0 0 28%; }
.ledger-figure > svg:first-child { width: 100%; overflow: visible; }
.ledger-copy { min-width: 0; flex: 1; }
.ledger-copy h3 {
  display: flex;
  align-items: baseline;
  gap: .7cqw;
  font-size: clamp(21px, 2.25cqw, 34px);
  line-height: 1.04;
  font-weight: 700;
  letter-spacing: -.02em;
  color: #162438;
}
.ledger-copy h3 span {
  font-family: var(--font-display);
  font-size: 1.24em;
  color: var(--mahogany);
}
.ledger-copy p {
  font-size: clamp(16px, 1.63cqw, 24px);
  line-height: 1.16;
  text-wrap: pretty;
}
.ledger-copy .ledger-hand {
  font-size: clamp(18px, 1.77cqw, 26px);
  font-weight: 600;
  font-style: italic;
  color: var(--mahogany);
  margin: .35cqw 0 .52cqw;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.ledger-copy .ledger-verified {
  color: var(--mahogany);
  font-size: clamp(23px, 2.2cqw, 32px);
  font-weight: 700;
  margin: .45cqw 0 .25cqw;
  letter-spacing: .035em;
}
.ledger-seal {
  position: absolute;
  width: 54%;
  bottom: -10%;
  right: -3%;
  filter: drop-shadow(1px 3px 1px #3c211684);
}
.ledger-hinge {
  grid-column: 2;
  grid-row: 1 / 3;
  display: flex;
  position: relative;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  z-index: 1;
}
.ledger-hinge::before {
  content: "";
  position: absolute;
  z-index: -1;
  top: -1.1cqw;
  bottom: -2.2cqw;
  width: 26%;
  background: linear-gradient(to right, #531e1a, #8b2820 6%, #d28545 8%, #923326 10%, #601d1c 52%, #782620 89%, #d28545 90%, #8b2820 92%, #421416);
  clip-path: polygon(0 0, 100% 0,100% 100%,50% 96%,0 100%);
}
.ledger-dial {
  width: 114%;
  max-width: none;
  filter: drop-shadow(0 .36cqw .28cqw #3b1c15a3);
}
.ledger-engraving {
  margin-top: .5cqw;
  background: linear-gradient(155deg, #294057, #0d1e2d 75%);
  color: var(--gilt);
  padding: .5cqw .3cqw;
  text-align: center;
  width: 93%;
  border: 2px solid #c38f47;
  box-shadow: 0 3px 0 #754823, 0 5px 6px #33180660;
  font-size: clamp(16px, 1.6cqw, 24px);
  font-weight: 600;
  line-height: 1.1;
  border-radius: 4px;
}
.ledger-engraving strong { font-size: 1.55em; color: #ffedce; font-variant-numeric: tabular-nums; }
.ledger-sighting { color: #ffdc8b; font-style: italic; }
.ledger-leaf {
  grid-row: 1 / 3;
  min-width: 0;
  margin: .6cqw 1.8cqw;
  display: grid;
  grid-template-rows: repeat(4, 1fr);
}
.ledger-line {
  display: flex;
  align-items: center;
  gap: 1cqw;
  padding: .35cqw 0;
  font-size: clamp(16px, 1.55cqw, 24px);
  line-height: 1.12;
}
.ledger-line + .ledger-line { border-top: 1px solid #99633482; }
.ledger-initial {
  position: relative;
  flex: 0 0 10%;
  text-align: center;
  font: 700 1.5em var(--font-display);
  color: var(--mahogany);
}
.ledger-initial .ledger-seal { position: static; width: 100%; }
.ledger-line h3 { font-size: 1.25em; font-weight: 700; }
.ledger-line .ledger-figure { flex-basis: 17%; }
.ledger-holder {
  max-width: 33%;
  white-space: nowrap;
  text-overflow: ellipsis;
  overflow: hidden;
  font-size: 1.15em;
  font-style: italic;
  font-weight: 600;
  color: var(--mahogany);
}
.ledger-appeal {
  display: grid;
  grid-template-columns: 28fr 36fr 17fr 17fr;
  align-items: center;
  gap: 1.4cqw;
  margin: 0 1.2cqw;
  font-size: clamp(16px, 1.52cqw, 22px);
  line-height: 1.13;
  color: #ffefd2;
}
.ledger-appeal > * { min-width: 0; }
.ledger-appeal h3 {
  font-weight: 700;
  font-size: 1.26em;
  color: var(--gilt);
  margin-bottom: .15em;
}
.ledger-appeal em { font-size: .74em; font-weight: 400; margin-left: .25em; }
.ledger-appeal bdi {
  display: block;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-style: italic;
  font-weight: 400;
}
.ledger-blank, .ledger-rule {
  border-left: 1px solid #edc07966;
  padding-left: 1.5cqw;
}
.ledger-blank { font-style: italic; color: #ebd6b2; }
.ledger-await { grid-column: span 2; }
.ledger-rule h4 { display: flex; gap: .65em; white-space: nowrap; font-weight: 700; color: var(--gilt); }
.ledger-rule bdi { color: #ebd6b2; }
.ledger-receipt {
  padding: .35em .8em .2em;
  text-align: center;
  font-variant-numeric: tabular-nums;
  transform: rotate(-1deg);
  box-shadow: 0 2px #af8855, 0 4px 8px #01071585;
}
.ledger-receipt + .ledger-receipt { transform: rotate(1deg); }
.ledger-receipt h4 { font-size: 1.08em; font-weight: 700; color: var(--mahogany); }
.ledger-receipt div {
  display: flex;
  justify-content: center;
  gap: .25em;
  white-space: nowrap;
  border-top: 1px dotted #925f33;
  color: #653c25;
}
.ledger-verdict { display: flex; align-items: center; gap: 1cqw; }
.ledger-verdict .ledger-seal { position: static; flex: none; width: 5cqw; }
.ledger-verdict bdi { color: #ebd6b2; }
@container (min-width: 820px) {
  .shared-ledger .ledger-heading { padding-bottom: .9cqw; }
  .shared-ledger .ledger-heading > div:first-child { display: flex; align-items: baseline; gap: 1.3cqw; }
  .shared-ledger .ledger-heading h2 { font-size: max(24px, 2.96cqw); }
  .shared-ledger .ledger-heading p { font-size: max(16px, 1.63cqw); }
  .shared-ledger .ledger-references { margin-bottom: .75cqw; }
  .shared-ledger .ledger-pages { min-height: min(31cqw, 43vh); }
  .shared-ledger .ledger-line .ledger-figure { flex-basis: 15%; }
  .shared-ledger .ledger-dial { width: 98%; }
}
@container (min-width: 881px) {
  .ledger-instruments {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-template-rows: repeat(2, 1fr);
  }
  .ledger-instruments .ledger-line {
    flex-direction: column;
    justify-content: center;
    border: 0;
    gap: .25cqw;
    text-align: center;
  }
  .ledger-instruments .ledger-line .ledger-figure { width: 5cqw; flex: none; }
  .ledger-instruments .ledger-line .flex-1 { flex: none; }
  .ledger-instruments .ledger-holder { max-width: 95%; font-size: .9em; }
  .ledger-instruments .ledger-holder:empty { display: none; }
}
@media (prefers-reduced-motion: no-preference) {
  .ledger-seal.fresh { animation: ledger-press .45s cubic-bezier(.28,.85,.24,1.19) both; }
  .ledger-rete { transition: transform .28s ease-out; transform-origin: 0 0; }
  .ledger-flame { animation: ledger-flicker 2.6s ease-in-out infinite alternate; transform-origin: 0 0; }
  .ledger-flash { animation: ledger-pulse 1.4s ease-in-out infinite alternate; }
}
@keyframes ledger-press {
  from { transform: scale(1.75) rotate(-14deg); opacity: 0 }
  68% { transform: scale(.9) rotate(5deg); opacity: 1 }
  to { transform: scale(1); opacity: 1 }
}
@keyframes ledger-flicker {
  0%, 55% { transform: rotate(5deg) scaleY(.93) }
  40%, 100% { transform: rotate(-7deg) scaleY(1.06) }
}
@keyframes ledger-pulse { to { opacity: .3; } }
@container (max-width: 819px) {
  .ledger-appeal { grid-template-columns: repeat(2, minmax(0,1fr)); row-gap: 1em; }
}
@container (max-width: 880px) {
  .ledger-references { grid-template-columns: repeat(2, minmax(0, 1fr)); row-gap: .6em; }
  .ledger-references h3 { grid-column: 1 / -1; }
  .ledger-line { padding: .6em 0; }
  .ledger-line .ledger-figure { margin: 0; }
  .ledger-line h3 { font-size: 1.1em; }
  .ledger-pages { grid-template-columns: minmax(0,1fr) 20% minmax(0,1fr); }
  .ledger-entry { display: block; padding: 1em .4em; }
  .ledger-figure { width: 22%; float: right; margin: 0 0 6px 5px; }
  .ledger-copy h3 { font-size: 21px; }
  .ledger-heading { gap: 1em; padding: 0 0 1em; }
  .ledger-engraving { width: 100%; }
}
@container (max-width: 640px) {
  .ledger-appeal { grid-template-columns: minmax(0,1fr); }
  .ledger-await { grid-column: auto; }
  .ledger-verdict .ledger-seal { width: 15cqw; }
  .ledger-references { grid-template-columns: minmax(0, 1fr); padding: 1em 0; }
  .ledger-leaf { margin-inline: 1em; }
  .ledger-heading { display: block; }
  .ledger-archive { text-align: left; margin-top: .6em; max-width: none; }
  .ledger-pages { display: flex; flex-direction: column; background-color: #f4e6c9; }
  .ledger-pages::before { background: none; }
  .ledger-hinge { order: -1; flex-direction: row; justify-content: center; gap: 12px; padding: 10px; }
  .ledger-hinge::before { display: none; }
  .ledger-dial { width: 33%; max-width: 155px; }
  .ledger-engraving { max-width: 170px; padding: 8px; }
  .ledger-entry { margin: 0 8px; border-top: 1px solid #99633482; }
}
`;
