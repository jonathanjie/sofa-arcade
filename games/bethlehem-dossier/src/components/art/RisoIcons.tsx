import React from "react";

/*
 * Style-D geometric icons. Shapes are flat, hard-edged and two-toned:
 * a lit facet and a shadow facet, outlined in midnight navy so they read
 * clearly on the cream evidence cards.
 */

const NAVY = "#0B1628";
const GOLD = "#E5A024";
const GOLD_BRIGHT = "#F7C65E";
const GOLD_SHADE = "#B07A16";
const CREAM = "#F4E7CE";
const CRIMSON = "#B8282E";
const CRIMSON_DARK = "#7E191E";

type Point = [number, number];

export function polar(cx: number, cy: number, radius: number, deg: number): Point {
  const rad = ((deg - 90) * Math.PI) / 180;
  return [cx + radius * Math.cos(rad), cy + radius * Math.sin(rad)];
}

export const toPoints = (pts: Point[]) => pts.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(" ");

/**
 * Bevelled star: each ray is split down its spine into a bright half and a
 * shaded half, which gives the flat star a cut-metal look.
 */
export function starFacets(cx: number, cy: number, rays: number, outer: number, inner: number) {
  const step = 360 / rays;
  return Array.from({ length: rays }, (_, i) => {
    const tipDeg = i * step;
    const tip = polar(cx, cy, outer, tipDeg);
    const left = polar(cx, cy, inner, tipDeg - step / 2);
    const right = polar(cx, cy, inner, tipDeg + step / 2);
    const centre: Point = [cx, cy];
    return { lit: toPoints([centre, left, tip]), shade: toPoints([centre, tip, right]) };
  });
}

export function starOutline(cx: number, cy: number, rays: number, outer: number, inner: number) {
  const step = 360 / rays;
  const pts: Point[] = [];
  for (let i = 0; i < rays; i += 1) {
    pts.push(polar(cx, cy, outer, i * step));
    pts.push(polar(cx, cy, inner, i * step + step / 2));
  }
  return toPoints(pts);
}

const STAR8_FACETS = starFacets(24, 24, 8, 21, 8.5);
const STAR8_OUTLINE = starOutline(24, 24, 8, 21, 8.5);

const HEX_UP = toPoints([0, 120, 240].map((deg) => polar(24, 24, 20, deg)));
const HEX_DOWN = toPoints([60, 180, 300].map((deg) => polar(24, 24, 20, deg)));
const HEX_CORE = toPoints([30, 90, 150, 210, 270, 330].map((deg) => polar(24, 24, 11.55, deg)));

const CRESCENT_OUTER = "M 22.91 7.1 A 18 18 0 1 0 38.82 27.55 A 13 13 0 1 1 22.91 7.1 Z";
const CRESCENT_LIT = "M 22.76 7.2 A 16.4 16.4 0 1 0 38.17 28.11 A 13 13 0 1 1 22.76 7.2 Z";

export const DispatchGlyphIcon: React.FC<{ glyph: string; className?: string }> = ({
  glyph,
  className = "h-9 w-9"
}) => {
  if (glyph === "Star-8") {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-label="8-pointed star">
        <polygon points={STAR8_OUTLINE} fill={NAVY} stroke={NAVY} strokeWidth="3" strokeLinejoin="miter" />
        {STAR8_FACETS.map((facet, i) => (
          <g key={i}>
            <polygon points={facet.lit} fill={GOLD_BRIGHT} />
            <polygon points={facet.shade} fill={GOLD} />
          </g>
        ))}
        <circle cx="24" cy="24" r="5" fill={CRIMSON} stroke={NAVY} strokeWidth="1.2" />
        <circle cx="22.6" cy="22.6" r="1.3" fill={CREAM} />
      </svg>
    );
  }

  if (glyph === "Star-6") {
    return (
      <svg viewBox="0 0 48 48" className={className} aria-label="6-pointed star">
        <polygon points={HEX_UP} fill={GOLD_BRIGHT} stroke={NAVY} strokeWidth="2" strokeLinejoin="miter" />
        <polygon points={HEX_DOWN} fill={GOLD} stroke={NAVY} strokeWidth="2" strokeLinejoin="miter" />
        <polygon points={HEX_CORE} fill={NAVY} />
        <circle cx="24" cy="24" r="3.2" fill={CRIMSON} />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 48 48" className={className} aria-label="Crescent">
      {/* Paths are exact circle differences: outer disc (21,25 r18) minus inner disc (30,18 r13).
          The lit face is a slightly smaller disc shifted up-right, leaving a shaded outer rim. */}
      <path d={CRESCENT_OUTER} fill={GOLD_SHADE} />
      <path d={CRESCENT_LIT} fill={GOLD} />
      <path d={CRESCENT_OUTER} fill="none" stroke={NAVY} strokeWidth="2" strokeLinejoin="round" />
      <circle cx="11.5" cy="19" r="1.6" fill={CREAM} />
    </svg>
  );
};

const iconClass = "inline h-4 w-4 shrink-0";

