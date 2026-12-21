import { useId } from "react";

const crimson = { glint: "#FFA684", light: "#F45131", body: "#BF241A", shade: "#8B100D", edge: "#520807" };
const cobalt = { glint: "#A3DBFF", light: "#477EDF", body: "#244DAB", shade: "#163074", edge: "#0F1A44" };
const ochre = { glint: "#FFE7A4", light: "#F4B239", body: "#C17A18", shade: "#87460D", edge: "#592508" };
const forest = { glint: "#ADD6AC", light: "#48836B", body: "#215440", shade: "#123A2F", edge: "#09241B" };

// The outside is poured by hand. Only the impression made by the die is round.
const rim = "M64 8 C73 9 76 4 84 8 S91 17 97 19 C111 23 106 32 115 41 C124 50 118 56 120 64 C123 79 113 81 111 90 Q110 100 100 103 C91 105 93 115 80 114 C70 112 69 119 58 117 C49 116 51 111 39 112 Q28 111 24 101 C20 95 12 96 10 86 C8 76 12 75 7 67 Q3 61 9 51 C14 43 8 37 19 30 C27 26 24 17 37 15 C46 14 48 5 57 7 Z";

function Impression({ glyph }: { glyph: string }) {
  if (glyph === "Gate") {
    return (
      <>
        <path d="M-25 -21 H-15 V-13 H-6 V-23 H6 V-13 H15 V-21 H25 V-5 H22 V22 H10 V6 A10 10 0 0 0 -10 6 V22 H-22 V-5 H-25 Z" />
        <path d="M-22 -5 H22 M-16 21 V6 A16 16 0 0 1 16 6 V21 M-21 9 H-11 M11 9 H21"
          fill="none" stroke="#A55E24" strokeWidth="2.4" />
        <path d="M-25 -8 H25 M-22 20 H-11 M11 20 H22" strokeWidth="3" />
      </>
    );
  }
  if (glyph === "Quill") {
    return (
      <>
        <path d="M-15 11Q-20-12 8-21L24-25 18-9 8-5 15-5Q7 13-11 14L-20 24-24 21Z" />
        <path d="M-17 15Q3-6 15-17M-7 5l-1-9M-1-1l1-8M-8 6l8-1M-3 1l9-2" fill="none" stroke="#9B5822" strokeWidth="2.2" />
      </>
    );
  }
  if (glyph === "Check") {
    return <path d="M-27 0 L-18 -9 -6 4 20 -23 28 -14 -6 23Z" />;
  }
  if (glyph === "Crescent") {
    return (
      <g transform="rotate(-17)">
        <path d="M15 -29 A32 32 0 1 0 28 16 A27 27 0 0 1 15 -29Z" />
        <path d="M-22 -18 Q-34 9 -8 23 Q14 34 28 16 A32 32 0 0 1 -22 -18" fill="#B7702F" stroke="none" />
      </g>
    );
  }
  const rays = glyph === "Star-6" ? 6 : 8;
  const halfWidth = rays === 6 ? 8.5 : 5.5;
  return (
    <>
      {Array.from({ length: rays }, (_, index) => {
        const tip = rays === 8 && index % 2 === 1 ? -29 : -34;
        return (
          <g key={index} transform={`rotate(${index * 360 / rays})`}>
            <path d={`M0 0 L-${halfWidth} -14 0 ${tip} ${halfWidth} -14Z`} />
            <path d={`M0 0 V${tip} L${halfWidth} -14Z`} fill="#BA6927" fillOpacity=".72" stroke="none" />
          </g>
        );
      })}
      <circle r="7" />
      <circle r="4.5" fill="#892412" stroke="#FFDA7B" />
      <circle cx="-1.5" cy="-1.5" r="1.5" fill="#FFC491" stroke="none" />
    </>
  );
}

type SealProps = { glyph: string; wax: string; className?: string };

