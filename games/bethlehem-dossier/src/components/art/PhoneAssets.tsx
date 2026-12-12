import React, { useId } from "react";
import type { TrayId } from "../../../shared/types";
import { DispatchGlyphIcon, polar, starFacets, starOutline, toPoints } from "./RisoIcons";

/*
 * Style-D phone asset suite: crests, tray emblems, UI glyphs, gift chests,
 * the Act 3 ridge beacon and the debrief medallions.
 *
 * Conventions (shared with the rest of src/components/art):
 * - Flat, hard-edged shapes with one lit facet and one shaded facet.
 * - Animated groups pivot on their local origin. Put the position on a parent
 *   <g transform="translate(...)"> and the "anim-*" class on a child <g>.
 * - Small UI glyphs draw their main strokes in currentColor so they adapt to
 *   the button text colour. Illustrations use the fixed palette below.
 */

const NAVY = "#0B1628";
const NAVY_DEEP = "#060D18";
const NAVY_CARD = "#12213A";
const CREAM = "#F4E7CE";
const CREAM_MUTED = "#DFCFAF";
const GOLD = "#E5A024";
const GOLD_BRIGHT = "#F7C65E";
const GOLD_SHADE = "#B07A16";
const CRIMSON = "#B8282E";
const CRIMSON_DARK = "#7E191E";
const VIOLET = "#A78BFA";

/* ── Shared geometry ─────────────────────────────────────────────────── */

/** Regular polygon centred on (0, 0). Rotation is in degrees from north. */
function regularPolygon(sides: number, radius: number, rotationDeg = 0) {
  return toPoints(Array.from({ length: sides }, (_, i) => polar(0, 0, radius, rotationDeg + (360 / sides) * i)));
}

/** Ring that alternates between two radii: the soft drip edge of pressed wax. */
function alternatingRing(points: number, outer: number, inner: number) {
  return toPoints(
    Array.from({ length: points * 2 }, (_, i) => polar(0, 0, i % 2 === 0 ? outer : inner, (180 / points) * i))
  );
}

/** SVG ids must be unique per instance. React ids contain colons, which break url(#id). */
function useSvgId() {
  return `pa${useId().replace(/:/g, "")}`;
}

/** Bevelled star centred on (0, 0): each ray has a bright half and a shaded half. */
const BevelStar: React.FC<{ outer: number; inner: number; rays?: number; edge?: number }> = ({
  outer,
  inner,
  rays = 8,
  edge = 1.5
}) => (
  <g>
    <polygon
      points={starOutline(0, 0, rays, outer, inner)}
      fill={NAVY}
      stroke={NAVY}
      strokeWidth={edge}
      strokeLinejoin="miter"
    />
    {starFacets(0, 0, rays, outer, inner).map((facet, i) => (
      <g key={i}>
        <polygon points={facet.lit} fill={GOLD_BRIGHT} />
        <polygon points={facet.shade} fill={GOLD} />
      </g>
    ))}
  </g>
);

/** Crimson wax seal centred on (0, 0) with an embossed 8-point star. */
const WaxSealMark: React.FC<{ radius: number }> = ({ radius }) => (
  <g>
    <polygon
      points={alternatingRing(14, radius, radius * 0.84)}
      fill={CRIMSON_DARK}
      stroke={NAVY}
      strokeWidth={radius * 0.08}
      strokeLinejoin="round"
    />
    <polygon points={regularPolygon(8, radius * 0.78, 22.5)} fill={CRIMSON} />
    <polygon
      points={regularPolygon(8, radius * 0.56, 22.5)}
      fill="none"
      stroke={CRIMSON_DARK}
      strokeWidth={radius * 0.08}
    />
    <polygon points={starOutline(0, 0, 8, radius * 0.42, radius * 0.17)} fill={GOLD_BRIGHT} />
    <circle cx={-radius * 0.38} cy={-radius * 0.38} r={radius * 0.08} fill={CREAM} opacity="0.7" />
  </g>
);

/* ── Landing crest ───────────────────────────────────────────────────── */

/** Stepped Monument-Valley masonry block that frames the crest archway. */
const CREST_MASONRY = "30,90 30,56 36,56 36,46 44,46 44,36 76,36 76,46 84,46 84,56 90,56 90,90";
const CREST_MASONRY_SHADE = "60,36 76,36 76,46 84,46 84,56 90,56 90,90 60,90";
const CREST_ARCH_CENTRE = { x: 60, y: 64 };
const CREST_ARCH_INNER = 13;
const CREST_ARCH_OUTER = 19;
const CREST_VOUSSOIR_JOINTS = [1, 2, 3, 4].map((i) => {
  const deg = -90 + 36 * i;
  return {
    inner: polar(CREST_ARCH_CENTRE.x, CREST_ARCH_CENTRE.y, CREST_ARCH_INNER, deg),
    outer: polar(CREST_ARCH_CENTRE.x, CREST_ARCH_CENTRE.y, CREST_ARCH_OUTER, deg)
  };
});

export const ArchiveCrestSvg: React.FC<{ className?: string }> = ({ className = "h-24 w-24" }) => {
  const id = useSvgId();
  return (
    <svg viewBox="0 0 120 120" className={className} role="img" aria-label="Archive crest: star under a stone archway">
      <defs>
        <radialGradient id={`${id}-sky`} cx="50%" cy="35%" r="75%">
          <stop offset="0%" stopColor="#1C3156" />
          <stop offset="100%" stopColor={NAVY_DEEP} />
        </radialGradient>
      </defs>

      {/* Rotating dotted compass halo: 60 dots, one cardinal diamond per quarter */}
      <g transform="translate(60 60)">
        <g className="anim-spin-slow">
          <circle
            r="55"
            fill="none"
            stroke={GOLD}
            strokeWidth="1.8"
            strokeLinecap="round"
            pathLength={60}
            strokeDasharray="0.001 1"
          />
          {[0, 90, 180, 270].map((deg) => (
            <g key={deg} transform={`rotate(${deg})`}>
              <polygon
                points="0,-59.5 2.8,-55 0,-50.5 -2.8,-55"
                fill={deg === 0 ? CRIMSON : GOLD_BRIGHT}
                stroke={NAVY}
                strokeWidth="0.8"
              />
            </g>
          ))}
        </g>
      </g>

      <circle cx="60" cy="60" r="48" fill={NAVY} stroke={GOLD} strokeWidth="1.6" />
      <circle cx="60" cy="60" r="44.5" fill="none" stroke={GOLD} strokeOpacity="0.45" strokeWidth="0.6" />

      {/* Stepped stone archway */}
      <polygon points={CREST_MASONRY} fill={NAVY_CARD} />
      <polygon points={CREST_MASONRY_SHADE} fill={NAVY_DEEP} opacity="0.6" />
      <polygon points={CREST_MASONRY} fill="none" stroke={GOLD} strokeWidth="1.4" strokeLinejoin="miter" />
      <path d="M 41 64 A 19 19 0 0 1 79 64" fill="none" stroke={GOLD} strokeWidth="0.9" />
      {CREST_VOUSSOIR_JOINTS.map(({ inner, outer }, i) => (
        <line key={i} x1={inner[0]} y1={inner[1]} x2={outer[0]} y2={outer[1]} stroke={GOLD} strokeWidth="0.9" />
      ))}
      <polygon points="57.5,44.6 62.5,44.6 61.6,51 58.4,51" fill={CRIMSON} stroke={NAVY} strokeWidth="0.6" />
      <path d="M 47 90 L 47 64 A 13 13 0 0 1 73 64 L 73 90 Z" fill={`url(#${id}-sky)`} stroke={GOLD} strokeWidth="1.2" />

      {/* Pulsing 8-point star inside the arch */}
      <circle cx="52" cy="58" r="0.9" fill={CREAM} className="anim-twinkle" />
      <circle cx="68" cy="83" r="0.8" fill={CREAM} className="anim-twinkle" style={{ animationDelay: "1.6s" }} />
      <g transform="translate(60 71)">
        <g className="anim-star">
          <BevelStar outer={10} inner={4.2} edge={1.2} />
          <circle r="2.2" fill={CRIMSON} stroke={NAVY} strokeWidth="0.6" />
        </g>
      </g>

      {/* Plinth steps */}
      <polygon points="28,90 92,90 92,94 28,94" fill={GOLD} stroke={NAVY} strokeWidth="0.8" />
      <line x1="28" y1="90.6" x2="92" y2="90.6" stroke={GOLD_BRIGHT} strokeWidth="0.8" />
      <polygon points="44,86 76,86 76,90 44,90" fill={GOLD_SHADE} stroke={NAVY} strokeWidth="0.6" />

      {/* Crimson wax seal with ribbon tails, pressed over the crest rim */}
      <polygon points="54,104 50,117 54.5,114 57.5,118 58.5,106" fill={CRIMSON_DARK} stroke={NAVY} strokeWidth="0.6" />
      <polygon points="66,104 70,117 65.5,114 62.5,118 61.5,106" fill={CRIMSON_DARK} stroke={NAVY} strokeWidth="0.6" />
      <g transform="translate(60 99)">
        <WaxSealMark radius={11} />
      </g>
    </svg>
  );
};

