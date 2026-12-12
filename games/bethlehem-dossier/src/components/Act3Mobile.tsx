import React, { useState } from "react";
import type { RoomState } from "../../shared/types";
import { ESCAPE_NODES, MAGI_ROADS, PATROL_SCHEDULE } from "../../shared/puzzleData";
import { sfx } from "../lib/sfx";
import { GiftChestIcon, MidnightTrailSvg, RidgeBeaconSvg, UiActionIcon, type TrailHop, type UiActionName } from "./art/PhoneAssets";

interface Props {
  state: RoomState;
  onOpenLocker: () => void;
  onPreviewPath: (nodes: string[]) => void;
  onSubmitMagi: (road: string, signal: string) => void;
  onSubmitPath: (nodes: string[]) => void;
  onSubmitGiftSeal: (gold: number, frankincense: number, myrrh: number) => void;
}

const FLAME_OPTIONS = [
  { flame: "WHITE", gift: "Gold", swatch: "#F3E8CE" },
  { flame: "AMBER", gift: "Frankincense", swatch: "#D89B2B" },
  { flame: "VIOLET", gift: "Myrrh", swatch: "#A78BFA" }
] as const;

const TAB_ICONS: Record<"MAGI" | "PATH" | "SEAL", UiActionName> = {
  MAGI: "magiFire",
  PATH: "escapeTrail",
  SEAL: "giftChests"
};

const TRAIL_LAYERS = [0, 1, 2, 3, 4];
const FINAL_LAYER = TRAIL_LAYERS[TRAIL_LAYERS.length - 1];
const LAYER_HORAS = TRAIL_LAYERS.map((layer) => ESCAPE_NODES.find((n) => n.layer === layer)!.hora.replace("Hora ", ""));
const FINAL_NODE_ID = ESCAPE_NODES.find((n) => n.layer === FINAL_LAYER)!.id;

function trailHops(pathNodes: string[]): TrailHop[] {
  return TRAIL_LAYERS.map((layer) => {
    const reachedId = pathNodes[layer];
    return {
      label: reachedId ?? (layer === FINAL_LAYER ? FINAL_NODE_ID : "?"),
      hora: LAYER_HORAS[layer],
      reached: Boolean(reachedId)
    };
  });
}

function parseMagiSignal(magiCode: string | null) {
  const signal = magiCode?.split(" / ")[1] ?? "";
  const [flame = "", pulse = ""] = signal.split("-");
  return { flame, pulse };
}

function stepAmount(value: string, delta: number) {
  const current = Number(value) || 0;
  return String(Math.max(0, current + delta));
}

const PROVISION_FIELDS = [
  { key: "gold", label: "Gold (Net)", category: "Gold" },
  { key: "frankincense", label: "Frankincense", category: "Frankincense" },
  { key: "myrrh", label: "Myrrh (Net)", category: "Myrrh" }
] as const;

