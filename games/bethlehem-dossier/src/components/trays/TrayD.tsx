import { FoldMark } from "./LampFold";
import { Folio, Leaf, TurnTo } from "../Folio";
import React, { useRef, useState } from "react";
import type { Casebook } from "../../../shared/casebook";
import type { PinnedFinding } from "../../../shared/types";
import { PinNote, type LedgerDesk } from "../SharedTableNotes";
import { usePencilMarks } from "./Notebook";
import { LedgerEntry, Receipt } from "./LedgerEntry";
import { sfx } from "../../lib/sfx";
import { porterFor } from "../../lib/porters";
import { UiActionIcon, GiftChestIcon } from "../art/PhoneAssets";

interface Props {
  desk?: LedgerDesk;
  book: Casebook;
  scales?: { id: string; gross: number }[];
  readOnly: boolean;
  solved: boolean;
  finding?: PinnedFinding;
  guidedMode: boolean;
  showMargins: boolean;
  onPin: (code: string, evidence: number) => void;
}

/* ── 3-tap fracturing wax seal ───────────────────────────────────────────
 * Drawn around (0, 0). Each tap adds a crack and loose shards, and the
 * seal jolts once (the jolt group is re-keyed by stage so it replays).
 */
const SEAL_DRIP =
  "0,-42 10,-36 22,-37 28,-26 38,-18 34,-5 39,8 28,17 24,29 11,28 0,35 -11,28 -24,29 -28,17 -39,8 -34,-5 -38,-18 -28,-26 -22,-37 -10,-36";

function octagon(radius: number) {
  return Array.from({ length: 8 }, (_, i) => {
    const rad = ((i * 45 + 22.5) * Math.PI) / 180;
    return `${(radius * Math.cos(rad)).toFixed(2)},${(radius * Math.sin(rad)).toFixed(2)}`;
  }).join(" ");
}

const SEAL_DISC = octagon(27);
const SEAL_BOSS = octagon(21);
const SEAL_EMBLEM = Array.from({ length: 16 }, (_, i) => {
  const radius = i % 2 === 0 ? 12 : 4.6;
  const rad = ((i * 22.5 - 90) * Math.PI) / 180;
  return `${(radius * Math.cos(rad)).toFixed(2)},${(radius * Math.sin(rad)).toFixed(2)}`;
}).join(" ");

const SEAL_CRACKS = [
  { path: "M -26 -12 L -14 -6 L -10 4 L -2 2 L 0 14 L -6 27", shards: ["-34,22 -28,18 -30,28", "-22,34 -17,29 -15,36"] },
  { path: "M 24 -18 L 12 -8 L 14 2 L 4 6 L 10 16 L 6 27", shards: ["30,24 37,20 35,30", "18,36 23,31 26,38"] }
];

const WaxSeal: React.FC<{ stage: number }> = ({ stage }) => (
  <svg viewBox="-48 -48 96 96" className="h-[88px] w-[88px]" aria-hidden="true">
    <g key={stage} className={stage > 0 ? "anim-jolt" : undefined}>
      <polygon points={SEAL_DRIP} fill="#7E191E" stroke="#0B1628" strokeWidth="2" strokeLinejoin="round" />
      <polygon points={SEAL_DISC} fill="#B8282E" stroke="#0B1628" strokeWidth="1.5" />
      {/* Lit upper-left bevel of the raised rim */}
      <polygon points="-24.9,-10.3 -10.3,-24.9 10.3,-24.9 7.9,-19.4 -7.9,-19.4 -19.4,-7.9" fill="#D4454B" opacity="0.7" />
      <polygon points={SEAL_BOSS} fill="#A3232A" stroke="#7E191E" strokeWidth="1.5" />
      <polygon points={SEAL_EMBLEM} fill="#E5A024" stroke="#0B1628" strokeWidth="0.8" />
      <circle r="2.4" fill="#7E191E" />

      {SEAL_CRACKS.slice(0, stage).map((crack, i) => (
        <g key={i}>
          <path d={crack.path} fill="none" stroke="#060D18" strokeWidth="2.6" strokeLinejoin="miter" strokeLinecap="square" />
          <path d={crack.path} fill="none" stroke="#F4E7CE" strokeOpacity="0.55" strokeWidth="0.6" transform="translate(0.9, -0.9)" />
          {crack.shards.map((pts) => (
            <polygon key={pts} points={pts} fill="#B8282E" stroke="#0B1628" strokeWidth="0.8" />
          ))}
        </g>
      ))}
    </g>
  </svg>
);

