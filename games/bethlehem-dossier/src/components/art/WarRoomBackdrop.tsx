import React from "react";

/**
 * Full-screen Style-D backdrop: Herod's intelligence desk under a stepped
 * Monument-Valley archway. Every layer stays dark and low-contrast so the
 * foreground UI cards remain the brightest objects on the screen.
 */

const ARCH_CENTER_X = 800;
const ARCH_SPRING_Y = 400;
const ARCH_RADIUS = 150;
const VOUSSOIR_OUTER_RADIUS = 196;
const VOUSSOIR_COUNT = 11;

const COMPASS_CENTER = { x: 1430, y: 770 };
const COMPASS_TICK_COUNT = 72; // one tick every 5 degrees

function polar(cx: number, cy: number, radius: number, degFromNorth: number) {
  const rad = ((degFromNorth - 90) * Math.PI) / 180;
  return { x: cx + radius * Math.cos(rad), y: cy + radius * Math.sin(rad) };
}

/** Wedge joints of the arch ring, spread evenly across the half circle. */
const voussoirJoints = Array.from({ length: VOUSSOIR_COUNT + 1 }, (_, i) => {
  const deg = -90 + (180 / VOUSSOIR_COUNT) * i;
  const inner = polar(ARCH_CENTER_X, ARCH_SPRING_Y, ARCH_RADIUS, deg);
  const outer = polar(ARCH_CENTER_X, ARCH_SPRING_Y, VOUSSOIR_OUTER_RADIUS, deg);
  return { inner, outer };
});

const compassTicks = Array.from({ length: COMPASS_TICK_COUNT }, (_, i) => {
  const deg = (360 / COMPASS_TICK_COUNT) * i;
  const isMajor = i % 6 === 0;
  const from = polar(0, 0, isMajor ? 226 : 234, deg);
  const to = polar(0, 0, 244, deg);
  return { from, to, isMajor };
});

/** Arch opening outline, shared by the wall cut-out and the sky fill. */
const ARCH_OPENING_PATH = `M ${ARCH_CENTER_X - ARCH_RADIUS} 720
  L ${ARCH_CENTER_X - ARCH_RADIUS} ${ARCH_SPRING_Y}
  A ${ARCH_RADIUS} ${ARCH_RADIUS} 0 0 1 ${ARCH_CENTER_X + ARCH_RADIUS} ${ARCH_SPRING_Y}
  L ${ARCH_CENTER_X + ARCH_RADIUS} 720 Z`;