export function WaxSeal({ glyph, wax, className }: SealProps) {
  const id = useId();
  const color = wax === "Ochre" ? ochre : wax === "Cobalt" ? cobalt : wax === "Crimson" ? crimson : forest;
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 128 128">
      <defs>
        <path id={id + "rim"} d={rim} />
        <linearGradient id={id + "wax"} x1=".3" y1="0" x2=".7" y2="1">
          <stop stopColor={color.glint} />
          <stop offset=".13" stopColor={color.light} />
          <stop offset=".57" stopColor={color.body} />
          <stop offset=".82" stopColor={color.light} />
          <stop offset="1" stopColor={color.shade} />
        </linearGradient>
        <radialGradient id={id + "well"} cx=".55" cy=".7" r=".71">
          <stop stopColor={color.light} />
          <stop offset=".64" stopColor={color.body} />
          <stop offset=".93" stopColor={color.shade} />
          <stop offset="1" stopColor={color.edge} />
        </radialGradient>
        <linearGradient id={id + "gold"} gradientUnits="userSpaceOnUse" x1="-16" x2="18" y1="-25" y2="29">
          <stop stopColor="#FFF7C1" />
          <stop offset=".45" stopColor="#FFD278" />
          <stop offset=".64" stopColor="#FBB756" />
          <stop offset="1" stopColor="#FFF5B6" />
        </linearGradient>
      </defs>
      <use href={"#" + id + "rim"} fill="#391500" opacity=".28" transform="translate(2 7)" />
      <use href={"#" + id + "rim"} fill={color.edge} transform="translate(.5 3)" />
      <use href={"#" + id + "rim"} fill={`url(#${id}wax)`} stroke={color.shade} strokeWidth="1.2" />
      <g fill="none" strokeLinecap="round" stroke={color.glint}>
        <path d="M12 54 Q17 49 16 42 M20 36 Q24 34 28 28 M31 24 Q34 20 41 19 M48 15 Q54 9 62 12 M74 12 Q79 9 83 12 M97 23 L102 27" strokeWidth="2.7" />
        <path d="M13 60 l-.5 1 M18 79 q-3 7 3 10 M35 104 q3 3 8 2 M95 100 l5 -2 M114 55 l1 -5" strokeWidth="2" opacity=".65" />
      </g>
      <g transform="translate(64 62)">
        <circle cy="1.4" r="48" fill={color.shade} stroke={color.edge} strokeWidth="2" />
        <circle r="48" fill={`url(#${id}wax)`} stroke={color.light} strokeWidth="1.4" />
        <circle r="44" fill={`url(#${id}well)`} stroke={color.glint} strokeWidth="1.5" />
        <circle r="39" fill="none" stroke="#FFE5A0" strokeWidth="2.6" opacity=".8" strokeDasharray=".1 5.22" strokeLinecap="round" />
        <circle r="35.8" fill="none" stroke={color.edge} strokeWidth="1.3" opacity=".65" />
        <circle cy="1" r="35.8" fill="none" stroke={color.glint} opacity=".8" />
        <g fill={`url(#${id}gold)`} stroke="#FFE8AC" strokeLinejoin="round" strokeWidth="1.2"
          style={{ filter: "drop-shadow(0 2px 1px " + color.edge + ")" }}>
          <Impression glyph={glyph} />
        </g>
      </g>
    </svg>
  );
}

export function FoldedEnvelope({ number, sealed }: { number: string; sealed: boolean }) {
  const id = useId();
  return (
    <span aria-hidden="true" className="pointer-events-none relative block w-full">
      <svg className="w-full" viewBox="0 0 110 104">
        <defs>
          <linearGradient id={id + "fold"} x1="0" y1=".2" x2=".83" y2="1">
            <stop stopColor="#F6E1AA" />
            <stop offset=".54" stopColor="#BE925E" />
            <stop offset="1" stopColor="#F5DEB0" />
          </linearGradient>
          <linearGradient id={id + "leaf"} x1=".21" y1="0" x2=".83" y2="1">
            <stop stopColor="#FFF6D7" />
            <stop offset=".75" stopColor="#F1D7A6" />
            <stop offset="1" stopColor="#DAB67D" />
          </linearGradient>
        </defs>
        <path d="M3 6 L107 4 108 99 4 102Z" fill="#89562C" />
        <path d="M3 3 L107 2 107 97 3 99Z" fill={`url(#${id}fold)`} stroke="#BC8C53" strokeWidth="2" />
        <path d="M3 4 L6 91 M105 5 L106 95" stroke="#FFF2CB" strokeWidth="2" />
        <path d="M3 99 L47 37 Q55 30 62 37 L106 97Z" fill={`url(#${id}leaf)`} stroke="#946837" strokeWidth="1.4" />
        <path d="M5 98 L44 44 M65 43 L104 96" fill="none" stroke="#FFF3CC" strokeWidth="2" />
        <path d="M3 5 L106 3 66 48 Q55 57 46 50Z" fill="#70441F" opacity=".42" />
        <path d="M3 3 L107 2 63 43 Q56 49 48 44Z" fill={`url(#${id}leaf)`} stroke="#AB804C" strokeWidth="1.5" />
        <path d="M6 4 L103 3 M6 7 L48 45" fill="none" stroke="#FFF7DE" strokeWidth="2" />
        <text x="55" y="91" textAnchor="middle" fontWeight="700" fontSize="46" fill="#412616">{number}</text>
      </svg>
      {sealed && <WaxSeal glyph="Check" wax="Forest" className="anim-stamp-slam absolute top-[8%] left-[28%] w-[44%]" />}
    </span>
  );
}

