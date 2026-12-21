import { Folio, Leaf, TurnTo } from "../Folio";
import React, { useState } from "react";
import { ASTROLABE_BEACONS, HEBREW_WATCHES, ZODIAC_HOUSES } from "../../../shared/puzzleData";
import type { PinnedFinding } from "../../../shared/types";
import { OpenRoll } from "../StarDesk";
import { PinNote, type LedgerDesk } from "../SharedTableNotes";
import { usePencilMarks } from "./Notebook";
import { LedgerEntry, Receipt } from "./LedgerEntry";
import { ShareReading, SignedReadings } from "./SignedReadings";
import { sfx } from "../../lib/sfx";

interface Props {
  desk?: LedgerDesk;
  readOnly: boolean;
  solved: boolean;
  finding?: PinnedFinding;
  guidedMode: boolean;
  showMargins: boolean;
  rotation: number;
  onRotateAstrolabe: (deg: number) => void;
  onStepAstrolabe: (step: -1 | 1) => void;
  onPin: (code: string, evidence: number) => void;
  onProjectBearing: (deg: number) => void;
}

/* ── Brass astrolabe face ────────────────────────────────────────────────
 * Fixed parts: bezel, degree scale, ridge-beacon labels, alidade, hub.
 * Moving part: the zodiac rete. Every zodiac pointer is drawn the same way,
 * so the face never hints at which house or beacon is the answer.
 */
const C = 160; // centre of the 320x320 face

function normalizeDeg(deg: number) {
  return ((deg % 360) + 360) % 360;
}

function pointerAngle(event: React.PointerEvent<SVGSVGElement>) {
  const rect = event.currentTarget.getBoundingClientRect();
  const x = event.clientX - rect.left - rect.width / 2;
  const y = event.clientY - rect.top - rect.height / 2;
  return Math.atan2(y, x) * 180 / Math.PI;
}

/** Signed turn in the range (-180, 180] that takes `from` to `to`. */
function shortestTurn(from: number, to: number) {
  const delta = normalizeDeg(to - from);
  return delta > 180 ? delta - 360 : delta;
}

function onFace(radius: number, degFromNorth: number) {
  const rad = ((degFromNorth - 90) * Math.PI) / 180;
  return { x: C + radius * Math.cos(rad), y: C + radius * Math.sin(rad) };
}

/** Graduation: hairline every 1°, short tick every 5°, beacon tick every 15°. */
const GRADUATIONS = Array.from({ length: 360 }, (_, deg) => {
  const isBeacon = deg % 15 === 0;
  const isFive = deg % 5 === 0;
  const innerRadius = isBeacon ? 111 : isFive ? 115 : 117.5;
  return {
    deg,
    from: onFace(innerRadius, deg),
    to: onFace(120, deg),
    width: isBeacon ? 1.3 : isFive ? 0.8 : 0.4,
    opacity: isBeacon ? 1 : isFive ? 0.75 : 0.4
  };
});

/** Rete divider spokes sit half-way between zodiac houses. */
const RETE_SPOKES = Array.from({ length: 12 }, (_, i) => ({
  from: onFace(56, 15 + i * 30),
  to: onFace(104, 15 + i * 30)
}));

