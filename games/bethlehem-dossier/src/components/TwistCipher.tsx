import React from "react";
import { TWIST_CIPHER } from "../../shared/puzzleData";
import type { RoomState, TrayId } from "../../shared/types";
import { decodeWithDials } from "../../shared/validation";
import { sfx } from "../lib/sfx";

interface Props {
  state: RoomState;
  onChangeDials: (dials: [number, number, number, number]) => void;
  onSubmit: (phrase: string) => void;
}

const DIAL_ACCENTS = [
  "border-[#D89B2B] text-[#D89B2B]",
  "border-[#F3E8CE]/75 text-[#F3E8CE]",
  "border-[#A62127] text-[#F2C35F]",
  "border-[#DFCFAF]/70 text-[#DFCFAF]"
];

const RING_COLORS = ["#D89B2B", "#F3E8CE", "#A62127", "#DFCFAF"];

const ChevronGlyph: React.FC<{ direction: "up" | "down" }> = ({ direction }) => (
  <svg viewBox="0 0 16 10" className="h-2.5 w-4" aria-hidden="true">
    <polygon points={direction === "up" ? "8,1 15,9 1,9" : "1,1 15,1 8,9"} fill="currentColor" />
  </svg>
);

const DRUM_NOTCH_ROWS = [12, 20, 28, 45, 53, 61];

const TumblerDrum: React.FC<{ value: number; ringColor: string }> = ({ value, ringColor }) => {
  const above = (value + 1) % 10;
  const below = (value + 9) % 10;
  return (
    <svg viewBox="0 0 60 72" className="my-1.5 h-[72px] w-full max-w-[64px]" aria-hidden="true">
      <defs>
        <linearGradient id="tumbler-drum" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#060D18" />
          <stop offset="30%" stopColor="#16284A" />
          <stop offset="50%" stopColor="#1B3156" />
          <stop offset="70%" stopColor="#16284A" />
          <stop offset="100%" stopColor="#060D18" />
        </linearGradient>
      </defs>

      <rect x="8" y="4" width="44" height="64" fill="url(#tumbler-drum)" stroke="#D89B2B" strokeWidth="1.2" />
      <rect x="8" y="4" width="44" height="4" fill={ringColor} />
      <rect x="8" y="64" width="44" height="4" fill={ringColor} />

      {DRUM_NOTCH_ROWS.map((y) => (
        <g key={y} fill="#D89B2B">
          <polygon points={`8,${y - 2.5} 3,${y} 8,${y + 2.5}`} />
          <polygon points={`52,${y - 2.5} 57,${y} 52,${y + 2.5}`} />
        </g>
      ))}

      <g key={value} className="anim-tumbler" fontFamily="'IBM Plex Mono', monospace" fontWeight="700" textAnchor="middle">
        <text x="30" y="19" fontSize="10" fill="#F3E8CE" fillOpacity="0.28">
          {above}
        </text>
        <text x="30" y="44" fontSize="22" fill="#F3E8CE">
          {value}
        </text>
        <text x="30" y="62" fontSize="10" fill="#F3E8CE" fillOpacity="0.28">
          {below}
        </text>
      </g>

      <rect x="11" y="24" width="38" height="25" fill="none" stroke="#F2C35F" strokeWidth="1.6" />
      <polygon points="11,36.5 6,33 6,40" fill="#A62127" />
      <polygon points="49,36.5 54,33 54,40" fill="#A62127" />
    </svg>
  );
};