// Small copperplate vignette printed into the foot of the slip.
export function GateEtching() {
  const id = useId();
  return (
    <svg viewBox="0 0 320 72" aria-hidden="true" className="clear-both w-full mix-blend-multiply">
      <defs>
        <pattern id={id + "hatch"} patternUnits="userSpaceOnUse" width="3" height="4">
          <path d="M0 4 L3 0" stroke="#714222" strokeWidth=".85" />
        </pattern>
        <g id={id + "tower"} strokeLinejoin="round">
          <path d="M0 61 L2 22 19 24 21 64Z" fill="#DEA567" />
          <path d="M19 24 L26 21 29 63 21 64Z" fill="#99603D" />
          <path d="M1 27 L20 28 26 25 M2 34 l12 1 M1 42 h7 m6 0 h6 M1 56 h8 m4 -6 h6 M7 27 v7 M14 35 v6 M4 42 v5 M9 50 v6" strokeWidth=".65" />
          <path d="M0 22 V14 H5 V18 L9 18 V14 H14 V18 H17 V14 H21 V17 L24 16 V12 L27 13 V21 L19 24Z" fill="#E5B878" />
          <path d="M7 31 v6 m7 -6 v6 M24 30 v5" strokeWidth="2" />
          <path d="M1 22 L19 24 26 21" strokeWidth="2" />
          <path d="M0 63 L3 34 8 44 6 61Z" fill={`url(#${id}hatch)`} stroke="none" />
        </g>
      </defs>
      <g stroke="#774124" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M1 54 Q26 54 57 43 T104 44 L121 39 M198 45 L221 40 234 41 Q258 30 276 38 L303 46 319 49 M223 37 q29 -13 58 -5 M13 56 l46 -9 21 -2" strokeWidth=".8" />
        <path d="M40 65 L40 54 55 54 55 48 64 48 64 45 78 45 78 50 91 50 91 42 101 42 101 47 114 47 114 37 208 37 208 51 213 51 213 45 222 45 222 38 Q231 22 240 38 L240 46 254 46 254 50 273 50 273 64Z" fill="#E7BE89" />
        <path d="M40 64 V56 H56 V51 H65 V48 H70 V53 H89 V55 H101 V49 H115 V62 H208 V56 H229 V48 H239 V51 H254 V53 H274 V64Z" fill={`url(#${id}hatch)`} stroke="none" />
        <path d="M43 56 h10 m14 -8 h8 m19 -4 h6 m120 -6 h21 m-10 -13 v5 M226 42 v4 m5 -4 v4 m5 -4 v4 m9 3 v3 m4 -3 v3 M84 49 V41 L88 37 92 42" />
        <path d="M138 65 V38 H145 V32 H150 V36 H157 V32 H163 V36 H170 V32 H175 V38 H182 V65Z" fill="#E6B378" />
        <path d="M144 64 V52 A16 16 0 0 1 176 52 V64 M139 38 H181 M140 41 H149 M171 41 H180 M140 52 h4 m32 0 h4 M160 37 V43 M149 41 L152 45 M171 41 L168 45" />
        <path d="M148 64 V54 A12 12 0 0 1 172 54 V64Z" fill="#754325" />
        <path d="M151 63 V55 Q152 45 161 45 Q154 47 154 55 V63Z" stroke="none" fill="#F8D9A2" />
        <use href={"#" + id + "tower"} x="114" />
        <use href={"#" + id + "tower"} transform="translate(206) scale(-1 1)" />
        <path d="M8 66 Q53 60 101 63 L113 60 143 63 M22 69 L72 67 97 68 122 65 M140 70 l18 -8 9 1 -6 6 M171 65 l37 -4 42 2 17 -3 39 6 M186 68 l40 -2 33 2 26 -1 M210 70 l16 -1" />
        <path d="M62 63 Q66 46 57 30 M60 63 Q64 47 57 30 M57 30 Q48 20 34 35 Q47 29 57 30 Q48 27 44 43 Q49 34 57 30 Q58 21 69 19 Q61 23 57 30 Q73 21 81 37 Q68 30 57 30 Q67 30 71 42 Q61 33 57 30 Q56 20 44 17 Q53 23 57 30Z" fill="#865331" />
        <path d="M220 23 h28 q6 -8 17 -6 q11 -11 27 0 l13 1 M260 22 h22 M69 14 h9 q6 -7 14 -3 q7 2 13 1 M88 18 h8" />
      </g>
    </svg>
  );
}