export const StallLampIcon: React.FC<{ isOil: boolean }> = ({ isOil }) =>
  isOil ? (
    <svg viewBox="0 0 24 24" className={iconClass} aria-hidden="true">
      {/* Herodian olive-oil lamp: round bowl, long nozzle, flame at the spout */}
      <path d="M 2.5 15 Q 3 10.5 9 10.5 L 16 12 L 21 12.4 L 21 14.6 L 16 15 Q 13 19 8 19 Q 3 19 2.5 15 Z" fill={GOLD} stroke={NAVY} strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M 2.5 15 Q 3 19 8 19 Q 13 19 16 15 Z" fill={GOLD_SHADE} />
      <ellipse cx="8.5" cy="12.4" rx="2.4" ry="0.9" fill={NAVY} />
      <path d="M 20 12 Q 18.6 8.6 20.6 5 Q 23 8.6 21.4 12 Z" fill={CRIMSON} />
      <path d="M 20.6 11.6 Q 20 9.6 20.8 8 Q 21.6 9.6 21.2 11.6 Z" fill={GOLD_BRIGHT} />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" className={iconClass} aria-hidden="true">
      {/* Tallow taper on a flat dish */}
      <rect x="9" y="9.5" width="6" height="10" fill={CREAM} stroke={NAVY} strokeWidth="1.2" />
      <rect x="12" y="9.5" width="3" height="10" fill="#DFCFAF" />
      <rect x="5" y="19.5" width="14" height="2.5" fill={NAVY} />
      <path d="M 12 2.5 Q 15 6 12 9 Q 9 6 12 2.5 Z" fill={GOLD} />
      <path d="M 12 5.5 Q 13 7 12 8.6 Q 11 7 12 5.5 Z" fill={CRIMSON} />
    </svg>
  );

export const StallBeddingIcon: React.FC<{ isBarley: boolean }> = ({ isBarley }) =>
  isBarley ? (
    <svg viewBox="0 0 24 24" className={iconClass} aria-hidden="true">
      {/* Barley ear: a straight stem with paired diamond kernels and fine awns */}
      <line x1="12" y1="22" x2="12" y2="3" stroke={NAVY} strokeWidth="1.5" strokeLinecap="square" />
      {[6, 10.5, 15].map((y) => (
        <g key={y}>
          <polygon points={`12,${y} 8.4,${y - 1.6} 7.2,${y + 0.6} 10.8,${y + 2}`} fill={GOLD} stroke={NAVY} strokeWidth="0.7" />
          <polygon points={`12,${y} 15.6,${y - 1.6} 16.8,${y + 0.6} 13.2,${y + 2}`} fill={GOLD_BRIGHT} stroke={NAVY} strokeWidth="0.7" />
          <line x1="8" y1={y - 1.4} x2="5.6" y2={y - 4} stroke={NAVY} strokeWidth="0.6" />
          <line x1="16" y1={y - 1.4} x2="18.4" y2={y - 4} stroke={NAVY} strokeWidth="0.6" />
        </g>
      ))}
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" className={iconClass} aria-hidden="true">
      {/* Loose reed straw: three angled stalks bound at the base */}
      <path d="M 5 20 L 10 6 M 12 20 L 12 4 M 19 20 L 14 6" stroke={CRIMSON_DARK} strokeWidth="1.8" strokeLinecap="square" />
      <rect x="7.5" y="16.2" width="9" height="2.2" fill={NAVY} />
    </svg>
  );

/** Shared donkey silhouette: low body, lowered head, long ears. */
const DONKEY_BODY =
  "M 3.5 10 L 15 9.6 L 17.4 5.6 L 21.6 7.6 L 22 10.4 L 19.6 10.9 L 16.8 13.6 L 16.4 15.4 L 4.6 15.4 Z";
const DONKEY_EARS = "M 17.4 5.8 L 17.2 1.6 L 18.9 5.4 Z M 18.9 5.4 L 20.2 1.4 L 20.2 6.1 Z";
const DONKEY_LEGS = [5, 7.6, 13, 15];

const DonkeyShape: React.FC<{ fill: string; shade: string }> = ({ fill, shade }) => (
  <g stroke={NAVY} strokeWidth="0.9" strokeLinejoin="round">
    {DONKEY_LEGS.map((x) => (
      <rect key={x} x={x} y="14.5" width="1.7" height="6.5" fill={shade} />
    ))}
    <path d={DONKEY_BODY} fill={fill} />
    <path d={DONKEY_EARS} fill={shade} />
    <line x1="3.6" y1="10.6" x2="2.2" y2="14.4" strokeWidth="1.2" strokeLinecap="round" />
  </g>
);

export const StallAnimalIcon: React.FC<{ isGreyDonkey: boolean }> = ({ isGreyDonkey }) =>
  isGreyDonkey ? (
    <svg viewBox="0 0 24 24" className={iconClass} aria-hidden="true">
      <DonkeyShape fill="#7D8FAD" shade="#4A648C" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" className={iconClass} aria-hidden="true">
      <DonkeyShape fill={CRIMSON} shade={CRIMSON_DARK} />
      {/* Owner's brand on the flank */}
      <circle cx="10" cy="12.4" r="1.7" fill="none" stroke={CREAM} strokeWidth="1" />
    </svg>
  );

export const AnimatedFlameBadge: React.FC = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0" aria-hidden="true">
    {/* Lamp dish */}
    <path d="M 4 19 L 20 19 L 17 22.5 L 7 22.5 Z" fill={GOLD_SHADE} />
    {/* Flame pivots on its base so the flicker grows upward */}
    <g transform="translate(12, 19)">
      <g className="anim-torch">
        <path d="M 0 -18 C 5 -12.5 7.5 -8 6 -3.5 A 6.2 6.2 0 0 1 -6 -3.5 C -7.5 -8 -5 -12.5 0 -18 Z" fill={GOLD} />
        <path d="M 0 -11.5 C 2.6 -8.6 3.6 -6 2.8 -3.2 A 2.9 2.9 0 0 1 -2.8 -3.2 C -3.6 -6 -2.6 -8.6 0 -11.5 Z" fill={CRIMSON} />
        <path d="M 0 -6.5 L 1.2 -3 L 0 -1.6 L -1.2 -3 Z" fill={GOLD_BRIGHT} />
      </g>
    </g>
  </svg>
);
