import { useId, useState } from "react";
import type { TrayId } from "../../../shared/types";

const ink = "#172638";
const dusk = "#34455a";
const shadow = "#56331f";
const brass = "#d38a36";
const foil = "#ffda85";
const red = "#9b3326";

// Marginal illustrations share an engraved shadow and a high light from
// the left. They describe the apparatus, never its correct setting.
function Census() {
  return (
    <g transform="rotate(-11 77 88)">
      <path d="M5 68 56 28l100 27-6 84-107 10-27-27Z" fill="#704323" opacity=".16" />
      <path d="M11 52 124 37l20 84-108 28Z" fill={dusk} />
      <path d="m11 52 113-15 5 10L17 61Z" fill={ink} />
      <g transform="translate(16 36) rotate(13 60 50)">
        <path d="M0 3H124V100H0Z" fill={shadow} />
        <path d="M0 0H124V95H0Z" fill="#ae6030" stroke={ink} strokeWidth="2.7" />
        <path d="M2 2H119L111 10H11L10 83 2 92Z" fill="#ebb566" />
        <path d="M11 10H113V85H11Z" fill={ink} />
        <path d="M11 10H113L101 19H19V76L11 85Z" fill="#0b1727" />
        {[[0, 1, 2, 6, 7], [0, 4, 5, 6, 7], [0, 1, 2, 3, 4], [0, 1, 5, 6, 7]].map((row, i) => (
          <g key={i} transform={`translate(0 ${22 + i * 17})`}>
            <path d="M11 0H113" stroke="#bd9661" strokeWidth="2" />
            {row.map(slot => (
              <g key={slot} transform={`translate(${20 + slot * 12} 0)`}>
                <path d="M-5-4-2-7H2L5-4V4L2 7H-2L-5 4Z" fill={slot > 4 ? "#b33c2c" : brass} />
                <path d="M-4-3-2-6H2L4-3-2-2V3L-4 1Z" fill={slot > 4 ? "#ef8761" : foil} />
              </g>
            ))}
          </g>
        ))}
        <path d="M114 10V86H12" stroke={shadow} strokeWidth="2" fill="none" />
        <path d="M13 92H115" stroke="#e09b49" strokeWidth="1.8" />
      </g>
      {[0, 1, 2].map(i => (
        <g key={i} transform={`translate(112 ${136 - i * 7}) rotate(-4)`}>
          <ellipse rx="21" ry="9" fill={shadow} stroke={ink} strokeWidth="1.3" />
          <ellipse cy="-4" rx="21" ry="9" fill={foil} stroke={shadow} strokeWidth="1.4" />
          <ellipse cy="-4" rx="16" ry="6" fill={brass} />
          <path d="M-14-4 0-8 12-4 0 0Z" fill={foil} />
        </g>
      ))}
      <g transform="translate(133 119) rotate(18)">
        <circle r="18" fill={brass} stroke={shadow} strokeWidth="2" />
        <circle r="14" fill={foil} stroke={shadow} />
        <path d="M-9-1 0-10 9-1 4 0 3 7-6 6-1 4-3-1Z" fill="#a75a21" />
      </g>
    </g>
  );
}

