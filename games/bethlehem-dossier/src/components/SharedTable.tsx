import { useEffect, useState, type ReactNode } from "react";
import { evidenceFor } from "../lib/evidence";
import {
  TABLE_ITEMS, activeItems, askItem, heldItem, offerItem, returnItem, takeItem,
  type ItemId, type TableState, type Transfer
} from "../../shared/tableTypes";
import { appealAvailable, PAIRS as pairs, TOOL_ORDER } from "../../shared/tableWork";
import type { RoomState, TrayId } from "../../shared/types";
import { NextLead } from "./NextLead";
import type { Send } from "../lib/roomClient";
import { DeskDialog } from "./DeskDialog";
import { Register } from "./Folio";
import { StarDesk } from "./StarDesk";
import { WitnessDesk } from "./WitnessDesk";
import { DispatchDesk } from "./DispatchDesk";
import { RoadDesk, dispatches } from "./RoadDesk";
import { PortersAppeal } from "./PortersAppeal";
import { Inquiries } from "./Inquiries";
import { DeskMark, DispatchFold, ItemArt, type Mark } from "./art/DeskMarks";
import { RecordSeal } from "./art/LedgerTools";
import { type Screen, type TableView } from "./useTableView";
import type { Feedback } from "../lib/roomClient";
import { SharedNotes, noteCount } from "./SharedTableNotes";
import { RidgeSurvey, TrayA } from "./trays/TrayA";
import { NightWatches, TrayB } from "./trays/TrayB";
import { TrayC, WitnessAccount } from "./trays/TrayC";
import { SilverTariff, TrayD } from "./trays/TrayD";

type Props = { state: RoomState; playerId: string; send: Send; guidedMode?: boolean };
type Hands = Props & { table: TableState };
const trays = Object.keys(pairs) as TrayId[];
const slips = ["survey", "tariff", "hours", "witness"] as const;


// Two clerks can pick the same name. Keep offers and consent unambiguous.
function clerk(state: RoomState, id: string) {
  const person = state.players[id];
  if (!person) return "another clerk";
  const duplicate = Object.values(state.players).some(p => p.id !== id && p.name === person.name);
  return duplicate ? `${person.name} · seat ${person.seatIndex + 1}` : person.name;
}

// A short name keeps the shelves legible. Use a seat number if two
// names could look alike. Consent and accessible labels use the full name.
function shelfName(state: RoomState, id: string) {
  const person = state.players[id];
  if (!person) return "clerk";
  const first = person.name.split(/\s+/)[0];
  const unique = !Object.values(state.players).some(other =>
    other.id !== id && other.name.split(/\s+/)[0] === first);
  return unique && Array.from(first).length <= 7 ? first : `Seat ${person.seatIndex + 1}`;
}

export function trayFor(id?: ItemId) {
  return id && trays.find(tray => pairs[tray].includes(id));
}

function RecipientList({ state, table, playerId, send, item, close }: Hands & { item: ItemId; close: () => void }) {
  const { title, slot } = TABLE_ITEMS[item];
  return (
    <DeskDialog label={`Offer ${title}`} onClose={close}
      className="folio-sheet offer-list mx-auto my-auto max-h-[92dvh] w-[min(22rem,92vw)] px-4 py-3 backdrop:bg-[#030915]/75">
      <header className="flex items-center justify-between gap-4 border-b-2 border-current">
        <h2 className="text-2xl font-semibold leading-tight text-[#8a3224]">Offer {title}</h2>
        <button type="button" onClick={close} className="min-h-11 text-lg italic">Close</button>
      </header>
      <p className="my-3 text-base leading-snug">Choose someone without a {slot}. You keep the {title.toLowerCase()} until they accept.</p>
      <Register label="clerks" size={4}>
        {Object.values(state.players).filter(p => p.id !== playerId).map(person => {
          const busy = heldItem(table, person.id, slot);
          const name = clerk(state, person.id);
          return (
            <button key={person.id} type="button" disabled={!!busy || !person.connected}
              className="flex min-h-12 w-full items-center justify-between gap-2 border-t border-[#61492e]/30 text-left text-lg disabled:text-[#625443]"
              aria-label={`Offer to ${name}`}
              onClick={() => { send(offerItem(table, person.id, item)); close(); }}>
              <bdi className="min-w-0 [overflow-wrap:anywhere]">{name}</bdi>
              <em className="shrink-0 text-right text-base">{!person.connected ? "Away" : busy ? TABLE_ITEMS[busy].title : "Offer →"}</em>
            </button>
          );
        })}
      </Register>
    </DeskDialog>
  );
}