export const TwistCipher: React.FC<Props> = ({ state, onChangeDials, onSubmit }) => {
  const dials = state.cipherDials ?? [0, 0, 0, 0];
  const decoded = decodeWithDials(TWIST_CIPHER.ciphertext, dials);

  const stepDial = (idx: number, delta: number) => {
    sfx.play("click");
    const next: [number, number, number, number] = [...dials] as [number, number, number, number];
    next[idx] = ((next[idx] + delta) % 10 + 10) % 10;
    onChangeDials(next);
  };

  let letterCounter = 0;

  return (
    <div className="desk-plate reg-corners space-y-4 border-[#A62127]/75 p-4 text-xs text-[#EFE3C8]">
      <div className="flex items-start justify-between border-b border-[#A62127]/45 pb-2.5">
        <div>
          <p className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-[#F87171]">
            Red-Wax Annex · Order #9
          </p>
          <h2 className="font-display text-base font-bold uppercase tracking-[0.06em] text-[#F3E8CE]">
            Brass Four-Ring Cipher Box
          </h2>
        </div>
        <span className="border border-[#D89B2B]/60 bg-[#060C16] px-2 py-1 font-mono text-[10px] font-bold uppercase text-[#D89B2B]">
          Sealed
        </span>
      </div>

      <p className="font-serif text-sm italic text-[#DFCFAF]">
        Engraved Rule: Dial the final digit of Ledgers A, B, C, and D in order to turn the four brass rings backward.
      </p>

      {/* Logged Findings Strip */}
      <div className="grid grid-cols-4 gap-1.5">
        {(["A", "B", "C", "D"] as TrayId[]).map((t, i) => (
          <div key={t} className={`border bg-[#060C16] p-1.5 text-center ${DIAL_ACCENTS[i]}`}>
            <div className="font-mono text-[10px] opacity-80">Ledger {t}</div>
            <div className="font-mono text-xs font-bold text-[#F3E8CE] tabular-nums">
              {state.pinnedFindings[t]?.code ?? "—"}
            </div>
          </div>
        ))}
      </div>

      {/* 4 Brass Tumblers */}
      <div className="grid grid-cols-4 gap-2">
        {(["A", "B", "C", "D"] as TrayId[]).map((t, idx) => (
          <div
            key={t}
            className="flex flex-col items-center border border-[#D89B2B]/55 bg-[#060C16] p-2"
          >
            <span className="font-mono text-[10px] font-bold uppercase text-[#D89B2B]">Ring {t}</span>
            <button
              type="button"
              onClick={() => stepDial(idx, 1)}
              className="mt-1 flex w-full justify-center bg-[#12213A] py-1.5 text-[#F3E8CE] hover:bg-[#D89B2B] hover:text-[#070E1A]"
              aria-label={`Increase Ring ${t}`}
            >
              <ChevronGlyph direction="up" />
            </button>
            <TumblerDrum value={dials[idx]} ringColor={RING_COLORS[idx]} />
            <button
              type="button"
              onClick={() => stepDial(idx, -1)}
              className="flex w-full justify-center bg-[#12213A] py-1.5 text-[#F3E8CE] hover:bg-[#D89B2B] hover:text-[#070E1A]"
              aria-label={`Decrease Ring ${t}`}
            >
              <ChevronGlyph direction="down" />
            </button>
          </div>
        ))}
      </div>

      {/* Decoded Tumbler Readout */}
      <div className="border border-[#D89B2B]/35 bg-[#060C16] p-3">
        <div className="mb-2 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#D89B2B]">
          Tumbler Readout
        </div>
        <div className="flex flex-wrap justify-center gap-1">
          {decoded.split("").map((ch, i) => {
            if (ch === " ") {
              return <span key={i} className="w-2.5" />;
            }
            const ringIdx = letterCounter % 4;
            letterCounter += 1;
            return (
              <div
                key={i}
                className="flex w-6 flex-col items-center overflow-hidden border border-[#D89B2B]/35 bg-[#0B1628] pt-1"
              >
                <span className="font-mono text-sm font-bold text-[#F3E8CE]">{ch}</span>
                <span className="mt-1 h-1 w-full" style={{ backgroundColor: RING_COLORS[ringIdx] }} />
              </div>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        onClick={() => onSubmit(decoded)}
        className="wax-btn w-full py-3 font-display text-xs font-bold uppercase tracking-[0.14em]"
      >
        Break Red Seal ({decoded})
      </button>
    </div>
  );
};
