import React, { useState } from "react";
import type { RecordId, RoomState } from "../../shared/types";
import { ESCAPE_NODES } from "../../shared/puzzleData";
import { POST, roadAt, type RoadId } from "../../shared/roadRoster";
import { addressed, dispatches } from "./RoadDesk";
import { heldItem } from "../../shared/tableTypes";
import { evidenceFor } from "../lib/evidence";
import { provisionNote, sealGift } from "../lib/watchNotes";
import { escortFor, escortRoad, hora, patrolNodes, patrolSchedule } from "../../shared/patrols";
import { passes } from "../lib/roads";
import { sfx } from "../lib/sfx";
import { EscortPass, RoadPasses } from "./DossierLocker";
import { GiftChestIcon, RidgeBeaconSvg, UiActionIcon, type UiActionName } from "./art/PhoneAssets";

interface Props {
  state: RoomState;
  playerId: string;
  seat: number;
  onOpenLocker: () => void;
  onPreviewPath: (nodes: string[]) => void;
  onSubmitMagi: (road: string, signal: string) => void;
  onSubmitPath: (nodes: string[], escort?: RecordId, letter?: RoadId) => void;
  onSubmitGiftSeal: (gold: number, frankincense: number, myrrh: number) => void;
}

const FLAME_OPTIONS = [
  { flame: "WHITE", name: "White", gift: "Gold", swatch: "#FFF1D6" },
  { flame: "AMBER", name: "Amber", gift: "Frankincense", swatch: "#FFB943" },
  { flame: "VIOLET", name: "Violet", gift: "Myrrh", swatch: "#CDA8FF" }
] as const;

const TAB_ICONS: Record<"MAGI" | "PATH" | "SEAL", UiActionName> = {
  MAGI: "magiFire",
  PATH: "escapeTrail",
  SEAL: "giftChests"
};

const TRAIL_LAYERS = Array.from(new Set(ESCAPE_NODES.map(node => node.layer)));
const FINAL_LAYER = TRAIL_LAYERS[TRAIL_LAYERS.length - 1];
const FINAL_NODE_ID = ESCAPE_NODES.find((n) => n.layer === FINAL_LAYER)!.id;

function Trail({ nodes, departure }: { nodes: string[]; departure: number }) {
  return (
    <ol className="grid grid-cols-5" aria-label="Night route">
      {TRAIL_LAYERS.map(layer => {
        const reached = Boolean(nodes[layer]);
        return (
          <li key={layer} className="relative grid justify-items-center gap-1">
            {layer > 0 && (
              <span aria-hidden="true" className={`absolute top-5 right-1/2 w-full border-t-2 ${reached ? "border-[#E5AC53]" : "border-dashed border-[#938167]"}`} />
            )}
            <span className={`relative z-[1] grid size-10 place-items-center rounded-full border-2 font-bold ${reached
              ? "border-[#FFDD90] bg-[#DEA951] text-[#191622] shadow-[inset_0_0_0_3px_#BA8138]"
              : "border-[#938167] bg-[#0B1628] text-[#EFE3C8]"}`}>
              {nodes[layer] ?? (layer === FINAL_LAYER ? FINAL_NODE_ID : "?")}
            </span>
            <span className="text-[#E9D4AD]">{hora(departure + layer).slice(5)}</span>
          </li>
        );
      })}
    </ol>
  );
}

function SignalLamp({ colour, selected }: { colour: string; selected: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 80 84" className="mx-auto w-[72px]" fill="none">
      {selected && <g stroke={colour} strokeWidth="2.4" strokeLinecap="round">
        <path d="M40 2v6M11 22l6 5m46 0 6-5M5 41h8m54 0h8M9 62l7-4m48 0 7 4" />
      </g>}
      <path d="M35 17a7 7 0 1 1 10 0M24 30c-10 8-10 25 2 32m30-32c10 8 10 25-2 32"
        stroke="#D3A261" strokeWidth="3" />
      <path d="M27 28h26c0 12 13 28-1 37H28c-14-9-1-25-1-37Z" fill={colour}
        fillOpacity={selected ? .75 : .2} stroke={colour} strokeWidth="1.4" />
      <path d="M30 35q-9 23-1 24" stroke="#FFF5DF" strokeOpacity=".65" strokeWidth="2" strokeLinecap="round" />
      <path d="M21 29q2-10 14-12v-4h10v4q12 2 14 12Z" fill="#C18C42" stroke="#FFE29E" />
      <path d="M41 17q9 4 9 11h8q-2-8-17-11M22 65h36v6H22Z" fill="#865127" />
      <path d="M22 64h36l4 11H18Z" fill="#BD7F39" stroke="#FFE29E" />
      <path d="M18 75h44v4H18Z" fill="#6D391B" />
      <path d="M23 28h34M22 69h36M18 76h44" stroke="#FFDE99" strokeWidth="2.5" />
      <path d="M34 61h12" stroke="#422515" strokeWidth="4" />
      <path d="M40 60c-17-2-5-16 0-27 4 11 17 24 0 27Z" fill={colour} />
      {selected && <path d="M40 60q-8-2 0-15 8 13 0 15Z" fill="#FFF8E4" />}
    </svg>
  );
}