export const WarRoomBackdrop: React.FC<{ isTwist?: boolean }> = ({ isTwist = false }) => {
  const lampColor = isTwist ? "#B8282E" : "#E5A024";
  const lampCore = isTwist ? "#E04A50" : "#F7C65E";

  return (
    <svg
      viewBox="0 0 1600 900"
      preserveAspectRatio="xMidYMid slice"
      className="pointer-events-none fixed inset-0 h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="wr-navy-depth" x1="0" y1="0" x2="0.6" y2="1">
          <stop offset="0%" stopColor="#0D1A30" />
          <stop offset="55%" stopColor="#0B1628" />
          <stop offset="100%" stopColor="#060D18" />
        </linearGradient>
        <linearGradient id="wr-lamp-shaft" x1="0" y1="0" x2="0.35" y2="1">
          <stop offset="0%" stopColor={lampCore} stopOpacity="0.2" />
          <stop offset="45%" stopColor={lampColor} stopOpacity="0.08" />
          <stop offset="100%" stopColor={lampColor} stopOpacity="0" />
        </linearGradient>
        <radialGradient id="wr-lamp-halo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={lampCore} stopOpacity="0.32" />
          <stop offset="40%" stopColor={lampColor} stopOpacity="0.1" />
          <stop offset="100%" stopColor={lampColor} stopOpacity="0" />
        </radialGradient>
        <linearGradient id="wr-arch-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#050B15" />
          <stop offset="100%" stopColor="#0E1C33" />
        </linearGradient>
        <linearGradient id="wr-desk" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0E1B30" />
          <stop offset="100%" stopColor="#050A14" />
        </linearGradient>
        <radialGradient id="wr-vignette" cx="50%" cy="46%" r="72%">
          <stop offset="55%" stopColor="#060D18" stopOpacity="0" />
          <stop offset="100%" stopColor="#060D18" stopOpacity="0.85" />
        </radialGradient>
      </defs>

      <rect width="1600" height="900" fill="url(#wr-navy-depth)" />

      {/* ── Far wall: Saul Bass diagonal slabs ───────────────────────── */}
      <polygon points="0,0 470,0 250,900 0,900" fill="#12213A" opacity="0.5" />
      <polygon points="470,0 520,0 300,900 250,900" fill="#0A1424" opacity="0.8" />
      <polygon points="1210,0 1600,0 1600,900 1360,900" fill="#0E1B30" opacity="0.7" />
      <polygon points="1170,0 1210,0 1360,900 1320,900" fill="#060D18" opacity="0.55" />

      {/* Narrow window slit with distant crenellations of Jerusalem */}
      <g opacity="0.75">
        <rect x="1300" y="140" width="56" height="190" fill="#060D18" />
        <path
          d="M 1300 300 L 1300 284 L 1310 284 L 1310 292 L 1320 292 L 1320 278 L 1334 278 L 1334 290 L 1346 290 L 1346 282 L 1356 282 L 1356 330 L 1300 330 Z"
          fill="#12213A"
        />
        <circle cx="1328" cy="186" r="2.2" fill="#F4E7CE" opacity="0.5" className="anim-twinkle" />
      </g>

      {/* ── Stepped archway (Monument Valley depth) ─────────────────── */}
      {/* Right-hand extrusion faces give the wall its thickness */}
      <polygon points="1060,150 1112,182 1112,720 1060,720" fill="#081221" opacity="0.9" />
      <polygon points="1060,150 1112,182 568,182 540,150" fill="#16284A" opacity="0.35" />

      {/* Wall mass with the arch opening cut out (even-odd fill) */}
      <path
        fillRule="evenodd"
        fill="#10203A"
        opacity="0.82"
        d={`M 540 150 L 1060 150 L 1060 720 L 540 720 Z ${ARCH_OPENING_PATH}`}
      />

      {/* Night sky seen through the arch */}
      <path fill="url(#wr-arch-sky)" d={ARCH_OPENING_PATH} />

      {/* Distant Bethlehem hill and the guiding star, framed by the arch */}
      <polygon points="650,720 650,610 700,590 742,604 790,572 846,598 900,584 950,606 950,720" fill="#0B1628" />
      <g fill="#12213A">
        <rect x="772" y="560" width="22" height="22" />
        <rect x="798" y="552" width="16" height="30" />
        <rect x="818" y="566" width="24" height="16" />
      </g>
      <g fill="#E5A024" opacity="0.5">
        <rect x="778" y="568" width="4" height="5" />
        <rect x="803" y="560" width="3" height="5" />
      </g>
      <g transform="translate(838, 330)">
        <g className="anim-star">
          <polygon points="0,-22 3,-3 22,0 3,3 0,22 -3,3 -22,0 -3,-3" fill="#F7C65E" opacity="0.55" />
          <polygon
            points="0,-9 1.4,-1.4 9,0 1.4,1.4 0,9 -1.4,1.4 -9,0 -1.4,-1.4"
            fill="#F4E7CE"
            opacity="0.7"
            transform="rotate(45)"
          />
        </g>
      </g>

      {/* Lit inner jamb on the lantern side */}
      <polygon
        points={`${ARCH_CENTER_X - ARCH_RADIUS},${ARCH_SPRING_Y} ${ARCH_CENTER_X - ARCH_RADIUS + 18},${ARCH_SPRING_Y + 10} ${ARCH_CENTER_X - ARCH_RADIUS + 18},720 ${ARCH_CENTER_X - ARCH_RADIUS},720`}
        fill={lampColor}
        opacity="0.12"
      />

      {/* Voussoir joints and crimson keystone */}
      <g stroke="#F4E7CE" strokeOpacity="0.07" strokeWidth="2" fill="none">
        {voussoirJoints.map(({ inner, outer }, i) => (
          <line key={i} x1={inner.x} y1={inner.y} x2={outer.x} y2={outer.y} />
        ))}
        <path
          d={`M ${ARCH_CENTER_X - VOUSSOIR_OUTER_RADIUS} ${ARCH_SPRING_Y} A ${VOUSSOIR_OUTER_RADIUS} ${VOUSSOIR_OUTER_RADIUS} 0 0 1 ${ARCH_CENTER_X + VOUSSOIR_OUTER_RADIUS} ${ARCH_SPRING_Y}`}
        />
      </g>
      <polygon
        points={`${ARCH_CENTER_X - 14},${ARCH_SPRING_Y - VOUSSOIR_OUTER_RADIUS - 6} ${ARCH_CENTER_X + 14},${ARCH_SPRING_Y - VOUSSOIR_OUTER_RADIUS - 6} ${ARCH_CENTER_X + 9},${ARCH_SPRING_Y - ARCH_RADIUS} ${ARCH_CENTER_X - 9},${ARCH_SPRING_Y - ARCH_RADIUS}`}
        fill="#B8282E"
        opacity="0.35"
      />

      {/* Stepped crenellated cornice */}
      <path
        d="M 520 150 L 520 118 L 556 118 L 556 132 L 600 132 L 600 112 L 640 112 L 640 132 L 690 132 L 690 112 L 730 112 L 730 132 L 780 132 L 780 104 L 820 104 L 820 132 L 870 132 L 870 112 L 910 112 L 910 132 L 960 132 L 960 112 L 1000 112 L 1000 132 L 1044 132 L 1044 118 L 1080 118 L 1080 150 Z"
        fill="#12213A"
        opacity="0.75"
      />

      {/* Steps descending toward the desk */}
      <polygon points="620,720 980,720 1000,736 600,736" fill="#12213A" opacity="0.7" />
      <polygon points="600,736 1000,736 1024,754 576,754" fill="#0E1B30" opacity="0.75" />
      <polygon points="576,754 1024,754 1052,774 548,774" fill="#0B1628" opacity="0.8" />
      <g stroke="#E5A024" strokeOpacity="0.1" strokeWidth="1.5">
        <line x1="620" y1="720" x2="980" y2="720" />
        <line x1="600" y1="736" x2="1000" y2="736" />
        <line x1="576" y1="754" x2="1024" y2="754" />
      </g>

      {/* ── Hanging lantern and its breathing light shaft ───────────── */}
      <g className="anim-lantern">
        <polygon points="330,250 372,250 820,900 120,900" fill="url(#wr-lamp-shaft)" />
        <circle cx="351" cy="236" r="130" fill="url(#wr-lamp-halo)" />
      </g>
      <g transform="translate(351, 70)">
        <g className="anim-pendulum">
          <line x1="0" y1="0" x2="0" y2="128" stroke="#E5A024" strokeOpacity="0.3" strokeWidth="2" />
          <polygon points="-12,128 12,128 18,140 -18,140" fill="#12213A" stroke="#E5A024" strokeOpacity="0.35" strokeWidth="1.5" />
          <polygon points="-15,140 15,140 11,182 -11,182" fill={lampColor} opacity="0.45" />
          <polygon points="-5,148 5,148 3,176 -3,176" fill={lampCore} opacity="0.75" />
          <polygon points="-18,182 18,182 10,192 -10,192" fill="#12213A" stroke="#E5A024" strokeOpacity="0.35" strokeWidth="1.5" />
        </g>
      </g>

      {/* ── Desk plane ──────────────────────────────────────────────── */}
      <polygon points="0,790 1600,720 1600,900 0,900" fill="url(#wr-desk)" />
      <line x1="0" y1="790" x2="1600" y2="720" stroke="#E5A024" strokeOpacity="0.16" strokeWidth="2" />

      {/* Dossier folder bound with crimson cord */}
      <g transform="translate(250, 838) rotate(-7)" opacity="0.8">
        <rect x="-150" y="-46" width="300" height="104" fill="#12213A" />
        <rect x="-150" y="-60" width="84" height="16" fill="#12213A" />
        <rect x="-140" y="-38" width="280" height="88" fill="none" stroke="#F4E7CE" strokeOpacity="0.07" strokeWidth="1.5" />
        <g stroke="#B8282E" strokeOpacity="0.6" strokeWidth="3" fill="none">
          <line x1="-150" y1="4" x2="150" y2="4" />
          <line x1="40" y1="-46" x2="40" y2="58" />
          <path d="M 40 4 Q 70 34 96 58" />
          <path d="M 40 4 Q 14 40 -6 58" />
        </g>
        <circle cx="40" cy="4" r="11" fill="#7E191E" />
        <circle cx="40" cy="4" r="6" fill="none" stroke="#B8282E" strokeWidth="1.5" />
      </g>

      {/* Rolled survey map */}
      <g transform="translate(980, 820) rotate(-4)" opacity="0.7">
        <rect x="-120" y="-12" width="240" height="24" fill="#16284A" />
        <ellipse cx="120" cy="0" rx="7" ry="12" fill="#0B1628" stroke="#E5A024" strokeOpacity="0.3" strokeWidth="1.5" />
        <ellipse cx="120" cy="0" rx="2.5" ry="5" fill="#E5A024" opacity="0.35" />
        <line x1="-40" y1="-12" x2="-40" y2="12" stroke="#B8282E" strokeOpacity="0.55" strokeWidth="4" />
      </g>

      {/* Surveyor's brass dividers */}
      <g transform="translate(1180, 770)" opacity="0.55">
        <circle cx="0" cy="0" r="7" fill="#E5A024" opacity="0.6" />
        <polygon points="-3,4 3,4 -62,108 -66,104" fill="#E5A024" opacity="0.5" />
        <polygon points="-3,4 3,4 74,100 70,104" fill="#E5A024" opacity="0.5" />
      </g>

      {/* ── Compass arcs and survey lines ───────────────────────────── */}
      <g fill="none" stroke="#E5A024" strokeOpacity="0.13">
        <circle cx={COMPASS_CENTER.x} cy={COMPASS_CENTER.y} r="190" strokeWidth="1" />
        <circle cx={COMPASS_CENTER.x} cy={COMPASS_CENTER.y} r="300" strokeWidth="1.5" strokeDasharray="2 10" />
        <line x1="1100" y1={COMPASS_CENTER.y} x2="1600" y2={COMPASS_CENTER.y} strokeWidth="1" />
        <line x1={COMPASS_CENTER.x} y1="440" x2={COMPASS_CENTER.x} y2="900" strokeWidth="1" />
      </g>
      <g transform={`translate(${COMPASS_CENTER.x}, ${COMPASS_CENTER.y})`}>
        <g className="anim-spin-reverse" stroke="#E5A024" strokeOpacity="0.16" fill="none">
          <circle r="244" strokeWidth="1.5" />
          {compassTicks.map(({ from, to, isMajor }, i) => (
            <line key={i} x1={from.x} y1={from.y} x2={to.x} y2={to.y} strokeWidth={isMajor ? 2 : 1} />
          ))}
        </g>
      </g>

      {/* ── Crimson dossier cord accents ───────────────────────────── */}
      <g fill="none" stroke="#B8282E" strokeOpacity="0.35" strokeWidth="2.5">
        <line x1="0" y1="118" x2="380" y2="0" />
        <line x1="1280" y1="900" x2="1600" y2="676" />
      </g>
      <circle cx="104" cy="86" r="6" fill="#B8282E" opacity="0.55" />
      <circle cx="1520" cy="732" r="6" fill="#B8282E" opacity="0.55" />

      {/* Topographic contour ticks */}
      <g fill="none" stroke="#F4E7CE" strokeOpacity="0.06" strokeWidth="1.2">
        <path d="M 30 880 Q 110 820 190 868 T 340 858" />
        <path d="M 10 846 Q 115 776 220 834 T 390 822" />
      </g>

      <rect width="1600" height="900" fill="url(#wr-vignette)" />
    </svg>
  );
};