/* ── Two-pan brass balance scale ─────────────────────────────────────────
 * The beam rotates about the pivot. The pans do not rotate: each one is
 * translated to the end of the beam so it always hangs plumb.
 */
const PIVOT = { x: 140, y: 46 };
const ARM_LENGTH = 92;
const HANG_DEPTH = 46;
const SPRING_EASE = "cubic-bezier(0.34, 1.56, 0.64, 1)";
const SCALE_MOTION = `transform 420ms ${SPRING_EASE}`;

/** Counterweight steps in minas. Players add and remove weights until the beam levels. */
const COUNTERWEIGHT_STEPS = [1, 2, 5, 10, -1, -2, -5, -10];

const INDEX_TICKS = [-30, -20, -10, 0, 10, 20, 30].map((deg) => {
  const rad = ((deg - 90) * Math.PI) / 180;
  const outer = 28;
  const inner = deg === 0 ? 21 : 24;
  return { deg, x1: inner * Math.cos(rad), y1: inner * Math.sin(rad), x2: outer * Math.cos(rad), y2: outer * Math.sin(rad) };
});

const PanHanger: React.FC<{ x: number; y: number; children?: React.ReactNode }> = ({ x, y, children }) => (
  <g style={{ transform: `translate(${x}px, ${y}px)`, transition: SCALE_MOTION }}>
    <g stroke="#E5A024" strokeWidth="1.2">
      <line x1="0" y1="0" x2="-22" y2={HANG_DEPTH} />
      <line x1="0" y1="0" x2="22" y2={HANG_DEPTH} />
    </g>
    <circle r="2.6" fill="#060D18" stroke="#F7C65E" strokeWidth="1.2" />
    <path d={`M -26 ${HANG_DEPTH} L 26 ${HANG_DEPTH} L 18 ${HANG_DEPTH + 8} L -18 ${HANG_DEPTH + 8} Z`} fill="#E5A024" stroke="#060D18" strokeWidth="1" />
    <line x1="-26" y1={HANG_DEPTH} x2="26" y2={HANG_DEPTH} stroke="#F7C65E" strokeWidth="1.4" />
    {children}
  </g>
);