export const Act3Mobile: React.FC<Props> = ({
  state,
  onOpenLocker,
  onPreviewPath,
  onSubmitMagi,
  onSubmitPath,
  onSubmitGiftSeal
}) => {
  const [tab, setTab] = useState<"MAGI" | "PATH" | "SEAL">("MAGI");
  const [road, setRoad] = useState("");
  const [flame, setFlame] = useState("");
  const [pulse, setPulse] = useState("");

  const [pathNodes, setPathNodes] = useState<string[]>(["N0"]);
  const [showPatrolIntel, setShowPatrolIntel] = useState(false);

  const [gold, setGold] = useState("");
  const [frankincense, setFrankincense] = useState("");
  const [myrrh, setMyrrh] = useState("");

  const currentNode = ESCAPE_NODES.find((n) => n.id === pathNodes[pathNodes.length - 1])!;

  const trailNodes = state.escapeState.pathLocked ? state.escapeState.pathNodes : pathNodes;
  const trailEnd = ESCAPE_NODES.find((n) => n.id === trailNodes[trailNodes.length - 1]) ?? currentNode;

  const beaconLit = state.escapeState.magiRerouted;
  const beaconSignal = beaconLit ? parseMagiSignal(state.escapeState.magiCode) : { flame, pulse };

  const provisions = { gold, frankincense, myrrh };
  const setProvision = { gold: setGold, frankincense: setFrankincense, myrrh: setMyrrh };

  const pushNode = (nid: string) => {
    sfx.play("click");
    const next = [...pathNodes, nid];
    setPathNodes(next);
    onPreviewPath(next);
  };

  const resetPath = () => {
    sfx.play("click");
    setPathNodes(["N0"]);
    onPreviewPath(["N0"]);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 border-b border-[#D89B2B]/40">
        {(
          [
            ["MAGI", "I. Magi", state.escapeState.magiRerouted],
            ["PATH", "II. Route", state.escapeState.pathLocked],
            ["SEAL", "III. Seal", state.escapeState.giftSealLocked]
          ] as const
        ).map(([id, label, done]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`flex flex-col items-center gap-0.5 border-x border-t py-2 font-mono text-[11px] font-bold transition ${
              tab === id
                ? "-mb-px border-[#D89B2B] border-b-[#070E1A] bg-[#0B1628] text-[#D89B2B]"
                : "border-transparent bg-[#060C16] text-[#DFCFAF]/80 hover:text-[#F3E8CE]"
            }`}
          >
            <UiActionIcon name={TAB_ICONS[id]} className="h-4 w-4 shrink-0" />
            <span>
              {done ? "✓ " : ""}
              {label}
            </span>
          </button>
        ))}
      </div>

      {tab === "MAGI" && (
        <div className="desk-plate space-y-3 p-3.5 text-xs">
          <div className="flex items-center justify-between border-b border-[#D89B2B]/20 pb-2">
            <h3 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#D89B2B]">
              Reroute the Scholars
            </h3>
            <button
              type="button"
              onClick={onOpenLocker}
              className="border border-[#D89B2B]/50 bg-[#060C16] px-2.5 py-1 font-mono text-[10px] font-bold uppercase text-[#D89B2B]"
            >
              Case File
            </button>
          </div>
          <p className="font-serif text-sm text-[#DFCFAF]">
            Choose the clear eastern pass matching Ledger B, select the flame colour for Ledger D&apos;s tampered gift
            (Gold = WHITE, Frankincense = AMBER, Myrrh = VIOLET), and enter its 2 seal digits.
          </p>
          <div className="overflow-hidden border border-[#D89B2B]/35 bg-[#060C16]">
            <RidgeBeaconSvg flame={beaconSignal.flame} pulse={beaconSignal.pulse} lit={beaconLit} />
          </div>
          {beaconLit ? (
            <div className="border border-[#D89B2B]/60 border-l-4 border-l-[#D89B2B] bg-[#060C16] p-3 text-center">
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D89B2B]">
                Caravan Diverted ✓
              </div>
              <div className="mt-1 font-mono text-base font-bold text-[#F3E8CE] tabular-nums">
                {state.escapeState.magiCode ?? "Signal Lit"}
              </div>
              <p className="mt-1 font-serif text-xs italic text-[#DFCFAF]">
                Eastern caravan turned onto the ridge road away from Jerusalem.
              </p>
            </div>
          ) : (
            <>
              <select
                value={road}
                onChange={(e) => setRoad(e.target.value)}
                className="w-full border border-[#D89B2B]/40 bg-[#060C16] p-2 font-mono text-[#F3E8CE]"
              >
                <option value="">-- Select Return Road --</option>
                {MAGI_ROADS.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.code} · {r.name} ({r.bearing}, {r.beacon}) — {r.status}
                  </option>
                ))}
              </select>
              <div role="group" aria-label="Flame colour" className="grid grid-cols-3 gap-2">
                {FLAME_OPTIONS.map((option) => {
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
                      className={`flex flex-col items-center border px-1 pb-1.5 pt-1 transition ${
                        selected
                          ? "border-[#D89B2B] bg-[#060C16] ring-1 ring-[#A62127]"
                          : "border-[#EFE3C8]/20 bg-[#0B1628] hover:border-[#D89B2B]/60"
                      }`}
                    >
                      <GiftChestIcon category={option.gift} className="h-9 w-9" />
                      <span className="flex items-center gap-1 font-mono text-[11px] font-bold text-[#F3E8CE]">
                        <span
                          className="inline-block h-2 w-2 rotate-45 border border-[#060C16]"
                          style={{ backgroundColor: option.swatch }}
                        />
                        {option.flame}
                      </span>
                      <span className="font-serif text-[11px] italic text-[#DFCFAF]">{option.gift}</span>
                    </button>
                  );
                })}
              </div>
              <label className="flex items-center justify-between gap-2 border border-[#D89B2B]/30 bg-[#060C16] px-2.5 py-1.5">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#D89B2B]">
                  Seal Digits
                </span>
                <input
                  value={pulse}
                  inputMode="numeric"
                  onChange={(e) => setPulse(e.target.value.replace(/[^0-9]/g, "").slice(0, 2))}
                  placeholder="2 digits"
                  className="w-24 border border-[#D89B2B]/40 bg-[#0B1628] p-2 text-center font-mono text-[#F3E8CE] tabular-nums"
                />
              </label>
              <button
                type="button"
                disabled={!road || !flame || !pulse}
                onClick={() => onSubmitMagi(road, `${flame}-${pulse}`)}
                className="brass-btn w-full py-2.5 font-display text-xs font-bold uppercase tracking-[0.14em] disabled:opacity-40"
              >
                Light Ridge Beacon
              </button>
            </>
          )}
        </div>
      )}

      {tab === "PATH" && (
        <div className="desk-plate space-y-3 p-3.5 text-xs">
          <div className="flex items-center justify-between border-b border-[#D89B2B]/20 pb-2">
            <h3 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#D89B2B]">
              Plot Route (N0 → N9)
            </h3>
            <button
              type="button"
              onClick={() => setShowPatrolIntel((v) => !v)}
              className="border border-[#A62127] bg-[#060C16] px-2.5 py-1 font-mono text-[10px] font-bold uppercase text-[#F3E8CE]"
            >
              {showPatrolIntel ? "Hide Patrols" : "Patrol Schedule"}
            </button>
          </div>
          <p className="font-serif text-sm text-[#DFCFAF]">
            Leave <code>N0</code> at your logged watch (Ledger C). Each stage adds one hour. Match your Folio Band
            (Ledger A) and cross outside garrison patrol hours.
          </p>

          {showPatrolIntel && (
            <div className="border border-[#D89B2B]/40 bg-[#060C16] p-2.5 text-[11px]">
              <div className="mb-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-[#D89B2B]">
                Garrison Patrol Schedule
              </div>
              <div className="space-y-1.5">
                {PATROL_SCHEDULE.map((p) => (
                  <div key={p.nodeId} className="border-b border-[#12213A] pb-1.5 last:border-b-0 last:pb-0">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-mono font-semibold text-[#F3E8CE]">
                        {p.nodeId} · {p.location}
                      </span>
                      <span className="shrink-0 whitespace-nowrap font-mono font-semibold text-red-300 tabular-nums">
                        {p.patrolHours}
                      </span>
                    </div>
                    <div className="mt-0.5 font-serif text-xs italic text-[#DFCFAF]">{p.note}</div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="border border-[#D89B2B]/30 bg-[#060C16] px-2 pb-1.5 pt-2">
            <MidnightTrailSvg hops={trailHops(trailNodes)} />
            <p className="mt-1 text-center font-mono text-[10px] text-[#D89B2B] tabular-nums">
              Plotted: {trailNodes.join(" → ")} ({trailEnd.hora})
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {currentNode.next.map((nid) => {
              const target = ESCAPE_NODES.find((x) => x.id === nid)!;
              return (
                <button
                  key={nid}
                  type="button"
                  disabled={state.escapeState.pathLocked}
                  onClick={() => pushNode(nid)}
                  className="border border-[#D89B2B]/50 bg-[#0B1628] px-3 py-2 text-left text-xs text-[#F3E8CE] hover:border-[#D89B2B]"
                >
                  <div className="font-mono font-bold text-[#D89B2B] tabular-nums">
                    {target.id} ({target.hora})
                  </div>
                  <div className="font-serif text-xs text-[#DFCFAF]">{target.name}</div>
                </button>
              );
            })}
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={resetPath}
              className="border border-[#EFE3C8]/30 px-3 py-2 font-mono text-[11px] uppercase text-[#DFCFAF]"
            >
              Reset
            </button>
            <button
              type="button"
              disabled={state.escapeState.pathLocked || pathNodes[pathNodes.length - 1] !== "N9"}
              onClick={() => onSubmitPath(pathNodes)}
              className="brass-btn flex-1 py-2 font-display text-xs font-bold uppercase tracking-[0.12em] disabled:opacity-40"
            >
              {state.escapeState.pathLocked ? "Route Locked ✓" : "Send Escape Route"}
            </button>
          </div>
        </div>
      )}

      {tab === "SEAL" && (
        <div className="desk-plate space-y-3 p-3.5 text-xs">
          <div className="flex items-center justify-between border-b border-[#D89B2B]/20 pb-2">
            <h3 className="font-display text-sm font-bold uppercase tracking-[0.06em] text-[#D89B2B]">
              Border Provision Seal
            </h3>
            <button
              type="button"
              onClick={onOpenLocker}
              className="border border-[#D89B2B]/50 bg-[#060C16] px-2.5 py-1 font-mono text-[10px] font-bold uppercase text-[#D89B2B]"
            >
              Case File
            </button>
          </div>
          <p className="font-serif text-sm text-[#DFCFAF]">
            Compute the three border figures from Ledger D&apos;s manifest: <strong>Gold</strong> = Total Net Gold minas;{" "}
            <strong>Frankincense</strong> = Tampered Chest Seal digits; <strong>Myrrh</strong> = Total Net Myrrh minas.
          </p>
          {state.escapeState.giftSealLocked ? (
            <div className="border border-[#D89B2B]/60 border-l-4 border-l-[#D89B2B] bg-[#060C16] p-3 text-center">
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D89B2B]">
                Provision Seal Cleared ✓
              </div>
              <div className="mt-1 font-mono text-base font-bold text-[#F3E8CE] tabular-nums">
                {state.escapeState.giftSealCode ?? "Verified"}
              </div>
              <p className="mt-1 font-serif text-xs italic text-[#DFCFAF]">
                Exile provisions reconciled for the border crossing into Egypt.
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2">
                {PROVISION_FIELDS.map((field) => {
                  const value = provisions[field.key];
                  const setValue = setProvision[field.key];
                  const step = (delta: number) => {
                    sfx.play("click");
                    setValue(stepAmount(value, delta));
                  };
                  return (
                    <div key={field.key} className="flex min-w-0 flex-col items-center border border-[#D89B2B]/30 bg-[#0B1628] p-1.5">
                      <GiftChestIcon category={field.category} className="h-9 w-9" />
                      <label htmlFor={`seal-${field.key}`} className="font-serif text-[11px] font-semibold text-[#D89B2B]">
                        {field.label}
                      </label>
                      <div className="mt-1 grid w-full grid-cols-[1.5rem_minmax(0,1fr)_1.5rem] items-stretch gap-1">
                        <button
                          type="button"
                          aria-label={`Decrease ${field.label}`}
                          onClick={() => step(-1)}
                          className="border border-[#D89B2B]/45 bg-[#12213A] font-mono text-sm font-bold text-[#F3E8CE] active:bg-[#D89B2B] active:text-[#070E1A]"
                        >
                          −
                        </button>
                        <input
                          id={`seal-${field.key}`}
                          type="number"
                          inputMode="numeric"
                          min={0}
                          value={value}
                          placeholder="?"
                          onChange={(e) => setValue(e.target.value)}
                          className="w-full min-w-0 border border-[#D89B2B]/40 bg-[#060C16] px-0 py-2 text-center font-mono text-base text-[#F3E8CE] tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                        />
                        <button
                          type="button"
                          aria-label={`Increase ${field.label}`}
                          onClick={() => step(1)}
                          className="border border-[#D89B2B]/45 bg-[#12213A] font-mono text-sm font-bold text-[#F3E8CE] active:bg-[#D89B2B] active:text-[#070E1A]"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
              <button
                type="button"
                disabled={!gold || !frankincense || !myrrh}
                onClick={() => onSubmitGiftSeal(Number(gold), Number(frankincense), Number(myrrh))}
                className="brass-btn w-full py-2.5 font-display text-xs font-bold uppercase tracking-[0.14em] disabled:opacity-40"
              >
                Open Border Crossing
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
};
