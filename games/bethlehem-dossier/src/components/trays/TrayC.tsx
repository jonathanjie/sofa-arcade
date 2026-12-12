import React, { useRef, useState } from "react";
import { GATE_LOG_ROWS } from "../../../shared/puzzleData";
import { sfx } from "../../lib/sfx";
import { AnimatedFlameBadge, StallAnimalIcon, StallBeddingIcon, StallLampIcon } from "../art/RisoIcons";

interface Props {
  readOnly: boolean;
  solved: boolean;
  guidedMode: boolean;
  onPin: (code: string) => void;
}

const HORAE = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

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

export const TrayC: React.FC<Props> = ({ readOnly, solved, guidedMode, onPin }) => {
  const [lampPinned, setLampPinned] = useState(false);
  const [lampPos, setLampPos] = useState<{ x: number; y: number } | null>(null);
  const [crossed, setCrossed] = useState<Record<string, boolean>>({});
  const [markedHora, setMarkedHora] = useState<string | null>(null);
  const [selected, setSelected] = useState("");
  const marginRef = useRef<HTMLDivElement | null>(null);

  const handleLampMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (lampPinned || !marginRef.current) return;
    const rect = marginRef.current.getBoundingClientRect();
    setLampPos({
      x: Math.max(0, Math.min(rect.width, e.clientX - rect.left)),
      y: Math.max(0, Math.min(rect.height, e.clientY - rect.top))
    });
  };

  return (
    <div className="space-y-4">
      <div className="folio-sheet p-3.5 text-xs text-[#121B2B]">
        <div className="flex items-center justify-between gap-2 border-b border-[#0B1628]/20 pb-2">
          <h3 className="font-display text-xs font-bold uppercase tracking-[0.08em] text-[#A62127]">
            Shepherd Amos&apos;s Testimony
          </h3>
          {guidedMode && (
            <span className="border border-[#0B1628]/30 bg-[#0B1628] px-2 py-0.5 font-mono text-[10px] font-bold text-[#D89B2B]">
              Check Ledger B (Watch 2)
            </span>
          )}
        </div>
        <p className="mt-2 font-serif text-sm italic leading-relaxed">
          &quot;We kept watch on the east ridge during the <strong>Middle Watch (Watch 2)</strong>. Exactly{" "}
          <strong>two hours past the start of our watch</strong>, a flash lit the ridge over Zone S. We hurried to the South Gate,
          arriving <strong>one Roman hour later</strong>, and followed the <strong>olive-oil lantern</strong> carrier to the stall
          with <strong>barley straw</strong> and an <strong>unbranded grey donkey</strong>.&quot;
        </p>

        {/* Night-Watch Timeline Strip */}
        <div className="mt-3 border border-[#0B1628]/35 bg-[#E3D1AB] p-2.5">
          <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase tracking-wider text-[#121B2B]">
            <span>Night-Watch Time Strip</span>
            {markedHora && <span className="text-[#A62127]">Marked: Hora {markedHora}</span>}
          </div>
          <div className="mt-1.5 grid grid-cols-6 gap-1">
            {HORAE.map((h) => {
              const active = markedHora === h;
              return (
                <button
                  key={h}
                  type="button"
                  onClick={() => {
                    sfx.play("click");
                    setMarkedHora(active ? null : h);
                  }}
                  className={`py-1 font-mono text-[11px] font-bold transition ${
                    active ? "bg-[#A62127] text-[#F3E8CE]" : "bg-[#0B1628] text-[#F3E8CE] hover:bg-[#12213A]"
                  }`}
                >
                  {h}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* South Gate & Lower Terrace Stalls */}
      <div className="folio-sheet p-3.5 text-[#121B2B]">
        <div className="mb-2 flex items-center justify-between border-b border-[#0B1628]/20 pb-1.5">
          <p className="font-display text-xs font-bold uppercase tracking-[0.08em] text-[#A62127]">
            South Gate &amp; Lower Terrace Stalls
          </p>
          <span className="font-serif text-xs italic text-[#121B2B]/70">Tap to strike out</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {GATE_LOG_ROWS.map((row) => {
            const isOut = Boolean(crossed[row.id]);
            const isOil = row.lamp.includes("Olive-Oil");
            const isBarley = row.bedding.includes("Barley");
            const isDonkey = row.animal.includes("Grey Donkey");
            return (
              <button
                key={row.id}
                type="button"
                onClick={() => {
                  if (readOnly) return;
                  sfx.play("click");
                  setCrossed((p) => ({ ...p, [row.id]: !p[row.id] }));
                }}
                className={`border p-2.5 text-left text-xs transition ${
                  isOut
                    ? "border-[#0B1628]/20 bg-[#DFCFAF]/60 text-[#121B2B]/40 opacity-60 line-through"
                    : "border-[#0B1628]/40 bg-[#F8F0DC]/80 hover:border-[#A62127]"
                }`}
              >
                <StallArch />
                <div className="flex items-center justify-between border-b border-[#0B1628]/15 pb-1">
                  <span className="font-mono font-bold text-[#A62127]">{row.id}</span>
                  <span className="bg-[#0B1628] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#D89B2B]">
                    {row.hour}
                  </span>
                </div>
                <div className="mt-1.5 space-y-1 font-serif text-xs text-[#121B2B]">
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
        </div>
      </div>

      {/* Oil-Lamp Marginalia */}
      <div className="desk-plate p-3.5 text-[#EFE3C8]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-[#D89B2B]">
            <AnimatedFlameBadge />
            <span>
              {guidedMode ? "Marginalia · Notes for Ledgers A & D" : "Faint Iron-Gall Marginalia"}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              sfx.play("click");
              setLampPinned((v) => !v);
            }}
            className="brass-btn px-2.5 py-1 font-mono text-[10px] font-bold uppercase"
          >
            {lampPinned ? "Dim Lamp" : "Pin Lamp Open"}
          </button>
        </div>

        <div
          ref={marginRef}
          onPointerDown={handleLampMove}
          onPointerMove={handleLampMove}
          onPointerLeave={() => !lampPinned && setLampPos(null)}
          className="relative mt-2 touch-none select-none overflow-hidden border border-[#D89B2B]/35 bg-[#060C16] p-3"
        >
          <div
            className="space-y-2 font-serif text-sm text-[#F3E8CE] transition-opacity duration-150"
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
              <strong>Overflow Rule{guidedMode ? " (for Ledger A)" : ""}:</strong> Upper Inn (Zone N) filled at Sunset; all post-sunset
              Galilean census arrivals were sent down to <strong>Zone S (Lower Terrace)</strong>.
            </p>
            <p>
              <strong>Customs Tare Rule{guidedMode ? " (for Ledger D)" : ""}:</strong> Empty Eastern cedar travel-chests weigh{" "}
              <strong>4 minas</strong>, except iron-banded <strong>Gold chests</strong>, which weigh <strong>6 minas</strong> empty.
              Any chest whose Gross − Net exceeds standard tare holds a false bottom.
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
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-1 text-center font-serif text-xs italic text-[#D89B2B]/85">
              <svg viewBox="0 0 48 24" className="h-6 w-12" aria-hidden="true">
                <path d="M 6 15 Q 7 10 16 10 L 30 12.5 L 40 13 L 40 15.5 L 30 16 Q 25 21 16 21 Q 7 21 6 15 Z" fill="#D89B2B" opacity="0.85" />
                <g transform="translate(39, 12.5)">
                  <g className="anim-torch">
                    <path d="M 0 0 Q -2.4 -5 0 -10 Q 2.6 -5 1.2 0 Z" fill="#F2C35F" />
                  </g>
                </g>
              </svg>
              Sweep lamp warmth over the page (or tap Pin Lamp Open)
            </div>
          )}
        </div>
      </div>

      {!solved && !readOnly && (
        <div className="desk-plate p-3.5">
          <label className="block font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#D89B2B]">
            Log Verified Cave-Stall
          </label>
          <div className="mt-2 flex gap-2">
            <select
              value={selected}
              onChange={(e) => setSelected(e.target.value)}
              className="min-w-0 flex-1 border border-[#D89B2B]/45 bg-[#060C16] px-3 py-2 font-mono text-sm text-[#F3E8CE]"
            >
              <option value="">-- Select Cave-Stall --</option>
              {GATE_LOG_ROWS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.id} ({r.hour})
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!selected}
              onClick={() => onPin(selected)}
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