const BalanceScale: React.FC<{
  chestLabel: string;
  counterWeight: number;
  beamAngle: number;
  weightBlocks: number;
  isBalanced: boolean;
}> = ({ chestLabel, counterWeight, beamAngle, weightBlocks, isBalanced }) => {
  const rad = (beamAngle * Math.PI) / 180;
  const leftEnd = { x: PIVOT.x - ARM_LENGTH * Math.cos(rad), y: PIVOT.y - ARM_LENGTH * Math.sin(rad) };
  const rightEnd = { x: PIVOT.x + ARM_LENGTH * Math.cos(rad), y: PIVOT.y + ARM_LENGTH * Math.sin(rad) };

  return (
    <svg viewBox="0 0 280 150" className="mx-auto mt-2 h-36 w-full max-w-xs" aria-hidden="true">
      <defs>
        <radialGradient id="scale-balance-glow">
          <stop offset="0%" stopColor="#F7C65E" stopOpacity="0.55" />
          <stop offset="100%" stopColor="#E5A024" stopOpacity="0" />
        </radialGradient>
      </defs>

      {isBalanced && (
        <g transform={`translate(${PIVOT.x}, ${PIVOT.y + 20})`}>
          <g className="anim-lantern">
            <ellipse rx="120" ry="62" fill="url(#scale-balance-glow)" />
          </g>
        </g>
      )}

      {/* Stepped plinth and fluted pillar */}
      <polygon points="84,146 196,146 186,137 94,137" fill="#12213A" stroke="#E5A024" strokeWidth="1.2" />
      <polygon points="98,137 182,137 174,129 106,129" fill="#0B1628" stroke="#E5A024" strokeWidth="1.2" />
      <rect x="134" y={PIVOT.y + 6} width="12" height={129 - PIVOT.y - 6} fill="#E5A024" />
      <rect x="140" y={PIVOT.y + 6} width="6" height={129 - PIVOT.y - 6} fill="#B07A16" />
      <line x1="137.5" y1={PIVOT.y + 12} x2="137.5" y2="124" stroke="#F7C65E" strokeWidth="0.8" />

      {/* Fixed index arc above the pivot */}
      <g transform={`translate(${PIVOT.x}, ${PIVOT.y})`}>
        <path d="M -14 -24.2 A 28 28 0 0 1 14 -24.2" fill="none" stroke="#E5A024" strokeOpacity="0.6" strokeWidth="1" />
        {INDEX_TICKS.map((t) => (
          <line
            key={t.deg}
            x1={t.x1}
            y1={t.y1}
            x2={t.x2}
            y2={t.y2}
            stroke={t.deg === 0 ? (isBalanced ? "#F7C65E" : "#B8282E") : "#E5A024"}
            strokeWidth={t.deg === 0 ? 1.8 : 0.9}
          />
        ))}
      </g>

      {/* Beam and pointer needle rotate together about the pivot */}
      <g transform={`translate(${PIVOT.x}, ${PIVOT.y})`}>
        <g style={{ transform: `rotate(${beamAngle}deg)`, transformBox: "view-box", transformOrigin: "0px 0px", transition: SCALE_MOTION }}>
          <polygon
            points={`${-ARM_LENGTH - 3},-1.6 -12,-4.2 12,-4.2 ${ARM_LENGTH + 3},-1.6 ${ARM_LENGTH + 3},1.6 12,4.2 -12,4.2 ${-ARM_LENGTH - 3},1.6`}
            fill="#F4E7CE"
            stroke="#060D18"
            strokeWidth="0.8"
          />
          <line x1="0" y1="0" x2="0" y2="-22" stroke="#F4E7CE" strokeWidth="1.6" />
          <polygon points="0,-26 -2.6,-20 2.6,-20" fill={isBalanced ? "#F7C65E" : "#B8282E"} />
        </g>
      </g>

      {/* Knife-edge fulcrum and pivot cap */}
      <polygon points={`${PIVOT.x},${PIVOT.y - 1} ${PIVOT.x - 8},${PIVOT.y + 10} ${PIVOT.x + 8},${PIVOT.y + 10}`} fill="#E5A024" stroke="#060D18" strokeWidth="1" />
      <circle cx={PIVOT.x} cy={PIVOT.y} r="4.6" fill="#F4E7CE" stroke="#B8282E" strokeWidth="2" />

      {/* Left pan: the chest under inspection */}
      <PanHanger x={leftEnd.x} y={leftEnd.y}>
        <g transform={`translate(0, ${HANG_DEPTH})`}>
          <rect x="-15" y="-21" width="30" height="21" fill="#B8282E" stroke="#060D18" strokeWidth="1" />
          <rect x="-15" y="-21" width="30" height="6" fill="#7E191E" stroke="#060D18" strokeWidth="1" />
          <rect x="-10" y="-21" width="3" height="21" fill="#E5A024" opacity="0.85" />
          <rect x="7" y="-21" width="3" height="21" fill="#E5A024" opacity="0.85" />
          <text y="-4.5" textAnchor="middle" fill="#F4E7CE" fontSize="7" fontWeight="bold" fontFamily="monospace">
            {chestLabel}
          </text>
        </g>
      </PanHanger>

      {/* Right pan: stacked brass counterweight blocks */}
      <PanHanger x={rightEnd.x} y={rightEnd.y}>
        {Array.from({ length: weightBlocks }).map((_, i) => {
          const top = HANG_DEPTH - 5.5 * (i + 1);
          const halfWidth = 13 - i * 1.2;
          return (
            <g key={i}>
              <polygon
                points={`${-halfWidth},${top + 5} ${halfWidth},${top + 5} ${halfWidth - 1.5},${top} ${-halfWidth + 1.5},${top}`}
                fill={i % 2 === 0 ? "#F4E7CE" : "#DFCFAF"}
                stroke="#060D18"
                strokeWidth="0.8"
              />
              <line x1={-halfWidth + 2} y1={top + 1.2} x2={halfWidth - 2} y2={top + 1.2} stroke="#F7C65E" strokeWidth="0.6" />
            </g>
          );
        })}
        <text y={HANG_DEPTH + 20} textAnchor="middle" fill="#F7C65E" fontSize="11" fontWeight="bold" fontFamily="monospace">
          {counterWeight}m
        </text>
      </PanHanger>
    </svg>
  );
};