function TransferSlip({ state, playerId, send, transfer }: Props & { transfer: Transfer }) {
  const { id, item, proposer, from, to } = transfer;
  const outgoing = playerId === proposer;
  const title = TABLE_ITEMS[item.id].title;
  const other = clerk(state, playerId === from ? to : from);
  const handoff = `${title} ${from === playerId ? "to" : "from"} ${other}`;
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-2 border-l-4 border-[#a33420] bg-[#f4e4be] px-3 py-1 text-[#1a2636]">
      <p className="min-w-32 flex-1 py-1 text-lg leading-tight [overflow-wrap:anywhere]">
        {outgoing ? <>{from === playerId ? "Offered" : "Requested"} <strong>{title}</strong> {from === playerId ? "to" : "from"} <bdi>{other}</bdi></>
          : <><bdi>{other}</bdi> {from === playerId ? "asks for" : "offers you"} <strong>{title}</strong></>}
      </p>
      <div className="flex items-center gap-3">
        <button type="button" className="min-h-11 italic" data-action={outgoing ? "cancel" : "decline"} data-item={item.id}
          aria-label={`${outgoing ? "Cancel" : "Decline"} ${handoff}`}
          onClick={() => send({ type: "TABLE_DECLINE", transferId: id })}>{outgoing ? "Cancel" : "Decline"}</button>
        {!outgoing && (
          <button type="button" className="min-h-11 font-bold text-[#85271b]" aria-label={`Accept ${handoff}`}
            data-action="accept" data-item={item.id} onClick={() => send({ type: "TABLE_ACCEPT", transferId: id })}>Accept</button>
        )}
      </div>
    </li>
  );
}

type ConsoleProps = Props & {
  view: TableView;
  failure?: Feedback;
  openArchive: (cache: boolean) => void;
  children: ReactNode;
};

function OfficeNav({ view, state }: Pick<ConsoleProps, "view" | "state">) {
  const opening = state.phase === "ACT_1_ONBOARDING";
  const cipher = state.phase === "TWIST_CIPHER";
  const escape = state.phase === "ACT_3_ESCAPE_MAP";
  const deskName = cipher ? "Cipher" : escape && !view.active ? "Route" : "My desk";
  const count = noteCount(state);
  function tab(id: Screen, label: string, icon: Mark, badge?: number, disabled = false) {
    return (
      <button type="button" data-screen={id} disabled={disabled} aria-label={label}
        aria-pressed={view.screen === id} onClick={() => view.open(id)}>
        <DeskMark name={icon} />
        <span>{label}</span>
        {!!badge && <small>{badge}</small>}
      </button>
    );
  }
  return (
    <nav className="desk-rail" aria-label="Clerk's desk">
      {tab("table", "Table", "table")}
      {tab("desk", deskName, cipher ? "press" : "desk", view.held.length, !view.active && !cipher && !escape)}
      {opening ? tab("packets", "Packets", "packets") : (
        (cipher || escape) && !state.escapeState.pathLocked ? tab("leads", "Roads", "road")
        : !escape && tab("leads", "Leads", "leads")
      )}
      {!opening && tab("notes", "Notes", "notes", count)}
    </nav>
  );
}