/** Twelve-point star tracery inside the rete. */
const RETE_TRACERY = Array.from({ length: 24 }, (_, i) => onFace(i % 2 === 0 ? 54 : 40, i * 15))
  .map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`)
  .join(" ");

const AstrolabeFace: React.FC<{ rotation: number; isDragging: boolean; shared: boolean }> = ({ rotation, isDragging, shared }) => (
  <>
    <defs>
      <linearGradient id="astro-brass" x1="0" y1="0" x2=".55" y2="1">
        <stop stopColor="#9e7138" />
        <stop offset=".24" stopColor="#f3cf84" />
        <stop offset=".59" stopColor="#c79b55" />
        <stop offset=".8" stopColor="#ecc884" />
        <stop offset="1" stopColor="#a27139" />
      </linearGradient>
      <radialGradient id="astro-enamel" cx="40%" cy="25%" r="78%">
        <stop stopColor="#203852" />
        <stop offset="1" stopColor="#0a1525" />
      </radialGradient>
    </defs>

    {/* Bezel: double brass rim */}
    <circle cx={C} cy={C+2} r="157" fill="#634123" />
    <circle cx={C} cy={C} r="156" fill="url(#astro-brass)" stroke="#ecd398" strokeWidth="1.6" />
    <circle cx={C} cy={C} r="150" fill="none" stroke="#604020" strokeOpacity="0.65" strokeWidth="1" />
    <circle cx={C} cy={C} r="120" fill="#172332" stroke="#693f1f" strokeWidth="1.6" />

    {/* Degree graduation scale */}
    <g stroke="#E5A024">
      {GRADUATIONS.map((g) => (
        <line key={g.deg} x1={g.from.x} y1={g.from.y} x2={g.to.x} y2={g.to.y} strokeWidth={g.width} strokeOpacity={g.opacity} />
      ))}
    </g>

    {/* Ridge beacon labels on the fixed horizon ring */}
    {ASTROLABE_BEACONS.map((b) => {
      const label = onFace(134, b.deg);
      return (
        <g key={b.deg}>
          <text x={label.x} y={label.y + (shared ? 4 : -3)} textAnchor="middle" fill="#2b1b13"
            fontSize={shared ? "11.5" : "9.8"} fontWeight="bold">
            {b.deg}°
          </text>
          {!shared && <text x={label.x} y={label.y + 6} textAnchor="middle" fill="#382218" fontSize="8.8" fontWeight="bold">
            {b.code}
          </text>}
        </g>
      );
    })}

    {/* Fixed fiducial at 0°: the offset reading index */}
    <polygon points={`${C},${C - 145} ${C - 5},${C - 154} ${C + 5},${C - 154}`} fill="#B8282E" stroke="#060D18" strokeWidth="0.8" />

    {/* Rotating zodiac rete */}
    <g
      style={{
        transform: `rotate(${rotation}deg)`,
        transformBox: "view-box",
        transformOrigin: `${C}px ${C}px`,
        transition: `transform ${isDragging ? 140 : 460}ms cubic-bezier(0.34, 1.56, 0.64, 1)`
      }}
    >
      <circle cx={C} cy={C} r="106" fill="url(#astro-enamel)" stroke="url(#astro-brass)" strokeWidth="3" />
      <circle cx={C} cy={C} r="101" fill="none" stroke="#F4E7CE" strokeOpacity="0.18" strokeWidth="0.8" />
      <g stroke="#E5A024" strokeOpacity="0.35" strokeWidth="0.9">
        {RETE_SPOKES.map((s, i) => (
          <line key={i} x1={s.from.x} y1={s.from.y} x2={s.to.x} y2={s.to.y} />
        ))}
      </g>
      <circle cx={C} cy={C} r="56" fill="#0B1628" stroke="#E5A024" strokeWidth="1" />
      <polygon points={RETE_TRACERY} fill="none" stroke="#E5A024" strokeOpacity="0.4" strokeWidth="0.8" />

      {ZODIAC_HOUSES.map((z) => {
        const tip = onFace(106, z.baseDeg);
        const baseLeft = onFace(97, z.baseDeg - 3.2);
        const baseRight = onFace(97, z.baseDeg + 3.2);
        const label = onFace(80, z.baseDeg);
        return (
          <g key={z.code}>
            <polygon
              points={`${tip.x},${tip.y} ${baseLeft.x},${baseLeft.y} ${baseRight.x},${baseRight.y}`}
              fill="#B8282E"
              stroke="#060D18"
              strokeWidth="0.6"
            />
            <g style={shared ? {
              transformOrigin: `${label.x}px ${label.y}px`,
              transform: `rotate(${-rotation}deg)`,
              transition: isDragging ? "none" : "transform 380ms cubic-bezier(0.34, 1.56, 0.64, 1)"
            } : undefined}>
              <text x={label.x} y={label.y - 3} textAnchor="middle" dominantBaseline="middle" fill="#F4E7CE" fontSize="9.6" fontWeight="bold">
                {z.code}
              </text>
              <text x={label.x} y={label.y + 6} textAnchor="middle" dominantBaseline="middle" fill="#DFCFAF" fontSize="8.3">
                {z.name}
              </text>
            </g>
          </g>
        );
      })}
    </g>

    {/* Fixed alidade: open sighting rule with pinhole vanes at each end */}
    <g fill="none" stroke="#E5A024" strokeOpacity="0.45" strokeWidth="0.9">
      <line x1={C - 3} y1={C - 108} x2={C - 3} y2={C - 38} />
      <line x1={C + 3} y1={C - 108} x2={C + 3} y2={C - 38} />
      <line x1={C - 3} y1={C + 38} x2={C - 3} y2={C + 108} />
      <line x1={C + 3} y1={C + 38} x2={C + 3} y2={C + 108} />
    </g>
    <g fill="#060D18" stroke="#E5A024" strokeWidth="1">
      <rect x={C - 5} y={C - 114} width="10" height="7" />
      <rect x={C - 5} y={C + 107} width="10" height="7" />
    </g>
    <circle cx={C} cy={C - 110.5} r="1.3" fill="#F7C65E" />
    <circle cx={C} cy={C + 110.5} r="1.3" fill="#F7C65E" />

    {/* Hub with sighting reticle. It shows only the ring offset, never an azimuth. */}
    <circle cx={C} cy={C} r="36" fill="#060D18" stroke="#E5A024" strokeWidth="2" />
    <circle cx={C} cy={C} r="31" fill="none" stroke="#E5A024" strokeOpacity="0.3" strokeWidth="0.6" strokeDasharray="1 2.6" />
    <g stroke="#B8282E" strokeWidth="1.8" strokeLinecap="square">
      <line x1={C} y1={C - 36} x2={C} y2={C - 27} />
      <line x1={C} y1={C + 27} x2={C} y2={C + 36} />
      <line x1={C - 36} y1={C} x2={C - 29} y2={C} />
      <line x1={C + 29} y1={C} x2={C + 36} y2={C} />
    </g>
    <text x={C} y={C - 5} textAnchor="middle" fill="#E5A024" fontSize="10" fontWeight="bold">
      Offset
    </text>
    <text x={C} y={C + 11} textAnchor="middle" fill="#F4E7CE" fontSize="16" fontWeight="bold">
      {normalizeDeg(rotation)}°
    </text>
  </>
);

export function NightWatches({ guidedMode, desk }: Pick<Props, "guidedMode" | "desk">) {
  return (
    <div className="watch-list bg-linear-to-br from-[#efce8c] via-[#c69a57] to-[#e7c182] px-4 py-5 text-[#342112] shadow-[inset_0_1px_2px_#fff5dc,0_3px_0_#75502c]">
      <p className="text-lg font-bold leading-snug">Jerusalem Temple watch</p>
      <p className="mt-1 text-[15px] italic leading-snug">
        {guidedMode ? "Share these hours with Ledger C." : "Hebrew watches in Roman hours"}
      </p>
      <div className="mt-3 divide-y divide-[#493115]/40">
        {HEBREW_WATCHES.map(w => (
          <div key={w.code} className="py-2.5 leading-snug">
            <div className="text-base font-bold">{w.label}</div>
            <div className="flex flex-wrap justify-between gap-x-3 text-[15px] tabular-nums">
              <span>{w.clock}</span>
              <span>{w.horae}</span>
            </div>
          </div>
        ))}
      </div>
      <p className="mt-2 text-[15px] leading-snug">
        Each hour lasts 60 minutes. Hora I begins at sunset (18:00). Hora XII ends at dawn (06:00).
      </p>
      <PinNote desk={desk} note="hours" />
    </div>
  );
}

export const TrayB: React.FC<Props> = ({
  desk,
  readOnly,
  solved,
  finding,
  guidedMode,
  showMargins,
  rotation,
  onRotateAstrolabe,
  onStepAstrolabe,
  onPin,
  onProjectBearing
}) => {
  const [flippedBack, setFlippedBack] = useState(false);
  const { selected: selectedBeacon, choose } = usePencilMarks("B");
  const [signed, setSigned] = useState<number | null>(null);
  const hasTool = !desk || desk.hasTool;
  const hasPage = !desk || desk.hasPage;
  // Preview a relative turn locally. Commit just one snapped reading on
  // release so a finger sweep cannot fill the room's network queue.
  const [drag, setDrag] = useState<{ start: number; offset: number; angle: number } | null>(null);
  // A handoff or flip may unmount the captured face before pointer-up.
  // Discard that preview instead of displaying it as the host’s bearing.
  if (drag && (!hasTool || readOnly || solved || flippedBack)) setDrag(null);
  const loggedBearing = finding?.evidence ?? ASTROLABE_BEACONS.find(beacon => beacon.code === finding?.code)?.deg;
  const ring = loggedBearing !== undefined ? normalizeDeg(loggedBearing - 30) : drag?.angle ?? rotation;
  const ta2Az = normalizeDeg(30 + ring);
  const le5Az = normalizeDeg(120 + ring);
  const evidence = signed ?? (hasTool && rotation !== 0 && !drag ? ta2Az : null);
  const reading = signed !== null ? `Signed sighting · ${signed}°`
    : !hasTool ? guidedMode ? "Use a signed sighting or take the astrolabe." : "A bearing in degrees is missing."
    : rotation === 0 ? "Turn the zodiac ring to take a sighting." : `${guidedMode ? "TA-2" : "Bull"} sighting · ${ta2Az}°`;

  // A tap is a relative step. The host applies it against the last committed
  // angle even when the previous tap is still travelling over the network.
  const stepRing = (step: -1 | 1) => {
    sfx.play("brass");
    onStepAstrolabe(step);
  };

  const updateRotation = (next: number) => {
    if (readOnly || solved || next === rotation) return;
    sfx.play("brass");
    onRotateAstrolabe(next);
  };

  const handlePointer = (event: React.PointerEvent<SVGSVGElement>) => {
    if (readOnly || solved || !drag || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
    const turn = Math.round((pointerAngle(event) - drag.start) / 15) * 15;
    const angle = normalizeDeg(drag.offset + turn);
    if (angle !== drag.angle) setDrag({ ...drag, angle });
  };

  // Keep an unwrapped angle so a step from 345° to 0° turns 15° forward,
  // not 345° backward. Adjusting state during render is React's documented
  // pattern for deriving state from a changed prop.
  const [displayRotation, setDisplayRotation] = useState(rotation);
  if (normalizeDeg(displayRotation) !== ring) {
    setDisplayRotation(displayRotation + shortestTurn(normalizeDeg(displayRotation), ring));
  }

  return (
    <Folio name="Stars" hand={desk?.active} start={desk?.active === "astrolabe" ? "ring" : "chart"}>
      {hasPage && (
        <Leaf id="chart" title="Chart">
          <div className="folio-sheet star-chart">
            <h3 className="text-xl font-bold leading-tight text-[#812d25]">Scroll of the scepter</h3>
            {desk || !guidedMode ? (
              <>
                <p className="mt-2 text-lg leading-snug italic">
                  “Set the mane above the cairn. From there, a quarter turn against the sun,
                  read the sign between the horns.”
                </p>
                <svg viewBox="0 0 260 64" role="img"
                  aria-label="A horned bull on the left and a lion on the right, joined by an arc pointing counterclockwise"
                  className="mx-auto w-full max-w-72" fill="none" stroke="#7e3325" strokeWidth="1.75"
                  strokeLinecap="round" strokeLinejoin="round">
                  <g transform="translate(37 30)">
                    <path d="M-11-6Q-30-4-29-24Q-23-11-8-14L0-12L8-14Q23-11 29-24Q30-4 11-6
                      M-10-6Q-17-10-23-4L-10 2L-5 17Q0 21 5 17L10 2L23-4Q17-10 10-6L8-12M-10-6L-8-12" />
                    <path d="M-7-4L-3-2M7-4L3-2M-5 11Q0 9 5 11M-3 14H-2M2 14H3"/>
                  </g>
                  <path d="M178 46Q130-12 82 46L94 43M82 46L83 34" strokeDasharray="3 3" />
                  <path d="M130 30L132 37L139 39L132 41L130 48L128 41L121 39L128 37Z" fill="#7e3325"/>
                  <g transform="translate(222 29)">
                    <path d="M-19-11L-11-20L-8-17L0-24L7-18L11-20L20-9L18-1L24 5L20 16L15 13L8 23L6 19L0 27L-6 19L-8 23L-15 13L-20 16L-24 5L-18-1Z"/>
                    <path d="M-10-7Q-18-16-15-3L-12 8Q0 24 12 8L15-3Q18-16 10-7Q0-14-10-7
                      M-8-3L-3-1L-2 4H2L3-1L8-3M-6 7Q-3 11 0 5Q3 11 6 7M-10 4L-17 2M10 4L17 2" />
                  </g>
                </svg>
                {guidedMode && desk ? (
                  <p className="text-base leading-snug">
                    Ask the Ridge survey reader for the cairn bearing. Look up the Bull’s sighting in the <OpenRoll sheet="register" />.
                  </p>
                ) : showMargins && (
                  <p className="text-base italic leading-snug">“The beacon keeper records each sighting by its angle.”</p>
                )}
              </>
            ) : <p className="mt-2 text-base leading-snug">
              Turn the ring until <strong>LE-5 (Lion)</strong> meets the bearing of Bethlehem Ridge from Jerusalem
              <em> on Ledger A’s survey</em>. Sight <strong>90° counterclockwise</strong> from the Lion.
              Read the beacon on the outer rim above <strong>TA-2 (Bull)</strong>.
            </p>}
            {(!desk || solved) && <p className="mt-2 text-[15px] italic leading-snug text-[#693929]">
              {solved ? finding?.label : "Leave the ring in place for the host to check. A pulse shares the sighting with the table."}
            </p>}
            {hasTool && <TurnTo page="ring">Turn the astrolabe</TurnTo>}
          </div>
        </Leaf>
      )}
      {hasTool && (
        <Leaf id="ring" title="Astrolabe">
          <div className="astrolabe-tool">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-xl font-bold leading-tight">
                {flippedBack ? "Night watches" : "Brass astrolabe"}
              </h3>
              {!desk && <button
                type="button"
                aria-label={flippedBack ? "Flip to Front Star-Ring" : "Flip Astrolabe Over"}
                onClick={() => {
                  sfx.play("slide");
                  setFlippedBack(v => !v);
                }}
                className="flex min-h-11 shrink-0 items-center gap-1.5 text-base font-semibold text-[#edca88] hover:underline"
              >
                <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                  <path d="M5 6V2m0 4h4m-4 0a9 9 0 0 1 16 6m-2 6v4m0-4h-4m4 0a9 9 0 0 1-16-6" />
                </svg>
                {flippedBack ? "Star ring" : "Flip over"}
              </button>}
            </div>

            {!hasPage && !solved && <p className="mb-2 text-base text-[#e4d4b9]">
              {guidedMode ? "Ask the chart reader what to align. Pin your sighting." : "Turn the brass ring. The fixed rim measures degrees."}
            </p>}

            {!flippedBack ? (
              <div className="flex flex-col items-center">
                <svg
                  viewBox="0 0 320 320"
                  aria-hidden="true"
                  className={`h-auto w-full max-w-80 select-none drop-shadow-[0_5px_6px_#0009] ${readOnly || solved ? "" : "touch-none"}`}
                  onPointerDown={event => {
                    if (readOnly || solved || !event.isPrimary) return;
                    setDrag({ start: pointerAngle(event), offset: rotation, angle: rotation });
                    event.currentTarget.setPointerCapture(event.pointerId);
                  }}
                  onPointerMove={handlePointer}
                  onPointerUp={event => {
                    if (drag && event.currentTarget.hasPointerCapture(event.pointerId)) updateRotation(drag.angle);
                  }}
                  onLostPointerCapture={() => setDrag(null)}
                >
                  <AstrolabeFace rotation={displayRotation} isDragging={!!drag} shared={!!desk} />
                </svg>

                <div role="status" className="mt-4 grid w-full grid-cols-2 divide-x divide-[#d6b474]/40 text-center text-lg font-bold leading-tight text-[#edd095] tabular-nums">
                  <span>{desk || !guidedMode ? "Lion" : "LE-5"} · {le5Az}°</span>
                  <span>{desk || !guidedMode ? "Bull" : "TA-2"} · {ta2Az}°</span>
                </div>

                {!readOnly && !solved && (
                  <div className="mt-3 grid w-full grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => stepRing(-1)}
                      disabled={!!drag}
                      className="desk-key"
                    >
                      <span aria-hidden="true">↶ </span>−15° CCW
                    </button>
                    <button
                      type="button"
                      onClick={() => stepRing(1)}
                      disabled={!!drag}
                      className="desk-key"
                    >
                      +15° CW<span aria-hidden="true"> ↷</span>
                    </button>
                    {desk ? (
                      <div className="col-span-2">
                        <ShareReading desk={desk} tray="B" evidence={ta2Az} disabled={!!drag} />
                      </div>
                    ) : <button
                      type="button"
                      onClick={() => onProjectBearing(ta2Az)}
                      disabled={!!drag}
                      aria-label="Pulse Beacon Sighting"
                      className="brass-btn col-span-2 min-h-11 px-3 py-2"
                    >
                      Pulse beacon sighting
                    </button>}
                  </div>
                )}
              </div>
            ) : (
              <NightWatches guidedMode={guidedMode} />
            )}
          </div>
        </Leaf>
      )}
      {hasPage && (finding || !readOnly) && (
        <Leaf id="file" title={finding ? "Filed" : "File"} alert={desk?.work?.readings?.some(r => r.tray === "B") && signed === null}>
          {finding ? <Receipt finding={finding} /> : (
            <>
              {desk && <SignedReadings desk={desk} tray="B" choice={signed} onChoose={setSigned} />}
              <LedgerEntry
                label="Ridge beacon"
                code={selectedBeacon}
                onSelect={choose}
                evidence={evidence}
                reading={reading}
                candidates={ASTROLABE_BEACONS.map(b => ({ code: b.code, detail: desk ? undefined : b.deg + "°" }))}
                onPin={onPin}
              />
            </>
          )}
        </Leaf>
      )}
    </Folio>
  );
};