/* ── Lobby standby illustration ──────────────────────────────────────── */

/** Faceted flame centred on its base (0, 0), drawn for the clay lamp. */
const LAMP_FLAME_OUTER = "M 0 -15 C 4.2 -10.5 6.2 -6.8 5 -3 A 5.2 5.2 0 0 1 -5 -3 C -6.2 -6.8 -4.2 -10.5 0 -15 Z";
const LAMP_FLAME_INNER = "M 0 -9.6 C 2.2 -7.2 3 -5 2.3 -2.7 A 2.4 2.4 0 0 1 -2.3 -2.7 C -3 -5 -2.2 -7.2 0 -9.6 Z";

const SKY_SPARKLES = [
  { x: 198, y: 18, delay: "0s" },
  { x: 168, y: 34, delay: "1.4s" },
  { x: 222, y: 44, delay: "2.6s" },
  { x: 140, y: 16, delay: "0.8s" }
];

const FourPointSparkle: React.FC<{ size: number }> = ({ size }) => (
  <polygon
    points={toPoints([
      [0, -size],
      [size * 0.25, -size * 0.25],
      [size, 0],
      [size * 0.25, size * 0.25],
      [0, size],
      [-size * 0.25, size * 0.25],
      [-size, 0],
      [-size * 0.25, -size * 0.25]
    ])}
    fill={CREAM}
  />
);

export const DeskStandbySvg: React.FC<{ className?: string }> = ({
  className = "mx-auto h-28 w-full max-w-[280px]"
}) => {
  const id = useSvgId();
  return (
    <svg viewBox="0 0 240 120" className={className} role="img" aria-label="Oil lamp burning beside a sealed dossier scroll">
      <defs>
        <radialGradient id={`${id}-lamp-glow`}>
          <stop offset="0%" stopColor={GOLD_BRIGHT} stopOpacity="0.55" />
          <stop offset="100%" stopColor={GOLD} stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}-star-glow`}>
          <stop offset="0%" stopColor={GOLD_BRIGHT} stopOpacity="0.5" />
          <stop offset="100%" stopColor={GOLD_BRIGHT} stopOpacity="0" />
        </radialGradient>
      </defs>

      {SKY_SPARKLES.map((s) => (
        <g key={s.x} transform={`translate(${s.x} ${s.y})`}>
          <g className="anim-twinkle" style={{ animationDelay: s.delay }}>
            <FourPointSparkle size={2.6} />
          </g>
        </g>
      ))}

      {/* Arched window with the guiding star */}
      <path d="M 30 78 L 30 40 A 22 22 0 0 1 74 40 L 74 78 Z" fill={NAVY_DEEP} stroke={GOLD} strokeWidth="1.2" />
      <circle cx="40" cy="34" r="0.9" fill={CREAM} className="anim-twinkle" />
      <circle cx="64" cy="28" r="0.8" fill={CREAM} className="anim-twinkle" style={{ animationDelay: "2s" }} />
      <circle cx="62" cy="62" r="0.8" fill={CREAM} className="anim-twinkle" style={{ animationDelay: "1s" }} />
      <g transform="translate(52 44)">
        <g className="anim-lantern">
          <circle r="18" fill={`url(#${id}-star-glow)`} />
        </g>
        <g className="anim-star">
          <BevelStar outer={9} inner={3.8} edge={1} />
        </g>
      </g>

      {/* Dashed sightline from the star to the dossier */}
      <line
        x1="58"
        y1="49"
        x2="104"
        y2="66"
        stroke={GOLD_BRIGHT}
        strokeOpacity="0.55"
        strokeWidth="0.9"
        strokeDasharray="8 4"
        className="anim-dash"
      />

      {/* Breathing lamp glow sits behind the desk */}
      <g transform="translate(170 64)">
        <g className="anim-lantern">
          <circle r="40" fill={`url(#${id}-lamp-glow)`} />
        </g>
      </g>

      {/* Desk */}
      <polygon points="18,78 222,78 232,88 8,88" fill={NAVY_CARD} stroke={GOLD} strokeWidth="1.2" strokeLinejoin="miter" />
      <polygon points="8,88 232,88 232,96 8,96" fill={NAVY_DEEP} stroke={GOLD} strokeWidth="1.2" />
      <line x1="19" y1="78.8" x2="221" y2="78.8" stroke={GOLD_BRIGHT} strokeOpacity="0.6" strokeWidth="0.8" />

      {/* Rolled dossier scroll tied with a crimson ribbon */}
      <rect x="76" y="70.5" width="6" height="3" fill={GOLD} stroke={NAVY} strokeWidth="0.6" />
      <rect x="128" y="70.5" width="6" height="3" fill={GOLD} stroke={NAVY} strokeWidth="0.6" />
      <rect x="82" y="66" width="46" height="12" fill={CREAM} />
      <rect x="82" y="73" width="46" height="5" fill={CREAM_MUTED} />
      <rect x="82" y="66" width="46" height="12" fill="none" stroke={NAVY} strokeWidth="1" />
      <ellipse cx="82" cy="72" rx="3" ry="6" fill={CREAM_MUTED} stroke={NAVY} strokeWidth="1" />
      <ellipse cx="128" cy="72" rx="3" ry="6" fill={CREAM} stroke={NAVY} strokeWidth="1" />
      <ellipse cx="128" cy="72" rx="1.3" ry="3" fill="none" stroke={GOLD_SHADE} strokeWidth="0.8" />
      <rect x="103" y="66" width="4" height="12" fill={CRIMSON} />
      <g transform="translate(105 72)">
        <WaxSealMark radius={5} />
      </g>

      {/* Herodian clay oil lamp with a flickering flame at the spout */}
      <g transform="translate(166 78)">
        <path d="M -17 -7 Q -25 -9 -21.5 -2.5" fill="none" stroke={GOLD_SHADE} strokeWidth="2" />
        <polygon points="5,-9 20,-8 21,-4 5,-3" fill={GOLD} stroke={NAVY} strokeWidth="1" strokeLinejoin="round" />
        <ellipse cx="-4" cy="-6" rx="14" ry="6" fill={GOLD} stroke={NAVY} strokeWidth="1" />
        <path d="M -18 -6 A 14 6 0 0 0 10 -6 Z" fill={GOLD_SHADE} />
        <ellipse cx="-4" cy="-6" rx="14" ry="6" fill="none" stroke={NAVY} strokeWidth="1" />
        <ellipse cx="-5" cy="-9" rx="3.5" ry="1.2" fill={NAVY} />
        <g transform="translate(20 -8.5)">
          <g className="anim-torch">
            <path d={LAMP_FLAME_OUTER} fill={GOLD} />
            <path d={LAMP_FLAME_INNER} fill={CRIMSON} />
            <path d="M 0 -5.5 L 1 -2.6 L 0 -1.4 L -1 -2.6 Z" fill={GOLD_BRIGHT} />
          </g>
        </g>
      </g>
    </svg>
  );
};

/* ── Tray emblems (replace ● ★ ▲ ◆) ──────────────────────────────────── */

const TrayEmblemA: React.FC = () => (
  <>
    {/* Census scroll sheet with rolled ends */}
    <rect x="4" y="4.5" width="11" height="14" fill={CREAM} />
    <rect x="9.5" y="4.5" width="5.5" height="14" fill={CREAM_MUTED} />
    <rect x="4" y="4.5" width="11" height="14" fill="none" stroke={NAVY} strokeWidth="1.1" />
    <path d="M 6 8.5 H 12.5 M 6 11 H 12.5 M 6 13.5 H 10" stroke={NAVY} strokeWidth="0.9" />
    <rect x="3" y="3" width="13" height="2.6" rx="1.3" fill={GOLD} stroke={NAVY} strokeWidth="1" />
    <rect x="3" y="17.4" width="13" height="2.6" rx="1.3" fill={GOLD} stroke={NAVY} strokeWidth="1" />
    {/* Carpenter's square and plumb bob */}
    <polygon points="12,11 14.6,11 14.6,19.4 22,19.4 22,22 12,22" fill={GOLD_BRIGHT} stroke={NAVY} strokeWidth="1" />
    <line x1="19" y1="2" x2="19" y2="11.5" stroke={NAVY} strokeWidth="0.9" />
    <polygon points="19,11 21.2,14.2 19,17.5 16.8,14.2" fill={CRIMSON} stroke={NAVY} strokeWidth="0.9" />
  </>
);

