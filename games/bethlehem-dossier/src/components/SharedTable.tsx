import { useEffect, useState, type ReactNode } from "react";
import { evidenceFor } from "../lib/evidence";
import {
  TABLE_ITEMS, activeItems, askItem, grantsFor, heldItem, offerItem, returnItem, takeItem,
  type Grant, type ItemId, type TableState, type Transfer
} from "../../shared/tableTypes";
import { PAIRS as pairs } from "../../shared/tableWork";
import type { RoomState, TrayId } from "../../shared/types";
import { NextLead } from "./NextLead";
import type { Send } from "../lib/roomClient";
import { DeskDialog } from "./DeskDialog";
import { TrayEmblemIcon, UiActionIcon } from "./art/PhoneAssets";
import { InquiryLink } from "./Inquiries";
import { SharedNotes } from "./SharedTableNotes";
import { RidgeSurvey, TrayA } from "./trays/TrayA";
import { NightWatches, TrayB } from "./trays/TrayB";
import { TrayC, WitnessAccount } from "./trays/TrayC";
import { SilverTariff, TrayD } from "./trays/TrayD";

type Props = { state: RoomState; playerId: string; send: Send; guidedMode?: boolean };
type Hands = Props & { table: TableState };
const trays = Object.keys(pairs) as TrayId[];
const slips = ["survey", "tariff", "hours", "witness"] as const;
// In expert mode, bench positions give no hint about ledger pairings.
const tools = ["astrolabe", "scales", "abacus", "lamp"] as const;

// Two clerks can pick the same name. Keep offers and consent unambiguous.
function clerk(state: RoomState, id: string) {
  const person = state.players[id];
  if (!person) return "another clerk";
  const duplicate = Object.values(state.players).some(p => p.id !== id && p.name === person.name);
  return duplicate ? `${person.name} · seat ${person.seatIndex + 1}` : person.name;
}

export function heldTray(state: RoomState, playerId: string) {
  if (!state.table) return;
  const clue = heldItem(state.table, playerId, "clue");
  const tool = heldItem(state.table, playerId, "tool");
  return trays.find(tray => pairs[tray][0] === clue) ?? trays.find(tray => pairs[tray][1] === tool);
}