function Stars() {
  return (
    <>
      <path d="M12 27 135 19l9 118-117 17Z" fill="#9c6b36" opacity=".25" />
      <g transform="translate(78 82) rotate(9)">
        <path d="M-62-58H60V65H-62Z" fill={ink} />
        <path d="M-60-56H55V61H-60Z" fill="#213853" />
        <g stroke="#d7b066" strokeWidth="1" fill="none" opacity=".67">
          <circle r="49" /><circle r="35" />
          <path d="M-55-51H50V56H-55ZM-48 0H48M0-48V49M-34 35 34-35M-34-35 34 35" />
        </g>
        <path d="M-40-14-25-19-8-7 0 14 15 18 42 0M-24 37 0 14 19-17 37-36" fill="none" stroke={foil} strokeWidth="1.5" />
        {[[-40,-14],[-25,-19],[-8,-7],[0,14],[15,18],[42,0],[-24,37],[19,-17],[37,-36]].map(([x,y], i) => (
          <path key={i} transform={`translate(${x} ${y}) scale(${i % 3 ? .58 : 1})`} d="M0-10 2-2 9 0 2 2 0 10-2 2-9 0-2-2Z" fill="#ffdb82" />
        ))}
      </g>
      {/* Hinged brass dividers */}
      <g transform="translate(110 35) rotate(21)">
        <path d="M-6 0-32 117-18 88 2 14 27 89 42 111 6 0V-15H-6Z" fill="#bd782a" stroke={shadow} strokeWidth="2" />
        <path d="M-4 0-25 92-4 20 0 12 4 12 34 95 4 0V-14H-4Z" fill={foil} />
        <circle r="12" fill="#8d5125" stroke={ink} strokeWidth="1.5" />
        <circle cx="-1" cy="-2" r="8" fill={foil} /><circle r="4.3" fill={shadow} />
        <path d="M-14 43q15 7 30 0" fill="none" stroke={brass} strokeWidth="4" />
      </g>
    </>
  );
}

function WatchLamp() {
  return (
    <>
      <ellipse cx="79" cy="132" rx="62" ry="10" fill="#97643a" opacity=".26" />
      <path d="m20 115 104-19 23 32-104 23Z" fill="#a07a50" />
      <path d="m18 111 107-20 20 32-105 22Z" fill="#ebc683" stroke="#ac7848" strokeWidth="1.5" />
      <path d="m74 122 44-9m-42 13 52-11m-38 12 33-7" stroke="#ab6336" strokeWidth="2" />
      <path d="M35 75C-7 40 0 112 50 107l-4-11Q9 90 17 72l16 15Z" fill={ink} />
      <path d="M8 84Q2 52 35 73L21 68Q9 67 8 84Z" fill={brass} />
      <path d="M25 77 37 65l29 2 21 13 30-7 17-15 11 4-12 22-18 16-17 15-24 9-31-3-11-13Z" fill={ink} />
      <path d="m26 78 14-11 26 2 24 13 29-6 16-17 9 3-24 26-41 6-36-7Z" fill="#c8782f" />
      <path d="m39 69 29 4 9 6-31-2Zm36 24 45-5 20-23-23 16Z" fill="#ffdd8a" />
      <path d="m37 91 33 7 44-5-23 17-21 4-22-4Z" fill={dusk} />
      <path d="m41 88 32 7 33-5M44 109l23 7 23-5" stroke={brass} strokeWidth="2.5" fill="none" />
      <path d="m47 96 8 10 6-7 9 10 9-10 6 6 9-9" stroke={foil} strokeWidth="2" fill="none" />
      <path d="M41 72Q47 61 57 54l5-8 6 5v6l11 14Z" fill={shadow} />
      <path d="M43 69 55 55l5-7 2 9-5 15Z" fill={foil} />
      <g transform="translate(132 59)">
        <g className="ledger-flame">
          <path d="M0 2Q-21-2-12-27L-7-17Q-9-37 5-54 1-38 11-24 23-4 0 2Z" fill="#aa3222" />
          <path d="M-1 0Q-11-6-6-19L-3-13 3-39Q17-5-1 0Z" fill="#f6a127" />
          <path d="M0-2Q-7-6 2-24 10-2 0-2Z" fill="#fff5b0" />
        </g>
      </g>
    </>
  );
}