function TablePlay({ state, table, playerId, send, guidedMode = true, view, openArchive, failure, children }: ConsoleProps & Hands) {
  const { held, screen, active, open } = view;
  const opening = state.phase === "ACT_1_ONBOARDING";
  const comparing = opening && screen === "packets";
  const ledgers = state.phase === "ACT_2_DOSSIER";
  const cipher = state.phase === "TWIST_CIPHER";
  const escape = state.phase === "ACT_3_ESCAPE_MAP";
  const [offer, setOffer] = useState<ItemId | null>(null);
  const [references, setReferences] = useState(false);
  const [expiredThrough, setExpiredThrough] = useState(0);
  // Use two host timestamps so a phone with a fast clock can still receive offers.
  const now = Math.max(expiredThrough, table.projectedAtMs ?? 0);
  const pending = table.transfers.filter(t => (t.from === playerId || t.to === playerId) && t.expiresAtMs > now);
  const deadline = Math.min(...pending.map(t => t.expiresAtMs));
  useEffect(() => {
    if (!Number.isFinite(deadline)) return;
    const timer = window.setTimeout(() => setExpiredThrough(deadline), deadline - now);
    return () => clearTimeout(timer);
  }, [deadline, now]);
  const waiting = pending.some(t => t.proposer === playerId);
  const tray = trayFor(active);
  const paired = !!tray && pairs[tray].every(id => table.items[id].owner === playerId);
  const other = held.find(g => g.id !== active)?.id;
  const partner = guidedMode && tray && !paired && !other ? pairs[tray].find(id => id !== active) : null;
  const multiple = Object.keys(state.players).length > 1;
  const suggest = state.guidance !== "MASTER_DETECTIVE" && !pending.length && !held.length && Object.keys(state.players).length >= 3;
  const filed = Object.keys(state.pinnedFindings).length;
  const pinned = slips.filter(id => state.tableWork?.notes[id]);
  const ids = activeItems(state);
  const desk = { state, playerId, send };
  const goal = opening ? "The intercepted dispatch" : ledgers ? "The four ledgers" : cipher ? "The cipher press" : "The crossing";
  const appeal = appealAvailable(state);
  const showRoads = (escape || cipher) && !state.escapeState.pathLocked;
  const showLeads = ledgers || showRoads;
  const carried = state.roadWork?.letter;
  const slipTasks = { survey: "Which landmark?", tariff: "How much silver?", hours: "When is the watch?", witness: "What did Amos see?" };

  function entry(id: ItemId, quick = false) {
    const { title, slot } = TABLE_ITEMS[id];
    const owner = table.items[id].owner;
    const mine = owner === playerId;
    const saved = pinned.some(note => note === id);
    const swap = held.find(ref => TABLE_ITEMS[ref.id].slot === slot);
    const taken = owner && clerk(state, owner);
    const by = owner && <bdi title={taken ?? undefined}>{shelfName(state, owner)}</bdi>;
    const asked = pending.some(t => t.item.id === id);
    const unavailable = !!owner && !mine && (!!swap || waiting || asked);
    const label = mine ? `View ${title}` : owner ? unavailable ? `${title} with ${taken}` : `Ask ${taken} for ${title}`
      : swap ? `Swap ${TABLE_ITEMS[swap.id].title} for ${title}` : `Take ${title}`;
    const letter = trayFor(id);
    const ring = id.startsWith("ring");
    const action = mine ? "view" : owner ? "ask" : swap ? "swap" : "take";
    const verb = mine ? "In hand" : asked ? "Requested" : owner ? (unavailable ? "With" : "Ask") : swap ? "Swap" : "Take";
    return (
      <button key={id} type="button" className={quick ? "desk-match" : "pick-object"}
        {...(quick ? { "data-quick": id } : { "data-item": id, "data-action": action })} data-slot={slot}
        disabled={unavailable} aria-label={saved ? label + ", pinned to shared notes" : label}
        onClick={() => mine ? open("desk", id) : send(owner ? askItem(table, playerId, id) : takeItem(table, playerId, id, swap))}>
        {quick ? <>{verb} {title}{owner && <> · {by}</>} →</> : (
          <>
            {opening && <DispatchFold />}
            {letter && slot === "clue" ? <span className="folio-letter" aria-hidden="true">
              {state.pinnedFindings[letter] ? <RecordSeal fresh={false} /> : letter}
            </span> : ring ? <b className="ring-digit" aria-hidden="true">{state.cipherDials?.[Number(id.slice(-1))] ?? 0}</b>
              : <span className="object-art"><ItemArt id={id} /></span>}
            <span className="object-name">
              <strong>{title}</strong>
              {opening && guidedMode && <span>{id === "gate" ? "Gate, hour & weight" : "Colour & impression"}</span>}
              {guidedMode && references && ledgers && slips.some(note => note === id) &&
                <span>{slipTasks[id as keyof typeof slipTasks]}</span>}
              <em>{verb}{!mine && owner && !asked && <> {by}</>}{saved && " · Pinned"}{!owner && " →"}</em>
            </span>
          </>
        )}
      </button>
    );
  }
  const heldBar = held.length > 0 && (
    <div className="in-hand" aria-label="In hand">
      {held.map(({ id }) => (
        <div key={id}>
          <button type="button" onClick={() => open("desk", id)} aria-label={"Use " + TABLE_ITEMS[id].title}>
            <DeskMark name="desk" /> {TABLE_ITEMS[id].title}
          </button>
          {multiple && (
            <button type="button" data-item={id} data-action="offer" aria-label={"Offer " + TABLE_ITEMS[id].title}
              disabled={waiting} onClick={() => setOffer(id)}>Offer</button>
          )}
          <button type="button" data-item={id} data-action="return" aria-label={"Return " + TABLE_ITEMS[id].title}
            onClick={() => send(returnItem(table, id))}>Return</button>
        </div>
      ))}
    </div>
  );

  return (
    <div className="shared-table phone-console" data-act={state.phase}>
      {pending.length > 0 && (
        <ul aria-label="Handovers" aria-live="polite" className="table-passes">
          {pending.map(t => <TransferSlip key={t.id} {...desk} transfer={t} />)}
        </ul>
      )}
      <section className="tray-screen pick-screen" hidden={screen !== "table"} aria-label="Shared table">
        {heldBar || <h2 className="desk-heading">
          {goal}
          {ledgers && <small>{filed} / 4 filed</small>}
        </h2>}
        {ledgers ? (
          <>
            {suggest && <NextLead {...desk} openArchive={openArchive} />}
            <nav className="book-index" aria-label="On the table">
              <button type="button" aria-pressed={!references} data-shelf="main" onClick={() => setReferences(false)}>Ledgers & tools</button>
              <button type="button" aria-pressed={references} data-shelf="slips" onClick={() => setReferences(true)}>
                Loose slips <small>{pinned.length}/4</small>
              </button>
            </nav>
            {references ? (
              <div className="pick-stack slip-stack">
                {slips.map(id => <div key={id} className="folio-sheet">{entry(id)}</div>)}
              </div>
            ) : !guidedMode ? (
              <div className="object-shelves ledger-stack">
                <section className="folio-sheet" aria-label="Ledgers">
                  <h3>Ledgers</h3>
                  {trays.map(letter => entry(pairs[letter][0]))}
                </section>
                <section className="tool-shelf" aria-label="Tools">
                  <h3>Tools</h3>
                  {TOOL_ORDER.map(letter => entry(pairs[letter][1]))}
                </section>
              </div>
            ) : (
              <div className="pick-stack ledger-stack">
                {trays.map(letter => (
                  <div className="pick-pair folio-sheet" key={letter}>
                    {entry(pairs[letter][0])}
                    {entry(pairs[letter][1])}
                  </div>
                ))}
              </div>
            )}
            {guidedMode && !suggest && !pending.length && <p className="table-guide">{held.length
              ? "Swap returns the item in that hand."
              : multiple ? "Take a ledger to file a finding, a tool to share a reading, or both."
              : "Take a ledger, then its tool. Open Loose slips for clues."}</p>}
          </>
        ) : (
          <>
            {guidedMode ? (
              <p className="table-guide">{opening ? "Take a slip. Find the two packets that match it on the TV or in Packets."
                : cipher ? "Take a ring to turn it. Check the roads while others work the press."
                : "Choose a job. Check the case file for evidence."}</p>
            ) : state.guidance === "ESCAPE_ROOM" && (
              <p className="table-guide italic">{opening ? "The riders swear they sent just one packet."
                : cipher ? "Ink from the ledgers still clings to the brass."
                : "At sunrise, Malchus marches on Bethlehem."}</p>
            )}
            <div className={cipher ? "pick-rings" : "pick-stack mission-stack"}>
              {ids.map(id => <div key={id} className="folio-sheet">{entry(id)}</div>)}
            </div>
            {opening && <DispatchDesk {...desk} feedback={failure?.source?.startsWith("DISPATCH_") ? failure.message : undefined} />}
            {opening && (state.reports?.gate || state.reports?.wax) &&
              <p className="report-done" role="status">{state.reports.gate ? "Gate" : "Wax"} report filed.{guidedMode && " Check the other slip."}</p>}
            {showRoads && <button type="button" className="desk-door" onClick={() => open("leads")}>
              <DeskMark name="road" />{cipher ? "The night post" : "The Last Dispatches"} <span>Explore →</span>
            </button>}
            {escape && <div className="mission-results" role="status">
              {state.escapeState.magiRerouted && <p>Beacon lit · {state.escapeState.magiCode}</p>}
              {state.escapeState.pathLocked && <p>Route locked · {state.escapeState.pathNodes?.join(" → ")}</p>}
              {carried && <p data-carried-letter={carried}>Letter sealed · {dispatches[carried].title}</p>}
              {state.escapeState.giftSealLocked && <p>Provisions cleared · {state.escapeState.giftSealCode}</p>}
            </div>}
          </>
        )}
      </section>
      <section className={comparing ? "tray-screen packet-screen" : "tray-screen work-screen"}
        aria-label={comparing ? "Packets" : "Work in hand"} hidden={screen !== "desk" && !comparing}>
        {active && !comparing && (
          <div className="work-title">
            <button type="button" className="hand-link" onClick={() => open("table")}>
              <DeskMark name="table" />
              <span>{paired ? "Ledger " + tray : TABLE_ITEMS[active].title}</span>
              <em>{multiple ? "Pass / return" : "Swap / return"}</em>
            </button>
            {partner && entry(partner, true)}
            {other && !paired && <button type="button" className="desk-match" data-switch={other}
              onClick={() => open("desk", other)}>Use {TABLE_ITEMS[other].title} ⇄</button>}
          </div>
        )}
        {ledgers && <LedgerWork {...desk} active={active} guidedMode={guidedMode} />}
        {children}
        {comparing && !active && (
          <button type="button" className="desk-door" onClick={() => open("table")}>
            <DeskMark name="table" />{guidedMode && " Take a slip to seal packets"}<span>Table →</span>
          </button>
        )}
      </section>
      <section className="tray-screen inquiry-screen" aria-label="Other investigations" hidden={screen !== "leads" || !showLeads}>
        <h2 className="desk-heading">{ledgers ? "Open leads" : "The couriers"}</h2>
        {guidedMode ? (
          <p className="table-guide">{ledgers ? "Anyone can follow a lead. Keep what’s in your hands."
            : "Compare the three roads. Check a stop, a recipient, a patrol or an escort."}</p>
        ) : showRoads && state.guidance === "ESCAPE_ROOM" && (
          <p className="table-guide italic">{cipher ? "All three runners left at the same hour."
            : "There’s room in Joseph’s pack for one letter."}</p>
        )}
        {ledgers && <>
          <StarDesk {...desk} feedback={failure?.message} feedbackType={failure?.source} />
          <WitnessDesk state={state} send={send} error={failure?.source === "TABLE_FLASH" ? failure.message : undefined} />
          <DispatchDesk {...desk} feedback={failure?.source?.startsWith("DISPATCH_") ? failure.message : undefined} />
        </>}
        {showRoads && <RoadDesk {...desk} feedback={failure?.source === "ROAD_PIN" ? failure.message : undefined} />}
        {appeal && <PortersAppeal state={state} send={send} guidedMode={guidedMode}
          error={failure?.source === "TABLE_APPEAL" ? failure.message : undefined} />}
      </section>
      {!opening && <section className="tray-screen" hidden={screen !== "notes"}><SharedNotes state={state} /></section>}
      <OfficeNav view={view} state={state} />
      {offer && held.some(g => g.id === offer) && !state.paused && !state.storySlide && (
        <RecipientList {...desk} table={table} item={offer} close={() => setOffer(null)} />
      )}
    </div>
  );
}