function RecipientList({ state, table, playerId, send, item, close }: Hands & { item: ItemId; close: () => void }) {
  const { title, slot } = TABLE_ITEMS[item];
  return (
    <DeskDialog label={`Offer ${title}`} onClose={close}
      className="folio-sheet mx-auto my-auto max-h-[85dvh] w-[min(22rem,92vw)] px-4 py-3 backdrop:bg-[#030915]/75">
      <header className="flex items-center justify-between gap-4 border-b-2 border-current">
        <h2 className="text-2xl font-semibold leading-tight text-[#8a3224]">Offer {title}</h2>
        <button type="button" onClick={close} className="min-h-11 text-lg italic">Close</button>
      </header>
      <p className="my-3 text-base leading-snug">Choose someone without a {slot}. You keep the {title.toLowerCase()} until they accept.</p>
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

function Catalogue({ state, table, playerId, send, held, guidedMode = true }: Hands & { held: Grant[] }) {
  const [expanded, expand] = useState(false);
  const [browsing, browse] = useState(false);
  const [offer, setOffer] = useState<ItemId | null>(null);
  // Compare two host timestamps so a phone with a fast clock can still
  // receive offers. The server remains responsible for accepting a tap.
  const [expiredThrough, setExpiredThrough] = useState(0);
  const now = Math.max(expiredThrough, table.projectedAtMs ?? 0);
  const pending = table.transfers.filter(t => (t.from === playerId || t.to === playerId) && t.expiresAtMs > now);
  const deadline = Math.min(...pending.map(t => t.expiresAtMs));
  useEffect(() => {
    if (!Number.isFinite(deadline)) return;
    const timer = window.setTimeout(() => setExpiredThrough(deadline), deadline - now);
    return () => clearTimeout(timer);
  }, [deadline, now]);
  const waiting = pending.some(t => t.proposer === playerId);
  const showAll = !held.length || expanded;
  const ledgers = state.phase === "ACT_2_DOSSIER";
  const pinned = slips.filter(id => state.tableWork?.notes[id]);
  const tray = heldTray(state, playerId);
  const missing = tray && pairs[tray].find(id => table.items[id].owner !== playerId);
  const blocked = missing && table.items[missing].owner && held.find(ref => TABLE_ITEMS[ref.id].slot === TABLE_ITEMS[missing].slot);
  const logged = tray && state.pinnedFindings[tray];
  // After signing at the foot of a long ledger, put its seal and the next
  // choice in reach. A new finding at another clerk's desk won't move ours.
  useEffect(() => {
    if (logged?.pinnedAt !== undefined) window.scrollTo({ top: 0, behavior: "instant" });
  }, [logged?.pinnedAt]);
  const multiple = Object.keys(state.players).length > 1;
  const ids = activeItems(state);

  function entry(id: ItemId) {
    const { title, slot } = TABLE_ITEMS[id];
    const owner = table.items[id].owner;
    const saved = pinned.some(note => note === id);
    const stamp = saved && <UiActionIcon name="verifiedStamp" className="ml-1 inline size-4 align-middle" />;
    const swap = held.find(ref => TABLE_ITEMS[ref.id].slot === slot);
    if (owner === playerId) return (
      <div key={id} className="table-line" data-mine="true">
        <strong>{title}</strong><em>In hand{stamp}</em>
      </div>
    );
    const taken = owner && clerk(state, owner);
    const alreadyAsked = pending.some(t => t.item.id === id);
    const unavailable = !!owner && (!!swap || waiting || alreadyAsked);
    const label = owner ? unavailable ? `${title} with ${taken}` : `Ask ${taken} for ${title}`
      : swap ? `Swap ${TABLE_ITEMS[swap.id].title} for ${title}` : `Take ${title}`;
    return (
      <button key={id} type="button" className="table-line"
        data-item={id} data-action={owner ? "ask" : swap ? "swap" : "take"}
        disabled={unavailable} aria-label={saved ? `${label}, pinned to shared notes` : label}
        onClick={() => send(owner ? askItem(table, playerId, id) : takeItem(table, playerId, id, swap))}>
        <strong>{title}</strong>
        <em>{owner ? <>{unavailable ? "With" : "Ask"} <bdi>{taken}</bdi></> : swap ? "Swap" : "Take"}{stamp}</em>
      </button>
    );
  }

  function references() {
    return (
      <div className="table-grid" role="group" aria-label="Loose slips">
        {slips.map(entry)}
      </div>
    );
  }

  return (
    <>
      {pending.length > 0 && (
        <ul aria-label="Handovers" aria-live="polite" className="table-passes">
          {pending.map(t => <TransferSlip key={t.id} state={state} playerId={playerId} send={send} transfer={t} />)}
        </ul>
      )}
      {held.length > 0 && (
        <div className="table-hands">
          <button type="button" className="table-open" aria-label="Table" aria-expanded={expanded} onClick={() => expand(!expanded)}>
            <UiActionIcon name="claimHand" className="size-5" />{expanded ? "Close" : "Table"}
          </button>
          {held.map(({ id }) => {
            const { title } = TABLE_ITEMS[id];
            return (
              <div key={id} className="flex min-w-0 items-center gap-1">
                <strong className="min-w-0 flex-1 text-lg leading-none">{title}</strong>
                {multiple && (
                  <button type="button" data-item={id} data-action="offer" aria-label={`Offer ${title}`}
                    disabled={waiting} onClick={() => setOffer(id)}>Offer</button>
                )}
                <button type="button" data-item={id} data-action="return" aria-label={`Return ${title}`}
                  onClick={() => send(returnItem(table, id))}>Return</button>
              </div>
            );
          })}
        </div>
      )}
      {showAll && (
        <section className="folio-sheet table-sheet" aria-label="Shared table">
          <h2>Shared table</h2>
          {ledgers ? (
            <>
              <p>{held.length
                ? multiple ? "Swap for a free item. To ask another clerk, return yours first."
                  : "Swap to a new page or tool. Your readings stay with the ledger."
                : multiple ? "Take a page to file a finding or a tool to share a reading. You can also use both."
                  : "Pin a slip to keep it in your notes. Pair a ledger with its tool to log a finding."}</p>
              <div className="flex items-center justify-between"><h3>Loose slips</h3><InquiryLink /></div>
              {references()}
              <h3>{guidedMode ? "Ledgers & tools" : "Ledgers"}</h3>
              <div className={guidedMode ? undefined : "table-ledgers"}>
                {trays.map(letter => (
                  <div className="table-pair" key={letter}>
                    <div className="table-mark" aria-hidden="true">
                      {state.pinnedFindings[letter] ? <UiActionIcon name="verifiedStamp" className="size-7" /> : <TrayEmblemIcon tray={letter} className="size-7" />}
                      {letter}
                    </div>
                    {entry(pairs[letter][0])}
                    {guidedMode && entry(pairs[letter][1])}
                  </div>
                ))}
              </div>
              {!guidedMode && (
                <>
                  <h3>Tools</h3>
                  <div className="table-grid">{tools.map(entry)}</div>
                </>
              )}
            </>
          ) : (
            <div className="table-array">{ids.map(entry)}</div>
          )}
        </section>
      )}
      {!showAll && ledgers && (
        <div className="table-slips">
          <button type="button" aria-expanded={browsing} onClick={() => browse(!browsing)}>
            <span>Loose slips</span>
            <em>{pinned.length} of 4 pinned</em>
          </button>
          {browsing && (
            <div className="folio-sheet table-sheet">
              <p>{held.some(ref => TABLE_ITEMS[ref.id].slot === "clue") ? "A swap puts your current page back on the table." : "Take a slip to read and pin it for the table."}</p>
              {references()}
            </div>
          )}
        </div>
      )}
      {!showAll && missing && guidedMode && (
        <div className="table-pair table-match folio-sheet">
          <span>{blocked ? `Return ${TABLE_ITEMS[blocked.id].title.toLowerCase()} to ask` : `For Ledger ${tray}`}</span>
          {entry(missing)}
        </div>
      )}
      {!showAll && missing && !guidedMode && (
        <p className="text-base italic">{held.length === 2 ? "You can use these separately." : "Use a signed reading or pair a ledger with its tool."}</p>
      )}
      {!showAll && logged && (
        <p className="flex items-center gap-2 text-lg leading-tight text-[#EDCF93]">
          <UiActionIcon name="verifiedStamp" className="size-6 shrink-0" />
          Ledger {tray} logged · {logged.label}
        </p>
      )}
      {offer && !state.paused && !state.storySlide && (
        <RecipientList state={state} table={table} playerId={playerId} send={send} item={offer} close={() => setOffer(null)} />
      )}
    </>
  );
}

export function ItemTable({ state, playerId, send, children, guidedMode, petition }: Props & { children?: ReactNode; petition?: ReactNode }) {
  const { table } = state;
  if (!table) return null;
  const held = grantsFor(table, playerId);
  return (
    <div className={children ? "shared-table" : "shared-table table-index"}>
      {petition}
      <Catalogue key={held.map(g => g.id + g.gen).join("/")} state={state} table={table} playerId={playerId} send={send} held={held} guidedMode={guidedMode} />
      {children}
    </div>
  );
}

export function SharedTable({ state, playerId, send, guidedMode = true, openArchive }: Props & {
  openArchive: (cache: boolean) => void;
}) {
  const { table, pinnedFindings } = state;
  if (!table) return null;
  const clue = heldItem(table, playerId, "clue");
  const tool = heldItem(table, playerId, "tool");
  const book = evidenceFor(state);
  const base = { send, work: state.tableWork, state, playerId };
  const slipDesk = { ...base, paired: false, hasPage: false, hasTool: false };

  // A tool keeps working beside an unrelated page. Keep the page mounted
  // across tool transfers so the reader's unfinished deduction stays put.
  function deskFor(tray: TrayId) {
    const [page, instrument] = pairs[tray];
    const hasPage = clue === page;
    const hasTool = tool === instrument;
    if (!hasPage && !hasTool) return null;
    const finding = pinnedFindings[tray];
    const props = {
      guidedMode, finding, solved: !!finding, readOnly: false,
      desk: { ...base, paired: hasPage && hasTool, hasPage, hasTool },
      onPin: (code: string, evidence: number) => {
        if (hasPage) send({ type: "PIN_FINDING", tray, code, evidence });
      }
    };
    const owner = hasPage ? page : instrument;
    return (
      <div key={owner + table!.items[owner].gen} data-desk={tray}>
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
  const suggest = guidedMode && !clue && !tool && Object.keys(state.players).length >= 3;
  return (
    <ItemTable state={state} playerId={playerId} send={send} guidedMode={guidedMode} petition={
      suggest ? <NextLead state={state} playerId={playerId} send={send} openArchive={openArchive} /> : undefined
    }>
      <SharedNotes state={state} />
      {clue && slips.some(id => id === clue) && (
        <div key={clue + table.items[clue].gen}>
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
    </ItemTable>
  );
}
