import { Folio, Leaf, Register, TurnTo } from "../Folio";
import { GateEtching } from "../art/Packet";
import React, { useRef, useState } from "react";
import type { Casebook } from "../../../shared/casebook";
import type { PinnedFinding } from "../../../shared/types";
import { PinNote, type LedgerDesk } from "../SharedTableNotes";
import { usePencilMarks } from "./Notebook";
import { LedgerEntry, Receipt } from "./LedgerEntry";
import { HourDial, HORAE } from "./HourDial";
import { LampFold, FoldMark } from "./LampFold";
import { ShareReading, SignedReadings } from "./SignedReadings";
import { sfx } from "../../lib/sfx";
import { AnimatedFlameBadge, StallAnimalIcon, StallBeddingIcon, StallLampIcon } from "../art/RisoIcons";

interface Props {
  desk?: LedgerDesk;
  book: Casebook;
  readOnly: boolean;
  solved: boolean;
  finding?: PinnedFinding;
  guidedMode: boolean;
  onPin: (code: string, evidence: number) => void;
}

const FLASH_TIMES = [
  "Exactly two hours past the start of our watch",
  "Exactly one hour past the start of our watch",
  "Right at the start of our watch"
] as const;

/**
 * Stone arch over each cave-stall card: limestone voussoirs around a dark
 * cave mouth, with a crimson keystone. The drawing is identical on every
 * card, so it frames the evidence without hinting at the answer.
 */
const ARCH_SPAN = { left: 8, right: 112, springY: 28 };
const ARCH_RADIUS_X = 52;
const ARCH_RADIUS_Y = 20;
const ARCH_RING = 5;
const ARCH_STONE_COUNT = 9;

const archJoints = Array.from({ length: ARCH_STONE_COUNT + 1 }, (_, i) => {
  const t = Math.PI - (Math.PI / ARCH_STONE_COUNT) * i;
  const cx = (ARCH_SPAN.left + ARCH_SPAN.right) / 2;
  return {
    x1: cx + ARCH_RADIUS_X * Math.cos(t),
    y1: ARCH_SPAN.springY - ARCH_RADIUS_Y * Math.sin(t),
    x2: cx + (ARCH_RADIUS_X + ARCH_RING) * Math.cos(t),
    y2: ARCH_SPAN.springY - (ARCH_RADIUS_Y + ARCH_RING) * Math.sin(t)
  };
});

const StallArch: React.FC = () => {
  const cx = (ARCH_SPAN.left + ARCH_SPAN.right) / 2;
  const innerArc = `M ${cx - ARCH_RADIUS_X} ${ARCH_SPAN.springY} A ${ARCH_RADIUS_X} ${ARCH_RADIUS_Y} 0 0 1 ${cx + ARCH_RADIUS_X} ${ARCH_SPAN.springY}`;
  const outerRx = ARCH_RADIUS_X + ARCH_RING;
  const outerRy = ARCH_RADIUS_Y + ARCH_RING;
  return (
    <svg viewBox="0 0 120 30" className="mb-1 block h-auto w-full" aria-hidden="true">
      {/* Cave mouth */}
      <path d={`${innerArc} Z`} fill="#0B1628" />
      <path d={`M ${cx - 30} ${ARCH_SPAN.springY} Q ${cx} ${ARCH_SPAN.springY - 13} ${cx + 30} ${ARCH_SPAN.springY} Z`} fill="#12213A" />
      {/* Voussoir ring */}
      <path
        d={`M ${cx - outerRx} ${ARCH_SPAN.springY} A ${outerRx} ${outerRy} 0 0 1 ${cx + outerRx} ${ARCH_SPAN.springY} L ${cx + ARCH_RADIUS_X} ${ARCH_SPAN.springY} A ${ARCH_RADIUS_X} ${ARCH_RADIUS_Y} 0 0 0 ${cx - ARCH_RADIUS_X} ${ARCH_SPAN.springY} Z`}
        fill="#DFCFAF"
        stroke="#0B1628"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <g stroke="#0B1628" strokeOpacity="0.55" strokeWidth="0.7">
        {archJoints.map((j, i) => (
          <line key={i} x1={j.x1} y1={j.y1} x2={j.x2} y2={j.y2} />
        ))}
      </g>
      <polygon
        points={`${cx - 3.4},${ARCH_SPAN.springY - outerRy - 1.2} ${cx + 3.4},${ARCH_SPAN.springY - outerRy - 1.2} ${cx + 2.4},${ARCH_SPAN.springY - ARCH_RADIUS_Y + 0.4} ${cx - 2.4},${ARCH_SPAN.springY - ARCH_RADIUS_Y + 0.4}`}
        fill="#B8282E"
        stroke="#0B1628"
        strokeWidth="0.8"
      />
      {/* Ground line */}
      <line x1={ARCH_SPAN.left - 6} y1={ARCH_SPAN.springY + 0.5} x2={ARCH_SPAN.right + 6} y2={ARCH_SPAN.springY + 0.5} stroke="#0B1628" strokeWidth="1.2" />
    </svg>
  );
};