const ASTROLABE_TICKS = Array.from({ length: 8 }, (_, i) => ({
  from: polar(12, 13, 7.1, i * 45 + 22.5),
  to: polar(12, 13, 9, i * 45 + 22.5)
}));
const ASTROLABE_ALIDADE = { from: polar(12, 13, 8.8, 60), to: polar(12, 13, 8.8, 240) };

const TrayEmblemB: React.FC = () => (
  <>
    <circle cx="12" cy="3.2" r="1.8" fill="none" stroke={GOLD} strokeWidth="1.2" />
    <circle cx="12" cy="13" r="9.5" fill={GOLD} />
    <path d="M 12 3.5 A 9.5 9.5 0 0 0 12 22.5 Z" fill={GOLD_BRIGHT} />
    <circle cx="12" cy="13" r="9.5" fill="none" stroke={NAVY} strokeWidth="1.1" />
    {ASTROLABE_TICKS.map(({ from, to }, i) => (
      <line key={i} x1={from[0]} y1={from[1]} x2={to[0]} y2={to[1]} stroke={NAVY} strokeWidth="0.8" />
    ))}
    <circle cx="12" cy="13" r="6.6" fill={NAVY} />
    <line
      x1={ASTROLABE_ALIDADE.from[0]}
      y1={ASTROLABE_ALIDADE.from[1]}
      x2={ASTROLABE_ALIDADE.to[0]}
      y2={ASTROLABE_ALIDADE.to[1]}
      stroke={CRIMSON}
      strokeWidth="1.3"
    />
    <g transform="translate(12 13)">
      <polygon points={starOutline(0, 0, 8, 5.4, 2.2)} fill={GOLD_BRIGHT} />
      <circle r="1.2" fill={CRIMSON} />
    </g>
  </>
);

const TrayEmblemC: React.FC = () => (
  <>
    {/* Stepped Bethlehem arch */}
    <path
      d="M 3 22 L 3 10 L 5 10 L 5 7 L 8 7 L 8 4 L 16 4 L 16 7 L 19 7 L 19 10 L 21 10 L 21 22 Z"
      fill={NAVY_CARD}
      stroke={GOLD}
      strokeWidth="1.1"
      strokeLinejoin="miter"
    />
    <polygon points="11,6.4 13,6.4 12.6,8.5 11.4,8.5" fill={CRIMSON} />
    <path d="M 7.5 22 L 7.5 13 A 4.5 4.5 0 0 1 16.5 13 L 16.5 22 Z" fill={NAVY_DEEP} stroke={GOLD} strokeWidth="0.9" />
    {/* Hanging olive-oil lantern */}
    <circle cx="12" cy="16.5" r="4.6" fill={GOLD_BRIGHT} opacity="0.25" />
    <line x1="12" y1="8.6" x2="12" y2="12.2" stroke={GOLD_BRIGHT} strokeWidth="0.8" />
    <polygon points="10.6,12.2 13.4,12.2 14.4,14 9.6,14" fill={GOLD_SHADE} stroke={NAVY} strokeWidth="0.6" />
    <polygon points="9.6,14 14.4,14 13.6,19 10.4,19" fill={GOLD} stroke={NAVY} strokeWidth="0.8" />
    <polygon points="12,14.8 13,16.7 12,18.4 11,16.7" fill={CRIMSON} />
    <rect x="10" y="19" width="4" height="1.1" fill={GOLD_SHADE} />
  </>
);

const TrayEmblemD: React.FC = () => (
  <>
    <rect x="11.2" y="5" width="1.6" height="12" fill={GOLD} />
    <rect x="3" y="6" width="18" height="1.6" fill={GOLD_BRIGHT} stroke={NAVY} strokeWidth="0.7" />
    <circle cx="12" cy="4.2" r="1.4" fill={GOLD_BRIGHT} stroke={NAVY} strokeWidth="0.8" />
    <path d="M 4.5 7.6 L 2.5 12.5 M 4.5 7.6 L 6.5 12.5 M 19.5 7.6 L 17.5 12.5 M 19.5 7.6 L 21.5 12.5" stroke={GOLD} strokeWidth="0.8" />
    <polygon points="1.8,12.5 7.2,12.5 6,14.6 3,14.6" fill={GOLD} stroke={NAVY} strokeWidth="0.8" />
    <polygon points="16.8,12.5 22.2,12.5 21,14.6 18,14.6" fill={GOLD} stroke={NAVY} strokeWidth="0.8" />
    <g transform="translate(12 18.4)">
      <WaxSealMark radius={4.4} />
    </g>
  </>
);

const TRAY_EMBLEMS: Record<TrayId, { label: string; Art: React.FC }> = {
  A: { label: "Census scroll and plumb-square", Art: TrayEmblemA },
  B: { label: "Brass astrolabe star-wheel", Art: TrayEmblemB },
  C: { label: "Olive-oil lantern under the Bethlehem arch", Art: TrayEmblemC },
  D: { label: "Brass balance scale and wax seal", Art: TrayEmblemD }
};

export const TrayEmblemIcon: React.FC<{ tray: TrayId; className?: string }> = ({
  tray,
  className = "h-5 w-5 shrink-0"
}) => {
  const { label, Art } = TRAY_EMBLEMS[tray];
  return (
    <svg viewBox="0 0 24 24" className={className} role="img" aria-label={`Tray ${tray}: ${label}`}>
      <Art />
    </svg>
  );
};

/* ── UI action glyphs (20 × 20, currentColor + fixed accents) ────────── */

export type UiActionName =
  | "dossier"
  | "guided"
  | "expert"
  | "hints"
  | "audioOn"
  | "audioOff"
  | "verifiedStamp"
  | "claimHand"
  | "peekEye"
  | "pinTack"
  | "magiFire"
  | "escapeTrail"
  | "giftChests";

const SPEAKER = "2.5,7.5 6,7.5 10.5,3.5 10.5,16.5 6,12.5 2.5,12.5";