export function SharedTable(props: ConsoleProps) {
  if (!props.state.table) return null;
  return <Inquiries><TablePlay {...props} table={props.state.table} /></Inquiries>;
}

function LedgerWork({ state, playerId, send, guidedMode = true, active }: Props & { active?: ItemId }) {
  const { table, pinnedFindings } = state;
  if (!table) return null;
  const clue = heldItem(table, playerId, "clue");
  const tool = heldItem(table, playerId, "tool");
  const book = evidenceFor(state);
  const base = { send, work: state.tableWork, state, playerId, active };
  const slipDesk = { ...base, paired: false, hasPage: false, hasTool: false };

  // A tool keeps working beside an unrelated page. Keep the page mounted
  // across tool transfers so the reader's unfinished deduction stays put.
  function deskFor(tray: TrayId) {
    const [page, instrument] = pairs[tray];
    const hasPage = clue === page;
    const hasTool = tool === instrument;
    if (!hasPage && !hasTool) return null;
    const finding = pinnedFindings[tray];
    const owner = hasPage ? page : instrument;
    // An unrelated tool can be active in the other hand. Its page
    // turns belong to that desk, even while this one is hidden.
    const focus = hasPage && hasTool ? active : owner;
    const props = {
      guidedMode, showMargins: state.guidance === "ESCAPE_ROOM", finding, solved: !!finding, readOnly: false,
      desk: { ...base, active: focus, paired: hasPage && hasTool, hasPage, hasTool },
      onPin: (code: string, evidence: number) => {
        if (hasPage) send({ type: "PIN_FINDING", tray, code, evidence });
      }
    };
    return (
      <div key={owner + table!.items[owner].gen} data-desk={tray} hidden={trayFor(active) !== tray}>
        {tray === "A" && <TrayA book={book} {...props} />}
        {tray === "B" && (
          <TrayB {...props} rotation={state.astrolabeRotationDeg}
            onStepAstrolabe={step => send({ type: "STEP_ASTROLABE", step })}
            onRotateAstrolabe={rotationDeg => send({ type: "SET_ASTROLABE_ROTATION", rotationDeg })}
            onProjectBearing={bearingDeg => send({ type: "PROJECT_BEARING", bearingDeg })} />
        )}
        {tray === "C" && <TrayC book={book} {...props} />}
        {tray === "D" && <TrayD book={book} scales={state.material?.scales} {...props} />}
      </div>
    );
  }
  return (
    <>
      {clue && slips.some(id => id === clue) && (
        <div className="slip-in-hand" key={clue + table.items[clue].gen} hidden={active !== clue}>
          {clue === "survey" && <RidgeSurvey book={book} guidedMode={guidedMode} desk={slipDesk} />}
          {clue === "tariff" && <SilverTariff book={book} guidedMode={guidedMode} desk={slipDesk} />}
          {clue === "hours" && <NightWatches guidedMode={guidedMode} desk={slipDesk} />}
          {clue === "witness" && (
            <div className="folio-sheet p-4">
              <WitnessAccount book={book} desk={slipDesk} />
            </div>
          )}
        </div>
      )}
      {trays.map(deskFor)}
    </>
  );
}