export function WitnessAccount({ book, desk }: Pick<Props, "book" | "desk">) {
  return (
    <>
      <h3 className="text-xl font-bold leading-tight text-[#812d25]">
        Shepherd Amos’s testimony
      </h3>
      <p className="mt-2 text-base italic leading-snug">
        &quot;We kept watch on the east ridge during the <strong>Middle Watch (Watch 2)</strong>.{" "}
        <strong>{FLASH_TIMES[book.edition]}</strong>, a flash lit the ridge over Zone S. We hurried to the South Gate,
        arriving <strong>one Roman hour later</strong>, and followed the <strong>olive-oil lantern</strong> carrier to the stall
        with <strong>barley straw</strong> and an <strong>unbranded grey donkey</strong>.&quot;
      </p>

      <PinNote desk={desk} note="witness" />
    </>
  );
}

export const TrayC: React.FC<Props> = ({ desk, book, readOnly, solved, finding, guidedMode, onPin }) => {
  const [lampPinned, setLampPinned] = useState(false);
  const [lampPos, setLampPos] = useState<{ x: number; y: number } | null>(null);
  const { selected, crossed, strike, choose } = usePencilMarks("C");
  const [markedHora, setMarkedHora] = useState<number | null>(desk?.work?.hour ?? null);
  const marginRef = useRef<HTMLDivElement | null>(null);
  const editable = !readOnly && !solved;
  const hasLog = !desk || desk.hasPage;
  const hasLamp = !desk || desk.hasTool;
  const flash = desk?.work?.flash;
  const [signed, setSigned] = useState<number | null>(null);
  // The log can cite a published reading after the lamp changes hands.
  // A private mark can only travel with a submission from a paired desk.
  const evidence = signed ?? (!desk || (desk.paired && desk.work?.hour === markedHora) ? markedHora : null);
  const recorded = book.gates.find(row => row.id === finding?.code);
  const selectedHour = finding?.evidence ?? (recorded
    ? HORAE.findIndex(h => recorded.hour === `Hora ${h}`) + 1
    : editable ? signed ?? markedHora : null);

  const handleLampMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lampPinned || !marginRef.current) return;
    const rect = marginRef.current.getBoundingClientRect();
    setLampPos({
      x: Math.max(0, Math.min(rect.width, e.clientX - rect.left)),
      y: Math.max(0, Math.min(rect.height, e.clientY - rect.top))
    });
  };

  return (
    <Folio name="South gate" hand={desk?.active} start={desk?.active === "lamp" ? "fold" : "witness"}>
      <Leaf id="witness" title={desk ? "Clue" : "Amos"}>
        <article className="folio-sheet gate-witness">
          <GateEtching />
          {desk ? (
            <>
              <h3 className="text-xl font-bold leading-tight text-[#812d25]">{hasLog ? "South Gate register" : "The lamp keeper’s tally"}</h3>
              <p className="mt-2 text-base leading-snug">
                {hasLog ? "Find the stall the shepherds visited after the flash. Record when they reached the gate."
                  : guidedMode ? "The shepherds hurried to the gate after the flash. Send their arrival hour to the clerk with the gate log."
                  : "Our tally records the arrival, though the flame was seen earlier."}
                {!solved && guidedMode && <em className="text-[#693929]"> Read Amos’s account and Night watches in Loose slips.</em>}
              </p>
              {flash && <p className="mt-2 border-l-2 border-[#812d25] pl-2 text-base leading-snug [overflow-wrap:anywhere]">
                <strong>Flash · Hora {HORAE[flash.hour - 1]}</strong> · <bdi>{flash.by}</bdi><br />
                Amos walked another hour to the gate.
              </p>}
            </>
          ) : <WitnessAccount book={book} />}
          <TurnTo page={hasLamp ? "hour" : "stalls"}>{hasLamp ? "Mark the arrival" : "Compare the stalls"}</TurnTo>
        </article>
      </Leaf>
      <Leaf id="fold" title={hasLamp ? "Lamp" : "Marks"}>
        {desk ? <LampFold desk={desk} guidedMode={guidedMode} /> : (
          <div className="desk-plate p-3.5 text-[#EFE3C8]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-xl font-bold leading-tight">
                <AnimatedFlameBadge />
                Faded ink
              </h3>
              <button
                type="button"
                onClick={() => {
                  sfx.play("click");
                  setLampPos(null);
                  setLampPinned((v) => !v);
                }}
                aria-pressed={lampPinned}
                aria-label={lampPinned ? "Dim Lamp" : "Pin Lamp Open"}
                className="brass-btn min-h-11 px-2.5 py-1"
              >
                {lampPinned ? "Dim lamp" : "Pin lamp open"}
              </button>
            </div>

            <div
              ref={marginRef}
              onPointerDown={handleLampMove}
              onPointerMove={handleLampMove}
              onPointerLeave={event => {
                if (event.pointerType === "mouse") setLampPos(null);
              }}
              onPointerCancel={() => setLampPos(null)}
              data-lamp className="relative mt-2 touch-pan-y overflow-hidden py-2 select-none"
            >
              <div
                className="space-y-3 font-serif text-base leading-snug text-[#F3E8CE] transition-opacity duration-150"
                style={
                  lampPinned
                    ? { opacity: 1 }
                    : lampPos
                    ? {
                        WebkitMaskImage: `radial-gradient(circle 85px at ${lampPos.x}px ${lampPos.y}px, rgba(0,0,0,1) 35%, rgba(0,0,0,0.08) 100%)`,
                        maskImage: `radial-gradient(circle 85px at ${lampPos.x}px ${lampPos.y}px, rgba(0,0,0,1) 35%, rgba(0,0,0,0.08) 100%)`
                      }
                    : { opacity: 0.08 }
                }
              >
                <p>
                  {!guidedMode && <span className="marginal-sign"><FoldMark mark="lodging" label="Door mark" /></span>}
                  <strong>Overflow rule{guidedMode && " for Ledger A"}. </strong>The upper inn (Zone N) filled at sunset. Clerks sent all later
                  Galilean census arrivals to <strong>Zone S (Lower Terrace)</strong>.
                </p>
                <p>
                  {!guidedMode && <span className="marginal-sign"><FoldMark mark="customs" label="Knot mark" /></span>}
                  <strong>Customs tare{guidedMode && " for Ledger D"}. </strong>Empty Eastern cedar chests weigh{" "}
                  <strong>4 minas</strong>, except <strong>Gold chests</strong>, which weigh <strong>6 minas</strong> empty.
                  {guidedMode && "If gross minus net exceeds the standard tare, the chest has a false bottom."}
                </p>
              </div>

              {!lampPinned && lampPos && (
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background: `radial-gradient(circle 95px at ${lampPos.x}px ${lampPos.y}px, rgba(242,195,95,0.2), rgba(216,155,43,0.06) 55%, rgba(216,155,43,0) 100%)`
                  }}
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="absolute h-6 w-6"
                    style={{ left: lampPos.x - 12, top: lampPos.y + 10 }}
                    aria-hidden="true"
                  >
                    <path d="M 2.5 15 Q 3 10.5 9 10.5 L 16 12 L 21 12.4 L 21 14.6 L 16 15 Q 13 19 8 19 Q 3 19 2.5 15 Z" fill="#D89B2B" stroke="#060D18" strokeWidth="1.2" />
                    <g transform="translate(20.6, 12)">
                      <g className="anim-torch">
                        <path d="M 0 0 Q -1.6 -3.6 0 -7 Q 1.8 -3.6 0.8 0 Z" fill="#F2C35F" />
                      </g>
                    </g>
                  </svg>
                </div>
              )}

              {!lampPinned && !lampPos && (
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1 px-4 text-center font-serif text-base italic leading-snug text-[#edca88]">
                  <svg viewBox="0 0 48 24" className="h-6 w-12" aria-hidden="true">
                    <path d="M 6 15 Q 7 10 16 10 L 30 12.5 L 40 13 L 40 15.5 L 30 16 Q 25 21 16 21 Q 7 21 6 15 Z" fill="#D89B2B" opacity="0.85" />
                    <g transform="translate(39, 12.5)">
                      <g className="anim-torch">
                        <path d="M 0 0 Q -2.4 -5 0 -10 Q 2.6 -5 1.2 0 Z" fill="#F2C35F" />
                      </g>
                    </g>
                  </svg>
                  Tap the page to move the lamp or pin it open to read both notes.
                </div>
              )}
            </div>
          </div>
        )}
      </Leaf>
      {hasLamp && (
        <Leaf id="hour" title="Hour">
          <div className="hour-tally">
            <header>
              <h3>{hasLog ? "Night-watch tally" : "Arrival at the gate"}</h3>
              <p>
                {solved ? finding?.label : "Tap or drag to mark the arrival hour."}
                {!desk && !solved && guidedMode && <em> Check Watch 2 on the back of Ledger B’s astrolabe.</em>}
              </p>
              {flash && <p className="flash-annotation">
                <strong>Flash · Hora {HORAE[flash.hour - 1]}</strong> · <bdi>{flash.by}</bdi><br />
                One more hour to the gate.
              </p>}
            </header>
            <HourDial value={selectedHour} editable={editable} mark={hour => {
              sfx.play("click");
              setSigned(null);
              setMarkedHora(!desk && selectedHour === hour ? null : hour);
              if (desk?.paired) desk.send({ type: "TABLE_HOUR", hour });
            }}>
              {desk && editable && selectedHour !== null ? (
                <ShareReading desk={desk} tray="C" evidence={selectedHour} />
              ) : (
                <p aria-live="polite">{selectedHour ? "Hora " + HORAE[selectedHour - 1]
                  : editable ? "No hour marked" : "With the lamp keeper"}</p>
              )}
            </HourDial>
          </div>
        </Leaf>
      )}
      {hasLog && (
        <Leaf id="stalls" title="Stalls">
          <div className="folio-sheet register-page">
            <h3 className="text-xl font-bold leading-tight text-[#812d25]">South Gate stalls</h3>
            {editable && (
              <p className="mt-1 text-[15px] italic leading-snug">Tap a stall to strike it out. Tap again to restore it.</p>
            )}
            <Register size={2} label="stalls" className="stall-pair">
              {book.gates.map((row) => {
                const isOut = editable && Boolean(crossed[row.id]);
                const isOil = row.lamp.includes("Olive-Oil");
                const isBarley = row.bedding.includes("Barley");
                const isDonkey = row.animal.includes("Grey Donkey");
                return (
                  <button
                    key={row.id}
                    type="button"
                    aria-pressed={isOut}
                    disabled={!editable}
                    onClick={() => {
                      sfx.play("click");
                      strike(row.id);
                    }}
                    className={`flex touch-manipulation flex-col text-left text-[15px] leading-tight transition ${
                      isOut ? "opacity-55 line-through decoration-[#812d25]" : "hover:bg-[#795631]/5"
                    }`}
                  >
                    <StallArch />
                    <div className="flex w-full flex-col items-center border-b border-[#795631]/35 pb-1">
                      <span className="text-base font-bold text-[#812d25]">{row.id}</span>
                      <span className="italic text-[#59361f]">
                        {row.hour}
                      </span>
                    </div>
                    <div className="mt-2 space-y-1.5 text-sm leading-tight">
                      <div className="flex items-center gap-1.5">
                        <StallLampIcon isOil={isOil} />
                        <span>{row.lamp}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <StallBeddingIcon isBarley={isBarley} />
                        <span>{row.bedding}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <StallAnimalIcon isGreyDonkey={isDonkey} />
                        <span>{row.animal}</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </Register>
            <PinNote desk={desk} note="tallow" />
          </div>
        </Leaf>
      )}
      {hasLog && (finding || !readOnly) && (
        <Leaf id="file" title={finding ? "Filed" : "File"} alert={desk?.work?.readings?.some(r => r.tray === "C") && signed === null}>
          {finding ? <Receipt finding={finding} /> : (
            <>
              {desk && <SignedReadings desk={desk} tray="C" choice={signed} onChoose={setSigned} />}
              <LedgerEntry
                label="Cave stall"
                code={selected}
                onSelect={choose}
                evidence={evidence}
                reading={evidence !== null ? `${signed ? "Signed" : "Marked"} · Hora ${HORAE[evidence - 1]}`
                  : hasLamp ? "Mark the gate arrival on the dial." : desk?.work?.readings?.some(r => r.tray === "C")
                    ? "Choose a signed arrival time above." : "An arrival hour is missing."}
                candidates={book.gates.map(r => ({ code: r.id, detail: r.hour, crossed: crossed[r.id] }))}
                onPin={onPin}
              />
            </>
          )}
        </Leaf>
      )}
    </Folio>
  );
};