function Scales() {
  return (
    <>
      <ellipse cx="83" cy="139" rx="61" ry="9" fill="#8f6332" opacity=".23" />
      <path d="m80 13 6 15-2 11 6 78 20 11 6 10-80 2 11-12 19-11 10-78-3-12Z" fill={ink} />
      <path d="m78 42-9 74 8 2 4-75Z" fill={brass} />
      <path d="M46 128h62l-12-7-34-1Zm-4 5h69l3 4H38Z" fill="#c88031" />
      <path d="M45 132h63" fill="none" stroke={foil} strokeWidth="2" />
      <path d="M78 11C68 6 75-3 81 2s4 9-3 9Z" fill={shadow} />
      <path d="M11 28 80 22 144 28 148 35 83 32 12 36Z" fill={brass} stroke={ink} strokeWidth="2.4" />
      <path d="M14 29 78 24l65 5-1 2-59-4-69 5Z" fill={foil} />
      <circle cx="80" cy="28" r="12" fill="#9d5324" stroke={ink} strokeWidth="2" />
      <circle cx="80" cy="28" r="7" fill={foil} />
      <circle cx="80" cy="28" r="3" fill={shadow} />
      {[28, 132].map(x => (
        <g key={x} transform={`translate(${x} 32)`}>
          <path d="M-24 62 0 0l24 62M0 0v62" stroke={ink} strokeWidth="1.9" fill="none" />
          {x === 28 ? (
            <>
              <path d="M-17 63V42q2-9 9-10H9q8 3 8 12V63Z" fill={red} stroke={ink} strokeWidth="2" />
              <path d="M-16 43h32m-25-9v26m17-26v26" stroke={foil} strokeWidth="2.8" fill="none" />
            </>
          ) : (
            <path d="M-16 62V54H-11V46h6V39H6v7h6v8h5v8Z" fill={brass} stroke={shadow} strokeWidth="2" />
          )}
          <path d="M-27 59H27L16 70 0 74-18 69Z" fill={ink} />
          <path d="M-23 61H23L8 67H-9Z" fill={brass} />
          <path d="M-23 61H23" stroke={foil} strokeWidth="2" />
        </g>
      ))}
    </>
  );
}

const tools = { A: Census, B: Stars, C: WatchLamp, D: Scales };

export function LedgerTool({ tray }: { tray: TrayId }) {
  const Tool = tools[tray];
  return <svg viewBox="0 0 160 160" aria-hidden="true"><Tool /></svg>;
}

export function RecordSeal({ fresh }: { fresh: boolean }) {
  return (
    <svg className={`ledger-seal${fresh ? " fresh" : ""}`} viewBox="-40 -40 80 80" aria-hidden="true">
      <path d="M-31 10-38 0-32-14-33-22-21-28-13-36 2-34 14-37 28-26 31-16 37-9 35 8 29 14 28 24 15 31 7 37-6 33-19 36-28 23Z" fill="#69201d" />
      <path d="M-31 9-37-3-31-16-32-23-18-30-14-37 0-35 14-38 27-28 32-15 36-10 33 6 27 12 28 22 14 29 8 34-7 30-19 32-28 19Z" fill="#af3428" />
      <circle r="27" fill="#79251f" stroke="#d05638" strokeWidth="2" />
      <circle r="23" fill="#9e2a21" stroke="#581c19" strokeWidth="1.7" />
      <path d="M0-20 4-6 15-14 8-3 21 0 6 4 15 15 4 7 0 21-4 6-16 15-8 4-21 0-7-4-15-15-4-7Z" fill="#e4a052" />
      <circle r="4" fill="#ffdc8c" />
    </svg>
  );
}

function azimuth(angle: number, radius: number) {
  const radians = angle * Math.PI / 180;
  return [Math.sin(radians) * radius, -Math.cos(radians) * radius];
}

const graduations = Array.from({ length: 120 }, (_, index) => {
  const angle = index * 3;
  const major = angle % 15 === 0;
  return { angle, major, a: azimuth(angle, 119), b: azimuth(angle, major ? 108 : 114) };
});

const tracery = Array.from({ length: 24 }, (_, index) =>
  azimuth(index * 15, index % 2 === 0 ? 70 : 44).join(",")
).join(" ");