function parseMagiSignal(magiCode: string | null) {
  const signal = magiCode?.split(" / ")[1] ?? "";
  const [flame = "", pulse = ""] = signal.split("-");
  return { flame, pulse };
}

function stepAmount(value: string, delta: number) {
  const current = Number(value) || 0;
  return String(Math.min(9999, Math.max(0, current + delta)));
}

const PROVISION_FIELDS = [
  { key: "gold", category: "Gold" },
  { key: "frankincense", category: "Frankincense" },
  { key: "myrrh", category: "Myrrh" }
] as const;

export const Act3Mobile: React.FC<Props> = ({
  state,
  playerId,
  seat,
  onOpenLocker,
  onPreviewPath,
  onSubmitMagi,
  onSubmitPath,
  onSubmitGiftSeal
}) => {
  const [selectedTab, setTab] = useState<keyof typeof TAB_ICONS>(() => {
    const { magiRerouted, pathLocked, giftSealLocked } = state.escapeState;
    const completed = { MAGI: magiRerouted, PATH: pathLocked, SEAL: giftSealLocked };
    const open = (["MAGI", "PATH", "SEAL"] as const).filter(id => !completed[id]);
    return open[seat % open.length] ?? "MAGI";
  });
  // At the shared table the instrument chooses the work. Empty-handed
  // clerks can follow the route and look ahead at patrols on their phone.
  const held = state.table && heldItem(state.table, playerId, "tool");
  const mayDraw = !state.table || held === "pencil";
  const tab = !state.table ? selectedTab
    : held === "signal" ? "MAGI" : held === "provisions" ? "SEAL" : "PATH";
  const [road, setRoad] = useState("");
  const [letter, setLetter] = useState<RoadId>();
  const [flame, setFlame] = useState("");
  const [pulse, setPulse] = useState("");

  const [showPatrolIntel, setShowPatrolIntel] = useState(false);

  const [gold, setGold] = useState("");
  const [frankincense, setFrankincense] = useState("");
  const [myrrh, setMyrrh] = useState("");

  // Every phone follows the same TV trail. Rejoining, undoing or receiving
  // another clerk's edit must never leave a private, stale path to submit.
  const { pathLocked, previewPathNodes, fogActive, watch = 0, navigator, escort } = state.escapeState;
  const book = evidenceFor(state);
  const nodes = patrolNodes(watch, book.arrival);
  const stamped = sealGift(state);
  const trailNodes = pathLocked ? state.escapeState.pathNodes : previewPathNodes ?? ["N0"];
  const trailEnd = nodes.find(n => n.id === trailNodes[trailNodes.length - 1])!;
  const atBorder = trailEnd.id === FINAL_NODE_ID;
  const post = state.table && atBorder && !pathLocked ? roadAt(trailNodes) : undefined;
  const draft = post && state.roadWork?.drafts?.[post];
  const carried = state.roadWork?.letter;
  // A carried letter belongs to this exact choice of route and pencil.
  // It becomes public only when the route is accepted.
  const sendRoute = (pass?: RecordId) =>
    onSubmitPath(trailNodes, pass, post === letter && addressed(draft) ? letter : undefined);
  const matchingPass = atBorder && !pathLocked ? escortFor(trailNodes, watch) : undefined;
  const availablePasses = (["shelter", "cache"] as const).filter(record => state.archive?.[record]);
  const hasPass = matchingPass && availablePasses.includes(matchingPass);

  const selectedRoad = book.roads.find(r => r.code === road);
  const beaconLit = state.escapeState.magiRerouted;
  const beaconSignal = beaconLit ? parseMagiSignal(state.escapeState.magiCode) : { flame, pulse };

  const provisions = { gold, frankincense, myrrh };
  const setProvision = { gold: setGold, frankincense: setFrankincense, myrrh: setMyrrh };

  const editRoute = (next: string[]) => {
    setLetter(undefined);
    sfx.play("click");
    onPreviewPath(next);
  };

  const title = { MAGI: "Ridge beacon", PATH: "Night route", SEAL: "Border seal" }[tab];
  return (
    <section className="mx-auto max-w-md space-y-3 font-serif text-base leading-[1.32] text-[#F4E7CE]">
      {state.table ? (
        <div className="space-y-1 text-center text-[#F6D797]" role="status">
          {beaconLit && <p>Beacon lit · {state.escapeState.magiCode}</p>}
          {pathLocked && <p>Route locked · {trailNodes.join(" → ")}</p>}
          {carried && <p data-carried-letter={carried}>Letter sealed · {dispatches[carried].title}</p>}
          {state.escapeState.giftSealLocked && <p>Provisions cleared · {state.escapeState.giftSealCode}</p>}
          {!held && <p className="text-balance italic text-[#E9D4AD]">
            Take an instrument to work on the crossing, or check the route and case file below.
          </p>}
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Escape tasks">
          {([
            ["MAGI", "I. Magi", beaconLit],
            ["PATH", "II. Route", pathLocked],
            ["SEAL", "III. Seal", state.escapeState.giftSealLocked]
          ] as const).map(([id, label, done]) => (
            <button
              key={id}
              type="button"
              aria-pressed={tab === id}
              onClick={() => setTab(id)}
              className={`${tab === id ? "brass-btn" : "desk-key"} flex min-h-14 flex-col items-center justify-center py-1 font-bold`}
            >
              <UiActionIcon name={done ? "verifiedStamp" : TAB_ICONS[id]} className="h-6 w-6" />
              {label}{done && <span className="sr-only"> complete</span>}
            </button>
          ))}
        </div>
      )}
      <header className="flex items-center justify-between gap-2">
        <h2 className="text-[26px] leading-none font-bold text-[#F6D797]">{title}</h2>
        <button type="button" aria-haspopup="dialog" onClick={onOpenLocker}
          className="flex min-h-11 shrink-0 items-center gap-1.5 font-semibold underline decoration-[#CFAC72] underline-offset-4">
          <UiActionIcon name="dossier" className="h-5 w-5 text-[#F6D797]" />
          Case file
        </button>
      </header>

      {tab === "MAGI" && (
        beaconLit ? (
          <div role="status" className="space-y-3 text-center">
            <RidgeBeaconSvg flame={beaconSignal.flame} pulse={beaconSignal.pulse} lit />
            <h3 className="text-xl font-bold text-[#F6D797]">{state.escapeState.magiCode}</h3>
            <p>The scholars saw your signal and turned away from Jerusalem.</p>
          </div>
        ) : (
          <>
            <p>Find a clear road for Ledger B’s beacon. Signal the tampered gift from Ledger D with its flame and two seal digits.</p>
            <select
              aria-label="Return road"
              value={road}
              onChange={event => setRoad(event.target.value)}
              className="folio-sheet min-h-12 w-full min-w-0 px-3 py-2 text-base font-semibold"
            >
              <option value="">Choose the return road</option>
              {book.roads.map(r => (
                <option key={r.code} value={r.code}>
                  {r.code} · {r.beacon} · {r.bearing} · {r.status.split(" ")[0]}
                </option>
              ))}
            </select>
            {selectedRoad && <p className="text-center italic text-[#E9D4AD]">{selectedRoad.name} · {selectedRoad.status}</p>}
            <div role="group" aria-label="Flame colour" className="grid grid-cols-[1fr_1.2fr_1fr] gap-1.5">
              {FLAME_OPTIONS.map(option => {
                const selected = flame === option.flame;
                return (
                  <button
                    key={option.flame}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      sfx.play("click");
                      setFlame(selected ? "" : option.flame);
                    }}
                    className={`min-w-0 border-b-2 pb-2 pt-1 active:translate-y-0.5 ${selected
                      ? "border-[#F7C65E] bg-[#283452]" : "border-[#655236] bg-[#101B2F]"}`}
                  >
                    <SignalLamp colour={option.swatch} selected={selected} />
                    <span className="block text-lg font-bold" style={{ color: option.swatch }}>{option.name}</span>
                    <span className="block text-[15px] italic text-[#F5E5CB]">{option.gift}</span>
                  </button>
                );
              })}
            </div>
            <label className="flex items-center justify-between gap-2 text-lg font-semibold">
              Seal digits
              <input
                value={pulse}
                inputMode="numeric"
                onChange={event => setPulse(event.target.value.replace(/[^0-9]/g, "").slice(0, 2))}
                placeholder="2 digits"
                className="folio-sheet min-h-12 w-28 py-2 text-center text-xl font-bold tabular-nums placeholder:text-[#765D4C]"
              />
            </label>
            <button
              type="button"
              disabled={!road || !flame || pulse.length !== 2}
              onClick={() => onSubmitMagi(road, `${flame}-${pulse}`)}
              className="wax-btn min-h-12 w-full py-3 text-lg font-bold disabled:opacity-60"
            >
              Light ridge beacon
            </button>
          </>
        )
      )}

      {tab === "PATH" && (
        <>
          {!pathLocked && (
            <p>Leave N0 at Ledger C’s hour. Match Ledger A’s folio to the first gate. Each road takes one hour.{" "}
              {availablePasses.length ? "Dodge patrols or use a pass from the schedule." : "Dodge patrols or earn a pass in the Archive."}
            </p>
          )}
          {fogActive && !pathLocked && !hasPass && (
            <p role="status" className="italic text-[#F6D797]">Mist hides you from one patrol. The gate still checks your folio.</p>
          )}
          <div className="desk-plate space-y-2 py-3">
            <Trail nodes={trailNodes} departure={book.arrival} />
            <p aria-live="polite" className="px-2 text-center text-[15px]">
              Plotted: {trailNodes.join(" → ")} <span className="whitespace-nowrap">({trailEnd.hora})</span>
            </p>
            {!atBorder && !showPatrolIntel && availablePasses.length > 0 && (
              <div className="px-3 text-center text-[#F6D797]">
                {availablePasses.map(record => (
                  <p key={record}>{passes[record].name} · {escortRoad(record, watch).join(" → ")}</p>
                ))}
              </div>
            )}
            {pathLocked && navigator && (
              <p className="px-3 text-center italic text-[#F6D797] [overflow-wrap:anywhere]">
                {navigator} {escort === "shelter" ? "called the couriers." : escort === "cache" ? "joined the grain carts." : "charted the crossing."}
              </p>
            )}
          </div>
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-lg font-semibold text-[#F6D797]">
              {atBorder ? "Border gate" : `Leg ${trailEnd.layer + 1} of ${FINAL_LAYER}`}
            </h3>
            <button type="button" aria-expanded={showPatrolIntel}
              onClick={() => setShowPatrolIntel(v => !v)} className="desk-key px-3">
              {showPatrolIntel ? "Hide patrols" : "Patrol schedule"}
            </button>
          </div>
          {showPatrolIntel && (
            <div className="folio-sheet px-3 py-3">
              <h4 className="mb-2 text-xl font-bold text-[#80262B]">Patrols · Rota {watch + 1}</h4>
              <dl className="divide-y divide-[#433220]/25">
                {patrolSchedule(watch, book.arrival).map(p => (
                  <div key={p.nodeId} className="flex items-baseline justify-between gap-2 py-1.5">
                    <dt><strong>{p.nodeId}</strong> {p.location}</dt>
                    <dd className="shrink-0 font-semibold text-[#89202B]">{p.patrolHours}</dd>
                  </div>
                ))}
              </dl>
              {!pathLocked && <RoadPasses state={state} />}
            </div>
          )}
          {!pathLocked && mayDraw && (
            <>
              {!atBorder && (
                <div className="grid gap-2">
                  {trailEnd.next.map(nid => {
                    const target = nodes.find(n => n.id === nid)!;
                    return (
                      <button key={nid} type="button" onClick={() => editRoute([...trailNodes, nid])}
                        className="desk-key flex min-h-14 items-center gap-2 px-3 py-2 text-left">
                        <span className="shrink-0 text-lg text-[#F6D797]">{target.id}</span>
                        <span className="min-w-0 flex-1">
                          {target.name}
                          {target.band && <span className="block text-[15px] font-normal text-[#E9D4AD]">{target.band}</span>}
                        </span>
                        <span className="shrink-0 font-normal">{target.hora}</span>
                      </button>
                    );
                  })}
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                <button type="button" disabled={trailNodes.length < 2} onClick={() => editRoute(trailNodes.slice(0, -1))}
                  className="desk-key disabled:opacity-55">Undo</button>
                <button type="button" disabled={trailNodes.length < 2} onClick={() => editRoute(trailNodes.slice(0, 1))}
                  className="desk-key disabled:opacity-55">Reset</button>
              </div>
              {post && (addressed(draft) ? (
                <label className="folio-sheet flex min-h-14 items-center gap-3 px-3 py-3">
                  <input type="checkbox" data-carry={post} checked={letter === post} className="size-6 shrink-0 accent-[#165044]"
                    onChange={event => setLetter(event.target.checked ? post : undefined)} />
                  <span>
                    <strong className="block text-lg text-[#80262B]">Carry a letter to {draft.recipient.value}</strong>
                    {dispatches[post].request}
                    <em className="mt-1 block">{letter ? "This is the only letter they can carry." : "Leave unticked to travel without a letter."}</em>
                  </span>
                </label>
              ) : (
                <p className="italic text-[#F6D797]">
                  Optional · Before sending the route, check the two stops and recipient for {POST[post].name} in The Last Dispatches to carry a letter.
                </p>
              ))}
              {matchingPass && (hasPass ? (
                <>
                  <EscortPass record={matchingPass} watch={watch} onSubmit={() => sendRoute(matchingPass)} />
                  <p className="text-center italic">
                    {fogActive ? "Or go alone. Mist hides you from one patrol." : "Or go alone and risk the patrols."}
                  </p>
                </>
              ) : (
                <p className="text-[#F6D797]">
                  For an escort on this road, restore “{passes[matchingPass].source}” in the Archive.
                  Sending the route now means travelling alone.
                </p>
              ))}
            </>
          )}
          {mayDraw && <button type="button" disabled={pathLocked || !atBorder} onClick={() => sendRoute()}
            className={`${pathLocked ? "brass-btn" : "wax-btn"} min-h-12 w-full py-3 text-lg font-bold ${atBorder ? "" : "opacity-55"}`}>
            {pathLocked ? "Route locked ✓" : "Send escape route"}
          </button>}
        </>
      )}

      {tab === "SEAL" && (
        state.escapeState.giftSealLocked ? (
          <div role="status" className="folio-sheet space-y-2 p-4 text-center">
            <h3 className="text-2xl font-bold text-[#80262B]">Provisions cleared</h3>
            <p className="text-xl tabular-nums">{state.escapeState.giftSealCode}</p>
            <p>The family may carry the gifts across the border into Egypt.</p>
          </div>
        ) : (
          <>
            <p>Use the manifest in the case file. {provisionNote(state)}</p>
            <div className="desk-plate grid grid-cols-[1fr_1.2fr_1fr] gap-1 px-1 py-3">
              {PROVISION_FIELDS.map(field => {
                const label = field.category === stamped ? field.category : field.category + " (Net)";
                const step = (delta: number) => {
                  sfx.play("click");
                  setProvision[field.key](stepAmount(provisions[field.key], delta));
                };
                return (
                  <div key={field.key} className="flex min-w-0 flex-col items-center gap-2">
                    <label htmlFor={`seal-${field.key}`} className="text-center font-semibold">
                      <span aria-hidden="true"><GiftChestIcon category={field.category} className="mx-auto h-14 w-14" /></span>
                      {field.category}
                      <span className="block text-[15px] font-normal italic text-[#E9D4AD]">
                        {field.category === stamped ? "Seal digits" : "Net minas"}
                      </span>
                    </label>
                    <button type="button" aria-label={`Increase ${label}`} onClick={() => step(1)}
                      className="desk-key w-[92%] max-w-20">
                      <span className="text-2xl leading-none">+</span>
                    </button>
                    <input
                      id={`seal-${field.key}`}
                      aria-label={label}
                      type="number"
                      inputMode="numeric"
                      min={0}
                      max={9999}
                      value={provisions[field.key]}
                      placeholder="?"
                      onChange={event => {
                        if (/^\d{0,4}$/.test(event.target.value)) setProvision[field.key](event.target.value);
                      }}
                      className="folio-sheet min-h-12 w-[92%] max-w-20 min-w-0 px-0 py-2 text-center text-2xl font-bold tabular-nums placeholder:text-[#765D4C] [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                    />
                    <button type="button" aria-label={`Decrease ${label}`} onClick={() => step(-1)}
                      className="desk-key w-[92%] max-w-20">
                      <span className="text-2xl leading-none">−</span>
                    </button>
                  </div>
                );
              })}
            </div>
            <button type="button" disabled={!gold || !frankincense || !myrrh}
              onClick={() => onSubmitGiftSeal(Number(gold), Number(frankincense), Number(myrrh))}
              className="wax-btn min-h-12 w-full py-3 text-lg font-bold disabled:opacity-60">
              Open border crossing
            </button>
          </>
        )
      )}
    </section>
  );
};