export function SilverTariff({ book, guidedMode, desk }: Pick<Props, "book" | "guidedMode" | "desk">) {
  return (
    <div className="desk-plate p-4 font-serif">
      <h3 className="text-xl font-bold leading-tight">Official tariff <span className="text-base font-normal italic text-[#d6b474]"> · 4 BC</span></h3>
      <p className="mt-2 text-base leading-snug text-[#f3e8ce]">
        <strong>1 Tyrian shekel = {book.rate} Roman denarii.</strong>
      </p>
      {guidedMode && <p className="mt-1 text-[15px] italic text-[#dec59c]">Pass the tariff to Ledger A.</p>}
      <PinNote desk={desk} note="tariff" />
    </div>
  );
}

function ShareWeight({ desk, chest, small }: { desk: LedgerDesk; chest: Casebook["chests"][number]; small?: boolean }) {
  const recorded = desk.work?.measured[chest.id];
  if (recorded === undefined) return null;
  const saved = desk.work?.weighings?.[chest.id];
  return (
    <button type="button" className="table-pin pb-1 text-[#edca88]"
      data-share-weight={chest.id} disabled={!!saved}
      aria-label={small ? (saved ? "Pinned " + chest.seal + " by " + saved.by : "Pin weighing for " + chest.seal) : undefined}
      onClick={() => desk.send({ type: "TABLE_SHARE_WEIGHT", chest: chest.id })}>
      <UiActionIcon name={saved ? "verifiedStamp" : "pinTack"} className="size-5 shrink-0" />
      <span>{small ? (saved ? "Pinned" : "Pin") : saved ? <>{chest.seal} · {recorded}m pinned by <bdi>{saved.by}</bdi></>
        : <>Pin weighing · {chest.seal} · {recorded}m</>}</span>
    </button>
  );
}

