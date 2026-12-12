import React, { useRef, useState } from "react";
import { ASTROLABE_BEACONS, HEBREW_WATCHES, ZODIAC_HOUSES } from "../../../shared/puzzleData";
import { sfx } from "../../lib/sfx";

interface Props {
  readOnly: boolean;
  solved: boolean;
  guidedMode: boolean;
  rotation: number;
  onRotateAstrolabe: (deg: number) => void;
  onPin: (code: string) => void;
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

const AstrolabeFace: React.FC<{ rotation: number; isDragging: boolean }> = ({ rotation, isDragging }) => (
  <>
    <defs>
      <radialGradient id="astro-brass" cx="40%" cy="35%" r="75%">
        <stop offset="0%" stopColor="#16284A" />
        <stop offset="100%" stopColor="#060D18" />
      </radialGradient>
    </defs>

    {/* Bezel: double brass rim */}
    <circle cx={C} cy={C} r="156" fill="url(#astro-brass)" stroke="#E5A024" strokeWidth="2.5" />
    <circle cx={C} cy={C} r="149" fill="none" stroke="#E5A024" strokeOpacity="0.35" strokeWidth="0.8" />
    <circle cx={C} cy={C} r="120" fill="#0B1628" stroke="#E5A024" strokeOpacity="0.7" strokeWidth="1.2" />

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
          <text x={label.x} y={label.y - 3} textAnchor="middle" fill="#F4E7CE" fontSize="7.2" fontWeight="bold">
            {b.deg}°
          </text>
          <text x={label.x} y={label.y + 6} textAnchor="middle" fill="#E5A024" fontSize="6.8" fontFamily="monospace">
            {b.code}
          </text>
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
      <circle cx={C} cy={C} r="106" fill="#12213A" stroke="#F4E7CE" strokeWidth="2" />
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
            <text x={label.x} y={label.y - 3} textAnchor="middle" dominantBaseline="middle" fill="#F4E7CE" fontSize="8.2" fontWeight="bold">
              {z.code}
            </text>
            <text x={label.x} y={label.y + 6} textAnchor="middle" dominantBaseline="middle" fill="#DFCFAF" fontSize="6.2">
              {z.name}
            </text>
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
    <text x={C} y={C - 5} textAnchor="middle" fill="#E5A024" fontSize="7.4" fontWeight="bold" letterSpacing="1">
      RING OFFSET
    </text>
    <text x={C} y={C + 11} textAnchor="middle" fill="#F4E7CE" fontSize="13" fontWeight="bold" fontFamily="monospace">
      {normalizeDeg(rotation)}°
    </text>
  </>
);

export const TrayB: React.FC<Props> = ({
  readOnly,
  solved,
  guidedMode,
  rotation,
  onRotateAstrolabe,
  onPin,
  onProjectBearing
}) => {
  const [flippedBack, setFlippedBack] = useState(false);
  const [selectedBeacon, setSelectedBeacon] = useState("");
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragging = useRef(false);

  const updateRotation = (deg: number) => {
    if (readOnly) return;
    const norm = ((Math.round(deg / 15) * 15) % 360 + 360) % 360;
    if (norm !== rotation) {
      sfx.play("click");
      onRotateAstrolabe(norm);
    }
  };

  const handlePointer = (e: React.PointerEvent<SVGSVGElement>) => {
    if (readOnly || !dragging.current || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const angleRad = Math.atan2(e.clientY - cy, e.clientX - cx);
    const angleDeg = (angleRad * 180) / Math.PI + 90;
    updateRotation(angleDeg);
  };

  const ta2Az = (30 + rotation) % 360;

  // Keep an unwrapped angle so a step from 345° to 0° turns 15° forward,
  // not 345° backward. Adjusting state during render is React's documented
  // pattern for deriving state from a changed prop.
  const [displayRotation, setDisplayRotation] = useState(rotation);
  if (normalizeDeg(displayRotation) !== rotation) {
    setDisplayRotation(displayRotation + shortestTurn(normalizeDeg(displayRotation), rotation));
  }

  return (
    <div className="space-y-4">
      <div className="desk-plate p-3.5">
        <div className="mb-2 flex items-center justify-between gap-2 border-b border-[#D89B2B]/20 pb-2">
          <h3 className="font-display text-xs font-bold uppercase tracking-[0.08em] text-[#D89B2B]">
            {flippedBack ? "Astrolabe Backplate · Night Watches" : "Brass Astrolabe"}
          </h3>
          <div className="flex items-center gap-1.5">
            {guidedMode && !flippedBack && (
              <span className="border border-[#D89B2B]/35 bg-[#060C16] px-2 py-0.5 font-mono text-[10px] font-bold text-[#D89B2B]">
                Ledger A (195°)
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                sfx.play("click");
                setFlippedBack((v) => !v);
              }}
              className="border border-[#D89B2B]/70 bg-[#0B1628] px-2.5 py-1 font-mono text-[10px] font-bold uppercase text-[#F3E8CE] hover:bg-[#D89B2B] hover:text-[#070E1A]"
            >
              {flippedBack ? "Flip to Front Star-Ring" : "Flip Astrolabe Over"}
            </button>
          </div>
        </div>

        {!flippedBack ? (
          <div className="flex flex-col items-center">
            <svg
              ref={svgRef}
              viewBox="0 0 320 320"
              className="h-72 w-72 touch-none select-none"
              onPointerDown={(e) => {
                if (readOnly) return;
                dragging.current = true;
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={handlePointer}
              onPointerUp={() => {
                dragging.current = false;
              }}
              onPointerCancel={() => {
                dragging.current = false;
              }}
            >
              <AstrolabeFace rotation={displayRotation} isDragging={dragging.current} />
            </svg>

            {!readOnly && (
              <div className="mt-2 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => updateRotation(rotation - 15)}
                  className="border border-[#D89B2B]/55 bg-[#060C16] px-3 py-1.5 font-mono text-xs font-bold text-[#F3E8CE] hover:border-[#D89B2B]"
                >
                  −15° CCW
                </button>
                <button
                  type="button"
                  onClick={() => updateRotation(rotation + 15)}
                  className="border border-[#D89B2B]/55 bg-[#060C16] px-3 py-1.5 font-mono text-xs font-bold text-[#F3E8CE] hover:border-[#D89B2B]"
                >
                  +15° CW
                </button>
                <button
                  type="button"
                  onClick={() => onProjectBearing(ta2Az)}
                  className="brass-btn px-3 py-1.5 font-mono text-xs font-bold uppercase"
                >
                  Pulse Beacon Sighting
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="border border-[#D89B2B]/40 bg-[#060C16] p-3.5 text-xs text-[#EFE3C8]">
            <div className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#D89B2B]">
              Engraved Brass Backplate · Judean Night Watches
            </div>
            <p className="mt-1 font-serif text-xs italic text-[#DFCFAF]">
              {guidedMode
                ? "Share with Ledger C: convert Hebrew Night Watches into Roman Hours."
                : "Jerusalem Temple Sentry Standard — Conversion Table"}
            </p>
            <div className="mt-3 divide-y divide-[#D89B2B]/20 border border-[#D89B2B]/25 bg-[#0A1322]">
              {HEBREW_WATCHES.map((w) => (
                <div key={w.code} className="flex items-center justify-between px-3 py-2">
                  <div>
                    <div className="font-serif text-sm font-semibold text-[#F3E8CE]">{w.label}</div>
                    <div className="font-mono text-[10px] text-[#DFCFAF] tabular-nums">{w.clock}</div>
                  </div>
                  <span className="font-mono text-xs font-bold text-[#D89B2B] tabular-nums">{w.horae}</span>
                </div>
              ))}
            </div>
            <p className="mt-2.5 font-mono text-[11px] text-[#DFCFAF]">
              Sunset = 18:00 (Hora I). Each Roman Hour = 60 min. Dawn = Hora XII (05:00–06:00).
            </p>
          </div>
        )}
      </div>

      <div className="folio-sheet p-3.5 text-xs text-[#121B2B]">
        <p className="border-b border-[#0B1628]/20 pb-1 font-display text-xs font-bold uppercase tracking-[0.08em] text-[#A62127]">
          Scroll of the Scepter &amp; Ephemeris
        </p>
        <p className="mt-2 font-serif text-sm leading-relaxed">
          Rotate the Zodiac Ring until <strong>LE-5 (Lion)</strong> aligns with the <strong>true Azimuth of Bethlehem Ridge</strong> from Jerusalem
          {guidedMode ? <em> (ask Ledger A)</em> : ""}. Then read the outer Ridge Beacon at <strong>exact quadrature: 90° counter-clockwise</strong> from LE-5, directly above <strong>TA-2 (Bull)</strong>.
        </p>
        <p className="mt-1.5 font-serif text-xs italic text-[#121B2B]/75">
          Standing order: our caravan trusts only a courier lighting the verified Ridge Beacon on its aligned bearing.
        </p>
      </div>

      {!solved && !readOnly && (
        <div className="desk-plate p-3.5">
          <label className="block font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#D89B2B]">
            Log Verified Ridge Beacon
          </label>
          <div className="mt-2 flex gap-2">
            <select
              value={selectedBeacon}
              onChange={(e) => setSelectedBeacon(e.target.value)}
              className="flex-1 border border-[#D89B2B]/45 bg-[#060C16] px-3 py-2 font-mono text-sm text-[#F3E8CE]"
            >
              <option value="">-- Select Ridge Beacon --</option>
              {ASTROLABE_BEACONS.map((b) => (
                <option key={b.code} value={b.code}>
                  {b.code} ({b.deg}°)
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!selectedBeacon}
              onClick={() => onPin(selectedBeacon)}
              className="wax-btn px-5 py-2 font-display text-xs font-bold uppercase tracking-[0.14em] disabled:opacity-40"
            >
              Log
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