const UI_ACTION_ART: Record<UiActionName, React.ReactNode> = {
  dossier: (
    <>
      <path d="M 2 4.5 L 7.5 4.5 L 9 6.5 L 18 6.5 L 18 16.5 L 2 16.5 Z" fill="currentColor" fillOpacity="0.18" />
      <path d="M 2 4.5 L 7.5 4.5 L 9 6.5 L 18 6.5 L 18 16.5 L 2 16.5 Z" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M 2 9 H 18" stroke="currentColor" strokeWidth="1.2" />
      <polygon points={regularPolygon(8, 2.8, 22.5)} transform="translate(14 13)" fill={CRIMSON} />
    </>
  ),
  guided: (
    <>
      <circle cx="10" cy="10" r="7.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <polygon points="10,3.8 12.3,10 7.7,10" fill={CRIMSON} />
      <polygon points="7.7,10 12.3,10 10,16.2" fill="currentColor" />
      <circle cx="10" cy="10" r="1.1" fill={CREAM} />
    </>
  ),
  expert: (
    <>
      <circle cx="8.5" cy="8.5" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M 8.5 5.6 V 11.4 M 5.6 8.5 H 11.4" stroke="currentColor" strokeWidth="0.9" />
      <path d="M 12.8 12.8 L 17.6 17.6" stroke={CRIMSON} strokeWidth="2.8" strokeLinecap="square" />
    </>
  ),
  hints: (
    <>
      <path d="M 10 2 C 14 6.5 15.5 10 14 13.5 A 4.3 4.3 0 0 1 6 13.5 C 4.5 10 6 6.5 10 2 Z" fill="currentColor" />
      <path d="M 10 7.5 C 12 9.6 12.6 11.4 11.9 13.2 A 2 2 0 0 1 8.1 13.2 C 7.4 11.4 8 9.6 10 7.5 Z" fill={CRIMSON} />
      <path d="M 4 16.4 L 16 16.4 L 14 18.8 L 6 18.8 Z" fill="currentColor" />
    </>
  ),
  audioOn: (
    <>
      <polygon points={SPEAKER} fill="currentColor" />
      <path d="M 13 6.8 Q 15.4 10 13 13.2" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path d="M 15.3 4.2 Q 19.6 10 15.3 15.8" fill="none" stroke={GOLD} strokeWidth="1.5" />
    </>
  ),
  audioOff: (
    <>
      <polygon points={SPEAKER} fill="currentColor" />
      <path d="M 13 7 L 18 13 M 18 7 L 13 13" stroke={CRIMSON} strokeWidth="1.8" strokeLinecap="square" />
    </>
  ),
  verifiedStamp: (
    <g transform="translate(10 10)">
      <polygon points={regularPolygon(8, 9, 22.5)} fill={CRIMSON} stroke={NAVY} strokeWidth="0.9" />
      <polygon points={regularPolygon(8, 6.6, 22.5)} fill="none" stroke={GOLD_BRIGHT} strokeWidth="0.8" />
      <path d="M -3.6 0.2 L -1 2.8 L 3.8 -2.6" fill="none" stroke={CREAM} strokeWidth="1.8" strokeLinecap="square" />
    </g>
  ),
  claimHand: (
    <>
      {/* Stepped fingertips read as an open hand even at 16 px */}
      <path
        d="M 5 11 L 5 5 L 7 5 L 7 3 L 9.4 3 L 9.4 2.6 L 11.8 2.6 L 11.8 3.6 L 14.2 3.6 L 14.2 6 L 15.6 6 L 15.6 13.6 L 13 17.8 L 7.2 17.8 L 5 14.6 L 2.4 10.6 L 3.8 9.4 Z"
        fill="currentColor"
      />
      <path d="M 7.6 5.2 V 10 M 10.6 4 V 10 M 13.4 5.2 V 10" stroke={NAVY} strokeOpacity="0.55" strokeWidth="0.7" />
      <rect x="7.2" y="17" width="5.8" height="2" fill={CRIMSON} />
    </>
  ),
  peekEye: (
    <>
      <path d="M 1.5 10 Q 10 2.5 18.5 10 Q 10 17.5 1.5 10 Z" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="10" cy="10" r="3.3" fill="currentColor" />
      <circle cx="10" cy="10" r="1.4" fill={CRIMSON} />
    </>
  ),
  pinTack: (
    <>
      <line x1="10" y1="10.5" x2="10" y2="19" stroke="currentColor" strokeWidth="1.6" />
      <polygon points="6,1.5 14,1.5 12.6,4.8 15,10.5 5,10.5 7.4,4.8" fill={CRIMSON} stroke={NAVY} strokeWidth="0.8" />
      <rect x="7.9" y="2.4" width="1.3" height="2.2" fill={CREAM} opacity="0.6" />
    </>
  ),
  magiFire: (
    <>
      <path d="M 10 1.8 C 13.6 5 14.6 7.6 13.4 10.5 L 6.6 10.5 C 5.4 7.6 6.4 5 10 1.8 Z" fill={CRIMSON} />
      <path d="M 10 5.6 C 11.6 7.2 12 8.6 11.4 10.5 L 8.6 10.5 C 8 8.6 8.4 7.2 10 5.6 Z" fill={GOLD_BRIGHT} />
      <polygon points="4.5,10.5 15.5,10.5 13.5,13 6.5,13" fill="currentColor" />
      <path d="M 8 13 L 6 18.5 M 12 13 L 14 18.5 M 4 18.5 H 16" stroke="currentColor" strokeWidth="1.5" />
    </>
  ),
  escapeTrail: (
    <>
      <path
        d="M 3.5 16 C 6 10 9 15 11 9 S 14.5 6 15.6 5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeDasharray="2 1.8"
      />
      <circle cx="3.5" cy="16" r="2.3" fill={CRIMSON} />
      <polygon points="16.5,0.8 17.5,3 19.7,4 17.5,5 16.5,7.2 15.5,5 13.3,4 15.5,3" fill="currentColor" />
    </>
  ),
  giftChests: (
    <>
      <path d="M 3 8.5 L 3 6.5 Q 3 3.5 6 3.5 L 14 3.5 Q 17 3.5 17 6.5 L 17 8.5 Z" fill="currentColor" />
      <rect x="3" y="9.5" width="14" height="8" fill="currentColor" fillOpacity="0.22" stroke="currentColor" strokeWidth="1.5" />
      <rect x="8.4" y="7.6" width="3.2" height="4" fill={CRIMSON} stroke={NAVY} strokeWidth="0.6" />
    </>
  )
};

export const UiActionIcon: React.FC<{ name: UiActionName; className?: string }> = ({
  name,
  className = "h-4 w-4 shrink-0"
}) => (
  <svg viewBox="0 0 20 20" className={className} aria-hidden="true">
    {UI_ACTION_ART[name]}
  </svg>
);

/* ── Gift chests ─────────────────────────────────────────────────────── */

/** y of the chest's slanted front top edge at horizontal position x. */
const chestTopY = (x: number) => 22 + ((x - 6) * 5) / 22;
const CHEST_STRAP_WIDTH = 2.4;
const CHEST_FRONT_HEIGHT = 15;
const CHEST_LID_DEPTH = { dx: 14, dy: -6 };

function chestStrap(x: number) {
  const x2 = x + CHEST_STRAP_WIDTH;
  const y1 = chestTopY(x);
  const y2 = chestTopY(x2);
  return {
    front: toPoints([
      [x, y1],
      [x2, y2],
      [x2, y2 + CHEST_FRONT_HEIGHT],
      [x, y1 + CHEST_FRONT_HEIGHT]
    ]),
    lid: toPoints([
      [x, y1],
      [x2, y2],
      [x2 + CHEST_LID_DEPTH.dx, y2 + CHEST_LID_DEPTH.dy],
      [x + CHEST_LID_DEPTH.dx, y1 + CHEST_LID_DEPTH.dy]
    ]),
    rivets: [y1 + 4, y1 + 11].map((y) => ({ x: x + CHEST_STRAP_WIDTH / 2, y }))
  };
}

const CHEST_STRAPS = [10.5, 21.5].map(chestStrap);

const ChestShadow: React.FC = () => <ellipse cx="24" cy="43" rx="18" ry="3" fill={NAVY_DEEP} opacity="0.6" />;

const BullionChest: React.FC<{ face: string; side: string; lid: string }> = ({ face, side, lid }) => (
  <>
    <ChestShadow />
    <polygon points="6,22 28,27 28,42 6,37" fill={face} stroke={NAVY} strokeWidth="1.2" strokeLinejoin="round" />
    <polygon points="28,27 42,21 42,36 28,42" fill={side} stroke={NAVY} strokeWidth="1.2" strokeLinejoin="round" />
    <polygon points="6,22 20,16 42,21 28,27" fill={lid} stroke={NAVY} strokeWidth="1.2" strokeLinejoin="round" />
    <path d="M 6 26.5 L 28 31.5 L 42 25.5" fill="none" stroke={NAVY} strokeWidth="1" />
    {CHEST_STRAPS.map((strap, i) => (
      <g key={i}>
        <polygon points={strap.lid} fill={NAVY_DEEP} />
        <polygon points={strap.front} fill={NAVY_DEEP} />
        {strap.rivets.map((r) => (
          <circle key={r.y} cx={r.x} cy={r.y} r="0.7" fill={CREAM} />
        ))}
      </g>
    ))}
    <polygon points="15.5,28.6 18.8,29.4 18.8,33.6 15.5,32.8" fill={CRIMSON} stroke={NAVY} strokeWidth="0.8" />
    <circle cx="17.15" cy="31" r="0.7" fill={NAVY} />
  </>
);

const GoldChestArt: React.FC = () => (
  <>
    <BullionChest face={GOLD} side={GOLD_SHADE} lid={GOLD_BRIGHT} />
    <g transform="translate(35 17.5)">
      <FourPointSparkle size={3} />
    </g>
  </>
);

const RESIN_TEAR = "M 0 -3 C 1.6 -1 1.8 0.4 0 1.4 C -1.8 0.4 -1.6 -1 0 -3 Z";