// Keep a continuous angle across north, including when the host receives
// a whole burst of turns in a single update.
function useContinuousAngle(angle: number) {
  const [current, setCurrent] = useState(angle);
  const delta = ((angle - current) % 360 + 540) % 360 - 180;
  if (delta !== 0) setCurrent(current + delta);
  return current;
}

export function BrassAstrolabe({ offset, sighting }: { offset: number; sighting: number | null }) {
  const id = "rim" + useId().replace(/:/g, "");
  const angle = useContinuousAngle(offset);
  return (
    <svg className="ledger-dial" viewBox="-134 -147 268 281" aria-hidden="true">
      <defs>
        <linearGradient id={id} x2=".63" y2="1">
          <stop stopColor="#8d542a" />
          <stop offset=".25" stopColor="#ffe69d" />
          <stop offset=".55" stopColor="#c08b46" />
          <stop offset=".78" stopColor="#ffda85" />
          <stop offset="1" stopColor="#97602d" />
        </linearGradient>
      </defs>
      <circle cy="-129" r="14" fill="none" stroke={brass} strokeWidth="6" />
      <circle cy="-129" r="15.5" fill="none" stroke={foil} strokeWidth="2" />
      <circle cy="3" r="129" fill="#673a1f" />
      <circle r="129" fill={`url(#${id})`} stroke="#f7c470" strokeWidth="2.5" />
      <circle r="122" fill="none" stroke={shadow} strokeWidth="1.4" />
      {graduations.map(({ angle, major, a, b }) => (
        <line key={angle} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#402913" strokeWidth={major ? 2.6 : 1.1} />
      ))}
      <circle r="88" fill={ink} stroke={shadow} strokeWidth="2" />
      <circle r="82" fill={dusk} stroke={foil} strokeWidth="1.4" />
      {["N", "E", "S", "W"].map((letter, index) => {
        const [x, y] = azimuth(index * 90, 98);
        return <text key={letter} x={x} y={y + 6} textAnchor="middle" fill={ink} fontWeight="bold" fontSize="19">{letter}</text>;
      })}
      {[45, 135, 225, 315].map(bearing => {
        const [x, y] = azimuth(bearing, 98);
        return <path key={bearing} transform={`translate(${x} ${y})`} d="M0-6 2-2 6 0 2 2 0 6-2 2-6 0-2-2Z" fill={shadow} />;
      })}
      <g className="ledger-rete" style={{ transform: `rotate(${angle}deg)` }}>
        <polygon points={tracery} fill={ink} stroke={brass} strokeWidth="2.2" />
        <circle r="57" fill="none" stroke={foil} opacity=".65" />
        <circle r="29" fill="none" stroke={foil} opacity=".55" />
        {Array.from({ length: 12 }, (_, index) => (
          <path key={index} transform={`rotate(${index * 30})`} d="M0-84 3-76 0-73-3-76Z" fill={foil} />
        ))}
        <path d="M0-104 11-21 8 10 0 103-8 10-11-21Z" fill={`url(#${id})`} stroke={shadow} strokeWidth="1.3" />
        <path d="M0-103 10-16 0 0-11-16Z" fill="#a73324" />
        <path d="M0-101 10-16 0-1Z" fill="#e46438" />
        <path d="M0 14 8 13 0 100Z" fill="#915123" />
      </g>
      {sighting !== null && (
        <g transform={`rotate(${sighting})`}>
          <path d="M0 0V-124" stroke={foil} strokeWidth="3" strokeDasharray="5 3" />
          <circle cy="-120" r="8" fill={red} stroke={ink} strokeWidth="2" />
          <circle cy="-120" r="4" fill="#fff2bf" className="ledger-flash" />
        </g>
      )}
      <circle r="16" fill={`url(#${id})`} stroke={shadow} strokeWidth="2" />
      <circle r="10" fill={ink} />
      <path d="M0-8 2-2 8 0 2 2 0 8-2 2-8 0-2-2Z" fill={foil} />
    </svg>
  );
}