export const TrayD: React.FC<Props> = ({ desk, book, scales, readOnly, solved, finding, guidedMode, showMargins, onPin }) => {
  const [peelStage, setPeelStage] = useState(0);
  const [weighedId, setWeighedId] = useState<string | null>(null);
  const [weights, setCounterWeight] = useState(0);
  const [localMeasurements, setLocalMeasurements] = useState<Record<string, number>>({});
  // Shared readings only enter the manifest when the host has accepted
  // the balance. Rebalancing after a failed request must send it again.
  const hasManifest = !desk || desk.hasPage;
  const operator = !!desk && !desk.hasPage;
  // A paired clerk can pin a complete weighing without first sending a
  // separate reading. Keep those chests checked when the scales move.
  const sent = new Map<string, { evidence: number; by: string; fromManifest?: boolean }>();
  for (const slip of Object.values(desk?.work?.weighings ?? {})) {
    sent.set(slip.id, { evidence: slip.gross, by: slip.by, fromManifest: true });
  }
  for (const reading of desk?.work?.readings ?? []) {
    if (reading.tray === "D" && reading.chest) sent.set(reading.chest, reading);
  }
  const measuredGross = (id: string) => operator ? sent.get(id)?.evidence
    : desk ? desk.work?.measured[id] : localMeasurements[id];
  const { selected: selectedSeal, choose } = usePencilMarks("D");

  const pans = useRef<HTMLDivElement>(null);
  const chestButtons = useRef(new Map<string, HTMLButtonElement>());
  const editable = !readOnly && !solved && hasManifest;
  // Filing D settles the escort seal. A clerk may still gather evidence
  // for the separate appeal while the other ledgers are open.
  const canWeigh = desk ? desk.hasTool && !readOnly : editable;
  const recordedChest = book.chests.find(c => c.seal === finding?.code);
  const recordedGross = finding?.evidence ?? recordedChest?.gross;
  // A separate instrument receives the balance for each chest, never the
  // escort seals or the intercepted memo from a colleague's manifest.
  const activeChest = canWeigh ? book.chests.find(c => c.id === weighedId) : recordedChest;
  const expectedWeight = operator ? scales?.find(c => c.id === weighedId)?.gross : activeChest?.gross;
  const signed = activeChest && sent.get(activeChest.id);
  const counterWeight = canWeigh ? weights : recordedGross ?? weights;

  const selectedChest = book.chests.find(c => c.seal === selectedSeal);
  const selectedGross = selectedChest && (!desk || desk.paired || sent.has(selectedChest.id))
    ? measuredGross(selectedChest.id) ?? null : null;

  const selectChest = (id: string) => {
    sfx.play("chest");
    setWeighedId(id);
    setCounterWeight(measuredGross(id) ?? 0);
    requestAnimationFrame(() => pans.current?.focus({ preventScroll: true }));
  };
  function closeScale() {
    if (!weighedId) return;
    setWeighedId(null);
    requestAnimationFrame(() => chestButtons.current.get(weighedId)?.focus({ preventScroll: true }));
  }
  const applyCounter = (nextWeight: number) => {
    if (!activeChest) return;
    setCounterWeight(nextWeight);
    if (nextWeight === expectedWeight) {
      sfx.play("balance");
      if (!desk) setLocalMeasurements(prev => ({ ...prev, [activeChest.id]: nextWeight }));
      else if (desk.paired && measuredGross(activeChest.id) !== nextWeight) {
        desk.send({ type: "TABLE_WEIGH", chest: activeChest.id, weight: nextWeight });
      }
    } else {
      sfx.play("weight");
    }
  };

  const isBalanced = expectedWeight === counterWeight;
  const diff = expectedWeight === undefined ? 0 : expectedWeight - counterWeight;
  const beamAngle = activeChest ? Math.max(-14, Math.min(14, -diff * 1.4)) : 0;
  const weightBlocks = Math.min(6, Math.max(0, Math.ceil(counterWeight / 4)));

  return (
    <Folio name="Caravan" hand={desk?.active} start={desk?.active === "scales" ? "chests" : "memo"}>
      {hasManifest && (
        <Leaf id="memo" title="Memo">
          <article className="folio-sheet palace-memo">
            <h3 className="text-xl font-bold leading-tight text-[#812d25]">Intercepted palace memo</h3>
            {peelStage < 3 && !solved ? (
              <div className="mt-3 text-center">
                <button
                  type="button"
                  aria-label="Crack Wax Seal"
                  disabled={readOnly && !desk}
                  onClick={() => {
                    sfx.play("crack");
                    setPeelStage((s) => Math.min(3, s + 1));
                  }}
                  className="flex w-full touch-manipulation items-center justify-center gap-3 text-left text-[#812d25] transition-transform enabled:active:scale-95"
                >
                  <WaxSeal stage={peelStage} />
                  <span>
                    <span className="block text-lg font-bold leading-tight">Crack wax seal</span>
                    <span className="block text-[15px] italic tabular-nums">{peelStage} of 3 fractures</span>
                  </span>
                </button>
                {guidedMode && <p className="mt-2 text-[15px] italic text-[#693929]">Ledger C holds the customs tare rule.</p>}
              </div>
            ) : !guidedMode ? (
              <>
                <p className="mt-2 text-base italic leading-snug">
                  “I hid a lead plate under the floor of one chest. Two minas of lead, and the gold went untouched.
                  Bring me the escort seal before the porters leave.”
                </p>
                {showMargins && (
                  <p className="case-mark"><FoldMark mark="customs" label="Knot mark" />“Customs knows the weight of cedar.”</p>
                )}
              </>
            ) : (
              <p className="mt-2 text-base italic leading-snug">
                &quot;Our informant slipped a <strong>2-mina lead tracking plate</strong> into the false bottom of{" "}
                <strong>one non-Gold chest</strong>. Subtract the listed net weight from the gross. Compare that difference with the
                customs tare in Ledger C and log the suspect chest’s <strong>escort seal</strong>.&quot;
              </p>
            )}
            <TurnTo page="chests">Inspect the chests</TurnTo>
          </article>
        </Leaf>
      )}
      <Leaf id="chests" title={activeChest && canWeigh ? "Scales" : "Chests"}>
        {activeChest && canWeigh ? (
          <div ref={pans} role="group" aria-label={`Balance for ${activeChest.id}`} tabIndex={-1} className="scale-pans">
            <div className="chest-switch">
              {book.chests.map((chest, i) => (
                <button key={chest.id} type="button" aria-pressed={chest.id === activeChest.id}
                  aria-label={"Weigh " + chest.id} onClick={() => selectChest(chest.id)}>
                  <GiftChestIcon category={chest.category} className="size-6" />{i + 1}
                </button>
              ))}
            </div>
            <div className="balance-head">
              <button type="button" onClick={closeScale} aria-label="All chests">← List</button>
              <div>
                <h3>{activeChest.gift}</h3>
              <p
                role="status"
                className={`text-base tabular-nums ${isBalanced ? "font-bold text-[#edca88]" : "italic text-[#dfcfb2]"}`}
              >
                {isBalanced
                  ? `Balanced · ${counterWeight}m` + (operator ? "" : ` · Tare ${counterWeight - activeChest.net}m`)
                  : `${counterWeight}m · ${diff > 0 ? "Add weight" : "Remove weight"}`}
              </p>
              </div>
              <button type="button" disabled={counterWeight === 0} onClick={() => applyCounter(0)}
                aria-label="Reset weights">Reset</button>
            </div>
            <BalanceScale
              chestLabel={activeChest.id.replace("CHEST-", "C-")}
              counterWeight={counterWeight}
              beamAngle={beamAngle}
              weightBlocks={weightBlocks}
              isBalanced={isBalanced}
            />
            <div className="weight-buttons">
              {COUNTERWEIGHT_STEPS.map((w) => (
                <button
                  key={w}
                  type="button"
                  disabled={counterWeight + w < 0 || counterWeight + w > 40}
                  onClick={() => applyCounter(counterWeight + w)}
                  className={w < 0 ? "desk-key tabular-nums" : "brass-btn tabular-nums"}
                >
                  {w < 0 ? `−${Math.abs(w)}m` : `+${w}m`}
                </button>
              ))}
            </div>
            {desk && (
              <div className="balance-action">
                {operator ? (
                  <button type="button" className="table-pin text-[#edca88]" data-send-weight={activeChest.id}
                    disabled={!isBalanced || !!signed}
                    onClick={() => desk.send({ type: "TABLE_READING", tray: "D", chest: activeChest.id, evidence: counterWeight })}>
                    <UiActionIcon name={signed ? "verifiedStamp" : "pinTack"} className="size-5 shrink-0" />
                    {signed ? <span>{signed.evidence}m sent by <bdi>{signed.by}</bdi></span>
                      : isBalanced ? `Send ${counterWeight}m to the table` : "Level the pans to send a weight"}
                  </button>
                ) : measuredGross(activeChest.id) !== undefined ? <ShareWeight desk={desk} chest={activeChest} />
                  : <p>Level the pans to record the weight.</p>}
              </div>
            )}
          </div>
        ) : (
          <section className="chest-room">
            <h3>{canWeigh ? "Choose a chest to weigh" : "Caravan chests"}</h3>
            <div className="chest-grid">
              {book.chests.map(c => {
                const known = c.id === recordedChest?.id ? recordedGross : readOnly && !desk ? undefined : measuredGross(c.id);
                return (
                  <div key={c.id} className="load-slip">
                    <button type="button" className="load-pick" disabled={!canWeigh}
                      ref={button => { if (button) chestButtons.current.set(c.id, button); else chestButtons.current.delete(c.id); }}
                      aria-label={canWeigh ? "Weigh " + c.id : c.id} aria-describedby={"manifest-" + c.id}
                      onClick={() => selectChest(c.id)}>
                      <span className="chest-number">
                        <GiftChestIcon category={c.category} className="shrink-0" />
                        {c.id.replace("CHEST-", "")}
                      </span>
                      <span id={"manifest-" + c.id} className="chest-caption">
                        <strong>{c.gift}{desk && <em> · {porterFor(c.id)}</em>}</strong>
                        {hasManifest && <span>{c.seal} · Net {c.net}m{known !== undefined && " · Gross " + known + "m"}</span>}
                        {!hasManifest && known !== undefined && <span>Gross {known}m</span>}
                      </span>
                      {canWeigh && <i aria-hidden="true">›</i>}
                    </button>
                    {desk?.hasPage && !canWeigh && <ShareWeight desk={desk} chest={c} small />}
                  </div>
                );
              })}
            </div>
            <p className="chest-advice">{!guidedMode
              ? operator ? "Level both pans. Pin a weight to share it." : "Net · goods alone. Gross · full chest."
              : operator
              ? "Send the weights to the manifest reader."
              : !canWeigh && desk ? "Compare net and gross weights."
              : desk && !desk.work?.appeal ? "Pin two weights for the porter."
              : "Tare = gross weight − net weight."}</p>
          </section>
        )}
      </Leaf>
      {!desk && <Leaf id="tariff" title="Tariff"><SilverTariff book={book} guidedMode={guidedMode} /></Leaf>}
      {hasManifest && (finding || !readOnly) && (
        <Leaf id="file" title={finding ? "Filed" : "File"} alert={desk?.work?.readings?.some(r => r.tray === "D") && !selectedSeal}>
          {finding ? <Receipt finding={finding} /> : (
            <>
              <LedgerEntry
                label="Escort seal"
                code={selectedSeal}
                onSelect={choose}
                evidence={selectedGross}
                reading={selectedGross !== null ? `Recorded gross · ${selectedGross} minas`
                  : desk && !desk.hasTool ? guidedMode ? "Use a signed weight or pin a saved weighing in Chests." : "A recorded gross weight is missing."
                  : selectedChest ? `Balance ${selectedChest.id} to record its gross weight.`
                  : "Choose the seal of a chest you have balanced."}
                candidates={book.chests.map(c => ({ code: c.seal, detail: c.id }))}
                onPin={onPin}
              />
            </>
          )}
        </Leaf>
      )}
    </Folio>
  );
};