const FrankincenseChestArt: React.FC = () => (
  <>
    <ChestShadow />
    {/* Smoke wisps */}
    <path d="M 21 9 Q 18 6 21 3.5 M 27 9 Q 30 6 27 3" fill="none" stroke={CREAM_MUTED} strokeOpacity="0.8" strokeWidth="1.2" strokeLinecap="round" />
    {/* Stepped foot */}
    <polygon points="14,42 34,42 31,38.5 17,38.5" fill={NAVY_CARD} stroke={GOLD} strokeWidth="1" />
    {/* Censer bowl with a shaded right facet */}
    <polygon points="10,26 38,26 34,38.5 14,38.5" fill={GOLD} />
    <polygon points="29,26 38,26 34,38.5 27.5,38.5" fill={GOLD_SHADE} />
    <polygon points="10.8,29 37.2,29 36.6,31 11.4,31" fill={CRIMSON_DARK} />
    <polygon points="24,28.4 25.8,30 24,31.6 22.2,30" fill={GOLD_BRIGHT} stroke={NAVY} strokeWidth="0.5" />
    <polygon points="10,26 38,26 34,38.5 14,38.5" fill="none" stroke={NAVY} strokeWidth="1.2" strokeLinejoin="round" />
    <rect x="8" y="23.5" width="32" height="3" fill={GOLD_BRIGHT} stroke={NAVY} strokeWidth="1" />
    {/* Perforated stepped dome lid */}
    <polygon points="12,23.5 36,23.5 32,18.5 16,18.5" fill={GOLD} stroke={NAVY} strokeWidth="1" />
    {[19, 24, 29].map((x) => (
      <circle key={x} cx={x} cy="21" r="0.8" fill={NAVY} />
    ))}
    <polygon points="17.5,18.5 30.5,18.5 27.5,14 20.5,14" fill={GOLD_BRIGHT} stroke={NAVY} strokeWidth="1" />
    <polygon points="24,8.5 26,11.4 24,14 22,11.4" fill={CRIMSON} stroke={NAVY} strokeWidth="0.8" />
    {/* Amber resin tears */}
    <path d={RESIN_TEAR} transform="translate(9 40)" fill={GOLD_BRIGHT} stroke={NAVY} strokeWidth="0.7" />
    <path d={RESIN_TEAR} transform="translate(39.5 40.5)" fill={GOLD_BRIGHT} stroke={NAVY} strokeWidth="0.7" />
  </>
);

const MyrrhChestArt: React.FC = () => (
  <>
    <ChestShadow />
    {/* Inner back rim of the open crate, behind the amphora */}
    <polygon points="11,26 37,26 40,29 8,29" fill={GOLD} stroke={NAVY} strokeWidth="1" />
    {/* Amphora */}
    <path d="M 20.5 11 Q 14 11 16 18 M 27.5 11 Q 34 11 32 18" fill="none" stroke={NAVY} strokeWidth="1.6" />
    <path d="M 20 14 L 28 14 L 28 16 C 35 18 36 24 34 32 L 14 32 C 12 24 13 18 20 16 Z" fill={CREAM} />
    <path d="M 24 14 L 28 14 L 28 16 C 35 18 36 24 34 32 L 24 32 Z" fill={CREAM_MUTED} />
    <path d="M 14.4 23.5 L 33.8 23.5" stroke={CRIMSON_DARK} strokeWidth="1.6" />
    <path d="M 20 14 L 28 14 L 28 16 C 35 18 36 24 34 32 L 14 32 C 12 24 13 18 20 16 Z" fill="none" stroke={NAVY} strokeWidth="1.2" />
    <rect x="20.5" y="9.5" width="7" height="5" fill={CREAM} stroke={NAVY} strokeWidth="1" />
    {/* Crimson cap with wax drips */}
    <rect x="22.5" y="3.6" width="3" height="2.6" fill={CRIMSON_DARK} stroke={NAVY} strokeWidth="0.8" />
    <polygon points="19,9.5 29,9.5 28,6 20,6" fill={CRIMSON} stroke={NAVY} strokeWidth="1" />
    <path d="M 20.2 9.5 L 20.2 12.2 L 21.4 10.9 L 22.6 12.8 L 23.6 9.5 Z" fill={CRIMSON_DARK} />
    {/* Crate front panel */}
    <polygon points="8,29 40,29 40,42 8,42" fill={GOLD_SHADE} stroke={NAVY} strokeWidth="1.2" />
    <path d="M 8 33.5 H 40 M 8 38 H 40" stroke={NAVY} strokeWidth="0.8" />
    <polygon points="8,29 12,29 8,33" fill={NAVY_DEEP} />
    <polygon points="40,29 36,29 40,33" fill={NAVY_DEEP} />
    <circle cx="24" cy="35.8" r="2.4" fill={CRIMSON} stroke={NAVY} strokeWidth="0.7" />
  </>
);

const GIFT_CHEST_ART: Record<string, { label: string; Art: React.FC }> = {
  Gold: { label: "Iron-banded gold bullion chest", Art: GoldChestArt },
  Frankincense: { label: "Amber frankincense censer-chest", Art: FrankincenseChestArt },
  Myrrh: { label: "Crimson-capped myrrh amphora in a crate", Art: MyrrhChestArt }
};

const PlainChestArt: React.FC = () => <BullionChest face={CREAM_MUTED} side="#B9A98A" lid={CREAM} />;

export const GiftChestIcon: React.FC<{ category: "Gold" | "Frankincense" | "Myrrh" | string; className?: string }> = ({
  category,
  className = "h-10 w-10 shrink-0"
}) => {
  const { label, Art } = GIFT_CHEST_ART[category] ?? { label: `${category} chest`, Art: PlainChestArt };
  return (
    <svg viewBox="0 0 48 48" className={className} role="img" aria-label={label}>
      <Art />
    </svg>
  );
};

/* ── Act 3 ridge beacon ──────────────────────────────────────────────── */

const FLAME_COLORS: Record<string, { outer: string; inner: string }> = {
  WHITE: { outer: CREAM, inner: GOLD_BRIGHT },
  AMBER: { outer: GOLD, inner: CRIMSON },
  VIOLET: { outer: VIOLET, inner: CRIMSON_DARK }
};

/** Faceted beacon flame, base at (0, 0). */
const BEACON_FLAME = "0,-32 9,-17 11,-7 6,0 -6,0 -11,-7 -9,-17";
const BEACON_FLAME_SHADE = "0,-32 9,-17 11,-7 6,0 0,0";
const BEACON_FLAME_INNER = "0,-20 5,-10 4,-2 -4,-2 -5,-10";
const BEACON_FLAME_CORE = "0,-9 1.8,-4.5 0,-2 -1.8,-4.5";

const BEACON_RAYS = Array.from({ length: 12 }, (_, i) => i * 30);
const BEACON_EMBERS = [
  { x: -6, delay: "0s" },
  { x: 4, delay: "1.1s" },
  { x: 9, delay: "2.2s" },
  { x: -2, delay: "2.9s" }
];
const BEACON_SKY_STARS = [
  { x: 152, y: 18, delay: "0s" },
  { x: 176, y: 40, delay: "1.3s" },
  { x: 58, y: 44, delay: "2.1s" },
  { x: 130, y: 30, delay: "0.6s" }
];

export const RidgeBeaconSvg: React.FC<{ flame: string; pulse: string; lit: boolean; className?: string }> = ({
  flame,
  pulse,
  lit,
  className = "h-auto w-full"
}) => {
  const id = useSvgId();
  const colors = FLAME_COLORS[flame];
  const configured = Boolean(colors);
  const signalReady = configured && pulse.length === 2;
  const statusText = lit ? "SIGNAL SENT" : configured ? `${flame}-${pulse.padEnd(2, "?")}` : "UNLIT";
  const description = lit
    ? `Ridge beacon lit with a ${flame.toLowerCase()} flame`
    : configured
    ? `Ridge beacon set to a ${flame.toLowerCase()} flame`
    : "Ridge beacon unlit";

  return (
    <svg viewBox="0 0 200 140" className={className} role="img" aria-label={description}>
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={NAVY_DEEP} />
          <stop offset="100%" stopColor={NAVY} />
        </linearGradient>
        {configured && (
          <radialGradient id={`${id}-glow`}>
            <stop offset="0%" stopColor={colors.outer} stopOpacity={lit ? 0.75 : 0.5} />
            <stop offset="100%" stopColor={colors.outer} stopOpacity="0" />
          </radialGradient>
        )}
      </defs>

      <rect width="200" height="140" rx="6" fill={`url(#${id}-sky)`} />

      {/* Crescent moon and stars */}
      <circle cx="30" cy="26" r="8" fill={CREAM} opacity="0.9" />
      <circle cx="34" cy="23" r="7" fill={NAVY_DEEP} />
      {BEACON_SKY_STARS.map((s) => (
        <circle key={s.x} cx={s.x} cy={s.y} r="0.9" fill={CREAM} className="anim-twinkle" style={{ animationDelay: s.delay }} />
      ))}

      {/* Glow, rays and signal rings sit behind the ridges */}
      {configured && (
        <g transform="translate(100 40)">
          <g className="anim-lantern">
            <circle r={lit ? 58 : 40} fill={`url(#${id}-glow)`} />
          </g>
        </g>
      )}
      {lit && colors && (
        <g transform="translate(100 34)">
          <g className="anim-rays">
            {BEACON_RAYS.map((deg) => (
              <polygon key={deg} points="0,-62 2.4,-26 -2.4,-26" transform={`rotate(${deg})`} fill={colors.outer} opacity="0.35" />
            ))}
          </g>
        </g>
      )}
      {signalReady && colors && (
        <g transform="translate(100 34)">
          <g className="anim-alert">
            <circle r="30" fill="none" stroke={colors.outer} strokeOpacity="0.6" strokeWidth="1" strokeDasharray="3 3" />
          </g>
        </g>
      )}

      {/* Ridges */}
      <polygon points="0,98 22,90 40,92 58,82 80,86 98,76 120,84 142,78 166,88 184,84 200,90 200,140 0,140" fill={NAVY_CARD} />
      <polygon
        points="0,114 28,106 56,110 84,100 116,100 142,108 170,104 200,112 200,140 0,140"
        fill={NAVY_DEEP}
        stroke={GOLD}
        strokeOpacity="0.5"
        strokeWidth="0.8"
      />

      {/* Stepped beacon tower */}
      <rect x="86" y="86" width="28" height="15" fill={NAVY_CARD} stroke={GOLD} strokeWidth="1" />
      <rect x="100" y="86" width="14" height="15" fill={NAVY_DEEP} opacity="0.6" />
      <rect x="90" y="70" width="20" height="16" fill={NAVY_CARD} stroke={GOLD} strokeWidth="1" />
      <rect x="100" y="70" width="10" height="16" fill={NAVY_DEEP} opacity="0.6" />
      <rect x="93" y="58" width="14" height="12" fill={NAVY_CARD} stroke={GOLD} strokeWidth="1" />
      <rect x="100" y="58" width="7" height="12" fill={NAVY_DEEP} opacity="0.6" />
      <path d="M 97 101 L 97 94 A 3 3 0 0 1 103 94 L 103 101 Z" fill={NAVY_DEEP} stroke={GOLD} strokeWidth="0.8" />
      {/* Brass plaque with the seal digits */}
      <rect x="92.5" y="74" width="15" height="8.5" fill={NAVY_DEEP} stroke={GOLD} strokeWidth="0.7" />
      <text x="100" y="80.6" textAnchor="middle" fill={GOLD_BRIGHT} fontSize="6.5" fontWeight="bold" fontFamily="monospace">
        {pulse || "··"}
      </text>

      {/* Brazier */}
      <path d="M 96 58 L 98 54 M 104 58 L 102 54" stroke={GOLD_SHADE} strokeWidth="1.4" />
      <polygon points="89,49 111,49 106,55 94,55" fill={GOLD} stroke={NAVY} strokeWidth="1" />
      <line x1="89.5" y1="49.6" x2="110.5" y2="49.6" stroke={GOLD_BRIGHT} strokeWidth="1" />

      {configured && colors ? (
        <g transform="translate(100 49)">
          <g className="anim-torch">
            <polygon points={BEACON_FLAME} fill={colors.outer} />
            <polygon points={BEACON_FLAME_SHADE} fill={NAVY_DEEP} opacity="0.18" />
            <polygon points={BEACON_FLAME_INNER} fill={colors.inner} />
            <polygon points={BEACON_FLAME_CORE} fill={CREAM} />
          </g>
          {lit &&
            BEACON_EMBERS.map((e) => (
              <g key={e.x} transform={`translate(${e.x} -14)`}>
                <g className="anim-ember" style={{ animationDelay: e.delay }}>
                  <rect x="-1" y="-1" width="2" height="2" fill={colors.outer} />
                </g>
              </g>
            ))}
        </g>
      ) : (
        <g>
          {/* Unlit embers in the bowl */}
          <polygon points="93,49 96.5,45.5 100,49" fill={CRIMSON_DARK} />
          <polygon points="98.5,49 102,46.5 105.5,49" fill={CRIMSON} />
          <polygon points="103,49 105.5,47 108,49" fill={CRIMSON_DARK} />
          <path d="M 100 44 Q 97 38 100 33" fill="none" stroke={CREAM_MUTED} strokeOpacity="0.4" strokeWidth="1" strokeDasharray="2 2" />
        </g>
      )}

      <text x="10" y="132" fill={CREAM_MUTED} fontSize="7" fontFamily="monospace" letterSpacing="1">
        RIDGE BEACON
      </text>
      <text
        x="190"
        y="132"
        textAnchor="end"
        fill={lit ? GOLD_BRIGHT : configured ? CREAM : CREAM_MUTED}
        fontSize="7"
        fontWeight="bold"
        fontFamily="monospace"
        letterSpacing="1"
      >
        {statusText}
      </text>
    </svg>
  );
};

/* ── Act 3 midnight trail breadcrumb ─────────────────────────────────── */

export interface TrailHop {
  /** Node id shown above the marker, or a placeholder for unreached hops. */
  label: string;
  /** Short roman-numeral hour shown under the marker. */
  hora: string;
  reached: boolean;
}

const TRAIL_START_X = 30;
const TRAIL_SPACING = 60;
const TRAIL_Y = 30;
const DIAMOND = "0,-6 6,0 0,6 -6,0";

export const MidnightTrailSvg: React.FC<{ hops: TrailHop[]; className?: string }> = ({
  hops,
  className = "h-auto w-full"
}) => {
  const lastReached = hops.reduce((last, hop, i) => (hop.reached ? i : last), -1);
  const finished = lastReached === hops.length - 1;
  const xAt = (i: number) => TRAIL_START_X + i * TRAIL_SPACING;
  const trailText = hops.filter((h) => h.reached).map((h) => `${h.label} at hora ${h.hora}`).join(", ");

  return (
    <svg viewBox="0 0 300 62" className={className} role="img" aria-label={`Midnight trail: ${trailText || "not started"}`}>
      {hops.slice(1).map((_, i) => {
        const bothReached = hops[i].reached && hops[i + 1].reached;
        const isFrontier = i === lastReached && !finished;
        return (
          <g key={i}>
            <line
              x1={xAt(i) + 8}
              y1={TRAIL_Y}
              x2={xAt(i + 1) - 8}
              y2={TRAIL_Y}
              stroke={bothReached ? GOLD_BRIGHT : isFrontier ? GOLD : CREAM_MUTED}
              strokeOpacity={bothReached || isFrontier ? 1 : 0.3}
              strokeWidth={bothReached ? 2 : 1.4}
              strokeDasharray={bothReached ? undefined : "8 4"}
              className={isFrontier ? "anim-dash" : undefined}
            />
            <text
              x={(xAt(i) + xAt(i + 1)) / 2}
              y={TRAIL_Y - 5}
              textAnchor="middle"
              fill={CREAM_MUTED}
              fillOpacity="0.6"
              fontSize="6.5"
              fontFamily="monospace"
            >
              L{i + 1}
            </text>
          </g>
        );
      })}

      {hops.map((hop, i) => {
        const isCurrent = i === lastReached;
        const isDestination = i === hops.length - 1;
        return (
          <g key={i}>
            <g transform={`translate(${xAt(i)} ${TRAIL_Y})`}>
              {isCurrent && !finished && (
                <g className="anim-alert">
                  <circle r="10.5" fill="none" stroke={CRIMSON} strokeWidth="1.4" />
                </g>
              )}
              {isDestination && hop.reached ? (
                <g className="anim-star">
                  <BevelStar outer={9} inner={3.8} edge={1.2} />
                </g>
              ) : hop.reached ? (
                <polygon points={DIAMOND} fill={isCurrent ? CRIMSON : GOLD} stroke={NAVY_DEEP} strokeWidth="1.2" />
              ) : (
                <polygon points={DIAMOND} fill="none" stroke={CREAM_MUTED} strokeOpacity="0.45" strokeWidth="1.2" />
              )}
            </g>
            <text
              x={xAt(i)}
              y={TRAIL_Y - 13}
              textAnchor="middle"
              fill={hop.reached ? GOLD_BRIGHT : CREAM_MUTED}
              fillOpacity={hop.reached ? 1 : 0.5}
              fontSize="9"
              fontWeight="bold"
              fontFamily="monospace"
            >
              {hop.label}
            </text>
            <text
              x={xAt(i)}
              y={TRAIL_Y + 22}
              textAnchor="middle"
              fill={hop.reached ? CREAM : CREAM_MUTED}
              fillOpacity={hop.reached ? 1 : 0.5}
              fontSize="8"
              fontFamily="monospace"
            >
              {hop.hora}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

/* ── Act 1 dispatch envelope chip ────────────────────────────────────── */

export const DispatchEnvelopeIcon: React.FC<{ selected: boolean; className?: string }> = ({
  selected,
  className = "h-6 w-9"
}) => (
  <svg viewBox="0 0 40 28" className={className} aria-hidden="true">
    <rect x="2" y="3" width="36" height="22" fill={CREAM} stroke={NAVY} strokeWidth="1.4" />
    <polygon points="2,3 20,16 38,3" fill={CREAM_MUTED} stroke={NAVY} strokeWidth="1.2" strokeLinejoin="round" />
    <path d="M 2 25 L 15 14 M 38 25 L 25 14" stroke={NAVY} strokeOpacity="0.35" strokeWidth="0.9" />
    {selected ? (
      <g transform="translate(20 16)">
        <WaxSealMark radius={6} />
      </g>
    ) : (
      <circle cx="20" cy="16" r="4.4" fill="none" stroke={NAVY} strokeOpacity="0.5" strokeWidth="1" strokeDasharray="2 1.5" />
    )}
  </svg>
);

/* ── Act 1 shift-card proof strip ────────────────────────────────────── */

const FishGateGlyph: React.FC = () => (
  <svg viewBox="0 0 40 40" className="h-9 w-9" aria-hidden="true">
    <polygon points="4,38 4,16 8,16 8,10 14,10 14,5 26,5 26,10 32,10 32,16 36,16 36,38" fill={NAVY_CARD} />
    <polygon points="20,5 26,5 26,10 32,10 32,16 36,16 36,38 20,38" fill={NAVY_DEEP} opacity="0.5" />
    <polygon
      points="4,38 4,16 8,16 8,10 14,10 14,5 26,5 26,10 32,10 32,16 36,16 36,38"
      fill="none"
      stroke={GOLD}
      strokeWidth="1.2"
    />
    <path d="M 12 38 L 12 24 A 8 8 0 0 1 28 24 L 28 38 Z" fill={NAVY_DEEP} stroke={GOLD} strokeWidth="1" />
    {/* Portcullis: vertical bars start where each meets the arch curve */}
    <path d="M 16 17.1 V 38 M 20 16 V 38 M 24 17.1 V 38 M 12 28 H 28 M 12 33 H 28" stroke={GOLD_SHADE} strokeWidth="0.9" />
    {/* Fish emblem on the lintel */}
    <path d="M 14.5 10.5 Q 18 7 22.5 10.5 Q 18 14 14.5 10.5 Z" fill={GOLD_BRIGHT} stroke={NAVY} strokeWidth="0.6" />
    <polygon points="22,10.5 25.5,8 25.5,13" fill={GOLD_BRIGHT} stroke={NAVY} strokeWidth="0.6" />
    <circle cx="16.6" cy="10.2" r="0.6" fill={NAVY} />
  </svg>
);

const NightHourglassGlyph: React.FC = () => (
  <svg viewBox="0 0 40 40" className="h-9 w-9" aria-hidden="true">
    <circle cx="33.5" cy="12" r="3.2" fill={CREAM} />
    <circle cx="35" cy="11" r="2.8" fill={NAVY} />
    <rect x="10" y="7" width="1.6" height="26" fill={GOLD_SHADE} />
    <rect x="28.4" y="7" width="1.6" height="26" fill={GOLD_SHADE} />
    <path d="M 13 7 L 27 7 L 21 20 L 27 33 L 13 33 L 19 20 Z" fill={CREAM} fillOpacity="0.15" stroke={CREAM} strokeWidth="0.9" />
    <polygon points="16.4,13.5 23.6,13.5 20.6,19.2 19.4,19.2" fill={GOLD_BRIGHT} />
    <line x1="20" y1="19.2" x2="20" y2="30" stroke={GOLD_BRIGHT} strokeWidth="0.7" />
    <polygon points="14.5,33 25.5,33 22.6,28 17.4,28" fill={GOLD} />
    <rect x="9" y="4" width="22" height="3" fill={GOLD} stroke={NAVY_DEEP} strokeWidth="0.8" />
    <rect x="9" y="33" width="22" height="3" fill={GOLD} stroke={NAVY_DEEP} strokeWidth="0.8" />
  </svg>
);

const LinenWeightGlyph: React.FC = () => (
  <svg viewBox="0 0 40 40" className="h-9 w-9" aria-hidden="true">
    <circle cx="20" cy="4" r="2" fill="none" stroke={GOLD} strokeWidth="1.2" />
    <line x1="20" y1="6" x2="20" y2="8" stroke={GOLD} strokeWidth="1" />
    <rect x="5" y="8" width="30" height="2" fill={GOLD_BRIGHT} stroke={NAVY_DEEP} strokeWidth="0.6" />
    <path d="M 8 10 L 5 20 M 8 10 L 11 20 M 32 10 L 29 20 M 32 10 L 35 20" stroke={GOLD} strokeWidth="0.8" />
    {/* Folded linen and a brass weight balance each other */}
    <rect x="5.5" y="16.5" width="5" height="3.5" fill={CREAM} stroke={NAVY_DEEP} strokeWidth="0.5" />
    <line x1="5.5" y1="16.5" x2="10.5" y2="20" stroke={CREAM_MUTED} strokeWidth="0.6" />
    <polygon points="29.5,20 34.5,20 33.6,16 30.4,16" fill={CREAM_MUTED} />
    <polygon points="4,20 12,20 10.5,22.5 5.5,22.5" fill={GOLD} stroke={NAVY_DEEP} strokeWidth="0.6" />
    <polygon points="28,20 36,20 34.5,22.5 29.5,22.5" fill={GOLD} stroke={NAVY_DEEP} strokeWidth="0.6" />
    <circle cx="20" cy="30.5" r="7.5" fill={CRIMSON} stroke={GOLD_BRIGHT} strokeWidth="1" />
    <text x="20" y="33.2" textAnchor="middle" fill={CREAM} fontSize="7.5" fontWeight="bold" fontFamily="monospace">
      12
    </text>
  </svg>
);

const WaxMedallionGlyph: React.FC = () => (
  <svg viewBox="0 0 40 40" className="h-9 w-9" aria-hidden="true">
    <g transform="translate(20 20)">
      <WaxSealMark radius={16} />
    </g>
  </svg>
);

const ProofTile: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <div className="flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded border-2 border-[#0B1628] bg-[#0B1628] px-1 py-1.5">
    {children}
    <span className="truncate font-mono text-[9px] font-bold uppercase tracking-wider text-[#F7C65E]">{label}</span>
  </div>
);

export const Act1ShiftVisual: React.FC<{ card: 1 | 2 }> = ({ card }) => (
  <div className="mt-2 flex gap-1.5" aria-hidden="true">
    {card === 1 ? (
      <>
        <ProofTile label="Fish Gate">
          <FishGateGlyph />
        </ProofTile>
        <ProofTile label="Hora III">
          <NightHourglassGlyph />
        </ProofTile>
        <ProofTile label="12 dr">
          <LinenWeightGlyph />
        </ProofTile>
      </>
    ) : (
      <>
        <ProofTile label="Crimson Wax">
          <WaxMedallionGlyph />
        </ProofTile>
        <ProofTile label="Star-8">
          <DispatchGlyphIcon glyph="Star-8" className="h-9 w-9" />
        </ProofTile>
      </>
    )}
  </div>
);

/* ── Debrief "What Was Real?" medallions ─────────────────────────────── */

const MedallionStar: React.FC<{ x: number; y: number; size: number }> = ({ x, y, size }) => (
  <g transform={`translate(${x} ${y})`}>
    <BevelStar outer={size} inner={size * 0.42} edge={0.8} />
  </g>
);

const HerodCrownScene: React.FC = () => (
  <>
    <MedallionStar x={32} y={13} size={4} />
    <polygon points="18,34 18,22 23,28 27.5,18 32,26 36.5,18 41,28 46,22 46,34" fill={GOLD} />
    <polygon points="32,26 36.5,18 41,28 46,22 46,34 32,34" fill={GOLD_SHADE} />
    <polygon points="18,34 18,22 23,28 27.5,18 32,26 36.5,18 41,28 46,22 46,34" fill="none" stroke={NAVY} strokeWidth="1.2" />
    {[
      [18, 22],
      [27.5, 18],
      [36.5, 18],
      [46, 22]
    ].map(([x, y]) => (
      <circle key={x} cx={x} cy={y} r="1.4" fill={GOLD_BRIGHT} stroke={NAVY} strokeWidth="0.6" />
    ))}
    <rect x="18" y="34" width="28" height="4.5" fill={GOLD_BRIGHT} stroke={NAVY} strokeWidth="1" />
    {[25, 32, 39].map((x) => (
      <circle key={x} cx={x} cy="36.2" r="1.4" fill={CRIMSON} />
    ))}
    <polygon points="17,42 21,46 17,50 23,50 23,42" fill={CRIMSON_DARK} />
    <polygon points="47,42 43,46 47,50 41,50 41,42" fill={CRIMSON_DARK} />
    <rect x="20" y="41.5" width="24" height="8" fill={CRIMSON} stroke={NAVY} strokeWidth="0.8" />
    <text x="32" y="47.8" textAnchor="middle" fill={CREAM} fontSize="6.5" fontWeight="bold" fontFamily="Georgia, serif">
      4 BC
    </text>
  </>
);

const KatalumaHouseScene: React.FC = () => (
  <>
    <MedallionStar x={32} y={12} size={3.6} />
    <polygon points="14,28 32,34 32,50 14,44" fill={CREAM} stroke={NAVY} strokeWidth="1" />
    <polygon points="32,34 50,28 50,44 32,50" fill={CREAM_MUTED} stroke={NAVY} strokeWidth="1" />
    <polygon points="14,28 32,22 50,28 32,34" fill={GOLD} stroke={NAVY} strokeWidth="1" />
    {/* Crowded upper guest room: every window lit */}
    {[16.5, 21.5, 26.5].map((x) => {
      const top = 28 + ((x - 14) * 6) / 18 + 2.5;
      return (
        <polygon
          key={x}
          points={`${x},${top} ${x + 3},${top + 1} ${x + 3},${top + 4.5} ${x},${top + 3.5}`}
          fill={GOLD_BRIGHT}
          stroke={NAVY}
          strokeWidth="0.6"
        />
      );
    })}
    {/* Lower animal recess with a manger */}
    <polygon points="36,47.7 36,40.7 40.5,39.2 45,37.7 45,44.7" fill={NAVY_DEEP} />
    <polygon points="37,45.6 44,43.3 43.5,45.2 37.5,47.3" fill={GOLD_SHADE} stroke={NAVY} strokeWidth="0.5" />
    {/* Roof ladder */}
    <path d="M 52 44 L 49 30 M 55 43 L 52 29.5 M 50 37 L 53.4 36.3 M 51.2 41 L 54.5 40.3" stroke={GOLD_SHADE} strokeWidth="0.8" />
  </>
);

const ShepherdsScene: React.FC = () => (
  <>
    <MedallionStar x={24} y={17} size={4.4} />
    <path d="M 24 22 L 22 38 M 24 22 L 30 36" stroke={GOLD_BRIGHT} strokeOpacity="0.4" strokeWidth="0.8" strokeDasharray="2 1.6" />
    <path d="M 4 46 Q 20 37 34 44 T 62 41 L 62 62 L 4 62 Z" fill={NAVY_DEEP} />
    {/* Sheep */}
    <path d="M 18.5 44 V 48.5 M 25.5 44 V 48.5" stroke={NAVY_DEEP} strokeWidth="1.4" />
    <ellipse cx="22" cy="42" rx="6" ry="3.8" fill={CREAM} stroke={NAVY} strokeWidth="0.8" />
    <polygon points="15,39.5 17.5,40.2 17.5,43.4 15,43.8 14,41.6" fill={NAVY_DEEP} stroke={CREAM_MUTED} strokeWidth="0.5" />
    {/* Shepherd with a crook */}
    <polygon points="32,52 44,52 38,34" fill={CRIMSON} stroke={NAVY} strokeWidth="0.8" />
    <polygon points="38,34 44,52 38,52" fill={CRIMSON_DARK} />
    <circle cx="38" cy="31.5" r="2.8" fill={CREAM_MUTED} stroke={NAVY} strokeWidth="0.8" />
    <path d="M 45.5 52 L 45.5 29 Q 45.5 25 49 25 Q 52 25 52 28.5" fill="none" stroke={GOLD} strokeWidth="1.8" strokeLinecap="round" />
  </>
);

const AstronomersScene: React.FC = () => (
  <>
    <circle cx="17" cy="20" r="3.4" fill={CREAM} opacity="0.85" />
    <circle cx="18.6" cy="18.8" r="3" fill={NAVY_CARD} />
    <MedallionStar x={45} y={15} size={4.6} />
    <path d="M 33 27 L 42.5 17.5" stroke={GOLD_BRIGHT} strokeWidth="0.9" strokeDasharray="2 1.6" />
    {/* Stepped Parthian observatory */}
    <rect x="18" y="44" width="28" height="7" fill={NAVY_DEEP} stroke={GOLD} strokeWidth="0.8" />
    <rect x="23" y="38" width="18" height="6" fill={NAVY_DEEP} stroke={GOLD} strokeWidth="0.8" />
    <rect x="27.5" y="33" width="9" height="5" fill={NAVY_DEEP} stroke={GOLD} strokeWidth="0.8" />
    <rect x="30.5" y="46" width="3" height="5" fill={GOLD_BRIGHT} opacity="0.8" />
    {/* Astronomer in a forward-curving Phrygian cap */}
    <path d="M 28.5 33 Q 28 27 32.5 26 Q 36 25.5 36.5 29 L 34.5 28.5 L 35.5 33 Z" fill={CRIMSON} stroke={NAVY} strokeWidth="0.8" />
  </>
);

const RefugeeGiftsScene: React.FC = () => (
  <>
    <MedallionStar x={22} y={17} size={4} />
    {/* Pyramid on the Egyptian horizon */}
    <polygon points="36,34 46,21 56,34" fill={GOLD_SHADE} />
    <polygon points="46,21 36,34 46,34" fill={GOLD} />
    <path d="M 8 52 Q 26 47 44 36" fill="none" stroke={CREAM_MUTED} strokeWidth="1.2" strokeDasharray="1.5 2" />
    {/* Gold box */}
    <rect x="12" y="40" width="8" height="6" fill={GOLD} stroke={NAVY} strokeWidth="0.8" />
    <rect x="11.5" y="38.5" width="9" height="2" fill={GOLD_BRIGHT} stroke={NAVY} strokeWidth="0.8" />
    {/* Frankincense censer */}
    <polygon points="22.5,40 29.5,40 28,46 24,46" fill={GOLD_SHADE} stroke={NAVY} strokeWidth="0.8" />
    <polygon points="23.5,40 28.5,40 26,36.5" fill={GOLD} stroke={NAVY} strokeWidth="0.8" />
    {/* Myrrh amphora */}
    <rect x="33.8" y="37" width="2.4" height="3" fill={CREAM} stroke={NAVY} strokeWidth="0.6" />
    <ellipse cx="35" cy="43" rx="3.5" ry="4" fill={CREAM} stroke={NAVY} strokeWidth="0.8" />
    <rect x="33.4" y="35.4" width="3.2" height="1.8" fill={CRIMSON} />
  </>
);

const HISTORICITY_SCENES: { label: string; Scene: React.FC }[] = [
  { label: "Herod's crown and the 4 BC date", Scene: HerodCrownScene },
  { label: "A crowded family house with a guest room", Scene: KatalumaHouseScene },
  { label: "Night-shift shepherds under the star", Scene: ShepherdsScene },
  { label: "Parthian astronomers sighting the star", Scene: AstronomersScene },
  { label: "Three gifts carried toward Egypt", Scene: RefugeeGiftsScene }
];

export const HistoricityMedallion: React.FC<{ index: number; className?: string }> = ({
  index,
  className = "h-12 w-12 shrink-0"
}) => {
  const id = useSvgId();
  const { label, Scene } = HISTORICITY_SCENES[index] ?? HISTORICITY_SCENES[0];
  return (
    <svg viewBox="0 0 64 64" className={className} role="img" aria-label={label}>
      <defs>
        <clipPath id={`${id}-field`}>
          <circle cx="32" cy="32" r="25.5" />
        </clipPath>
      </defs>
      <circle cx="32" cy="32" r="30.5" fill={NAVY} stroke={GOLD} strokeWidth="2" />
      <circle cx="32" cy="32" r="25.5" fill={NAVY_CARD} />
      <g clipPath={`url(#${id}-field)`}>
        <Scene />
      </g>
      <circle
        cx="32"
        cy="32"
        r="28"
        fill="none"
        stroke={GOLD_BRIGHT}
        strokeWidth="1.2"
        strokeLinecap="round"
        pathLength={48}
        strokeDasharray="0.001 1"
      />
      <circle cx="32" cy="32" r="25.5" fill="none" stroke={GOLD} strokeWidth="0.8" />
    </svg>
  );
};
