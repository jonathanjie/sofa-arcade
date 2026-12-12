import React from "react";
import { patrolNodes } from "../../../shared/patrols";

interface Props {
  activePath: string[];
  pathLocked: boolean;
  currentHora: string;
  fogActive: boolean;
  watch?: number;
}

/*
 * Map orientation: the escape runs south-west, which is drawn to the right.
 * That puts the Mediterranean along the upper-right edge (Gaza and the mouth
 * of the Brook of Egypt sit on it) and the Dead Sea at the lower left.
 * The compass rose therefore points north toward the upper left.
 */
const MAP_NORTH_DEG = -45;

const NODE_RADIUS = 20;
const LABEL_HALO = { stroke: "#060D18", strokeWidth: 3, paintOrder: "stroke" as const };

/** Offset of the watchtower glyph from its node centre. */
const TOWER_OFFSET = { x: 17, y: -18 };

function isConsecutiveStep(path: string[], fromId: string, toId: string) {
  const fromIdx = path.indexOf(fromId);
  return fromIdx >= 0 && path[fromIdx + 1] === toId;
}

/** A flat-topped limestone butte drawn as three faces (Monument Valley style). */
const Butte: React.FC<{ x: number; y: number; width: number; height: number }> = ({ x, y, width, height }) => {
  const depth = 6;
  const left = x - width / 2;
  const right = x + width / 2;
  return (
    <g>
      <polygon points={`${left},${y} ${right},${y} ${right},${y + height} ${left},${y + height}`} fill="#0A1526" />
      <polygon points={`${right},${y} ${right + depth},${y - depth} ${right + depth},${y + height - depth} ${right},${y + height}`} fill="#E5A024" opacity="0.16" />
      <polygon points={`${left},${y} ${left + depth},${y - depth} ${right + depth},${y - depth} ${right},${y}`} fill="#1B2F50" />
      <line x1={left} y1={y + height * 0.45} x2={right} y2={y + height * 0.45} stroke="#F4E7CE" strokeOpacity="0.06" strokeWidth="1" />
    </g>
  );
};

/** Terraced plateau: a dark escarpment face sits below the lit top surface. */
const Plateau: React.FC<{ points: string; fill: string; stepDepth?: number }> = ({ points, fill, stepDepth = 7 }) => (
  <g>
    <polygon points={points} fill="#060D18" opacity="0.75" transform={`translate(0, ${stepDepth})`} />
    <polygon points={points} fill={fill} stroke="#F4E7CE" strokeOpacity="0.07" strokeWidth="1.2" strokeLinejoin="round" />
  </g>
);

const compassTicks = Array.from({ length: 36 }, (_, i) => {
  const rad = ((i * 10 - 90) * Math.PI) / 180;
  const inner = i % 9 === 0 ? 24 : 27.5;
  return {
    x1: inner * Math.cos(rad),
    y1: inner * Math.sin(rad),
    x2: 30 * Math.cos(rad),
    y2: 30 * Math.sin(rad),
    isMajor: i % 9 === 0
  };
});

export const JudeaEscapeMapSvg: React.FC<Props> = ({ activePath, pathLocked, currentHora, fogActive, watch }) => {
  const nodes = patrolNodes(watch);
  const nodeById = new Map(nodes.map(n => [n.id, n]));
  const patrolledNodes = nodes.filter(n => n.patrolledHoras.includes(currentHora));
  const current = nodeById.get(activePath[activePath.length - 1]);
  const nextStops = pathLocked ? [] : current?.next ?? [];
  const patrolList = patrolledNodes.map(n => n.id).join(", ") || "none";

  return (
    <svg viewBox="0 0 860 360" role="img" aria-label={`Route ${activePath.join(" to ")}. Patrols at ${currentHora}: ${patrolList}.`}
      className="w-full rounded-lg border-2 border-[#E5A024]/30 bg-[#060D18]">
      <defs>
        <linearGradient id="jm-sea" x1="0" y1="0" x2="0.4" y2="1">
          <stop offset="0%" stopColor="#040912" />
          <stop offset="100%" stopColor="#0A172B" />
        </linearGradient>
        <linearGradient id="jm-dead-sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#081426" />
          <stop offset="100%" stopColor="#050B16" />
        </linearGradient>
        <linearGradient id="jm-beam" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#B8282E" stopOpacity="0.78" />
          <stop offset="70%" stopColor="#B8282E" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#B8282E" stopOpacity="0" />
        </linearGradient>
        <radialGradient id="jm-fog" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#F4E7CE" stopOpacity="0.26" />
          <stop offset="60%" stopColor="#DFCFAF" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#DFCFAF" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="jm-node-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#F7C65E" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#E5A024" stopOpacity="0" />
        </radialGradient>
        {/* User-space region: a straight horizontal edge has a zero-height bounding box. */}
        <filter id="jm-glow" filterUnits="userSpaceOnUse" x="0" y="0" width="860" height="360">
          <feGaussianBlur stdDeviation="3.5" />
        </filter>
      </defs>

      {/* ── Terrain ─────────────────────────────────────────────────── */}
      <rect width="860" height="360" fill="#0B1628" />

      {/* Judean highlands: stepped limestone terraces */}
      <Plateau points="0,34 70,18 150,30 232,0 340,0 372,44 352,112 388,150 356,232 306,262 326,330 252,360 0,360" fill="#0E1B30" />
      <Plateau points="34,92 108,70 172,90 222,58 300,70 314,132 292,204 250,242 196,252 150,300 64,300 30,236" fill="#11203A" />
      <Plateau points="70,140 130,122 196,140 236,118 270,146 254,206 206,224 150,250 92,236 64,190" fill="#14264A" stepDepth={5} />

      {/* Negev mesas toward the border */}
      <Plateau points="452,312 540,296 600,324 690,306 770,334 790,360 452,360" fill="#0E1B30" stepDepth={6} />
      <Plateau points="400,0 520,0 506,30 440,44 404,26" fill="#0E1B30" stepDepth={5} />

      {/* Free-standing buttes in the gaps between waypoint columns */}
      <Butte x={345} y={130} width={30} height={18} />
      <Butte x={498} y={142} width={30} height={18} />
      <Butte x={700} y={304} width={28} height={16} />
      <Butte x={160} y={326} width={34} height={18} />

      {/* Dry wadis: dark channel with a faint sand-coloured bed line */}
      <g fill="none" strokeLinecap="round">
        <g stroke="#070F1D" strokeWidth="5" opacity="0.7">
          <path d="M 150 0 C 172 40 140 80 176 120 S 194 172 170 230 S 198 300 182 360" />
          <path d="M 300 360 C 340 332 380 346 410 332 S 500 336 530 310 S 562 236 532 200 S 540 118 562 26" />
          <path d="M 740 360 C 770 330 760 300 800 270 S 842 230 828 190 S 842 150 852 140" />
        </g>
        <g stroke="#DFCFAF" strokeOpacity="0.09" strokeWidth="1">
          <path d="M 150 0 C 172 40 140 80 176 120 S 194 172 170 230 S 198 300 182 360" />
          <path d="M 300 360 C 340 332 380 346 410 332 S 500 336 530 310 S 562 236 532 200 S 540 118 562 26" />
          <path d="M 740 360 C 770 330 760 300 800 270 S 842 230 828 190 S 842 150 852 140" />
        </g>
      </g>

      {/* Mediterranean (Mare Nostrum) along the upper-right coast */}
      <path
        d="M 520 0 L 860 0 L 860 150 C 830 134 800 120 760 102 C 720 86 690 72 650 54 C 604 34 560 16 520 0 Z"
        fill="url(#jm-sea)"
      />
      <path
        d="M 520 0 C 560 16 604 34 650 54 C 690 72 720 86 760 102 C 800 120 830 134 860 150"
        fill="none"
        stroke="#F4E7CE"
        strokeOpacity="0.3"
        strokeWidth="1.5"
      />
      <g fill="none" stroke="#F4E7CE" strokeOpacity="0.08" strokeWidth="1">
        <path d="M 560 0 C 600 16 640 32 680 48 C 720 66 760 82 800 98 C 820 108 840 116 860 124" />
        <path d="M 620 0 C 660 14 700 30 740 46 C 780 62 820 78 860 92" />
      </g>
      <text x="760" y="40" textAnchor="middle" fill="#DFCFAF" fillOpacity="0.4" fontSize="9" fontFamily="Georgia, serif" fontStyle="italic" letterSpacing="3" transform="rotate(24 760 40)">
        MARE NOSTRUM
      </text>

      {/* Dead Sea silhouette at the lower left */}
      <path
        d="M 22 262 C 42 248 62 260 70 288 C 80 318 98 338 104 360 L 34 360 C 28 330 12 300 22 262 Z"
        fill="url(#jm-dead-sea)"
        stroke="#F4E7CE"
        strokeOpacity="0.22"
        strokeWidth="1.2"
      />
      <g stroke="#F4E7CE" strokeOpacity="0.08" strokeWidth="1">
        <line x1="34" y1="292" x2="60" y2="292" />
        <line x1="40" y1="314" x2="72" y2="314" />
        <line x1="46" y1="336" x2="86" y2="336" />
      </g>
      <text x="58" y="312" textAnchor="middle" fill="#DFCFAF" fillOpacity="0.4" fontSize="7" fontFamily="Georgia, serif" fontStyle="italic" letterSpacing="1.5" transform="rotate(68 58 312)">
        MARE MORTUUM
      </text>

      {/* Brook of Egypt border line */}
      <path d="M 812 124 Q 790 250 742 360" fill="none" stroke="#E5A024" strokeOpacity="0.4" strokeWidth="2" strokeDasharray="6 5" />

      {/* Faint survey grid */}
      <g stroke="#F4E7CE" strokeOpacity="0.045" strokeWidth="1">
        {[172, 345, 525, 700].map((x) => (
          <line key={`gx-${x}`} x1={x} y1="0" x2={x} y2="360" />
        ))}
        {[120, 240].map((y) => (
          <line key={`gy-${y}`} x1="0" y1={y} x2="860" y2={y} />
        ))}
      </g>

      {/* ── Route edges ─────────────────────────────────────────────── */}
      <g strokeLinecap="round">
        {nodes.flatMap((n) =>
          n.next.map((targetId) => {
            const target = nodeById.get(targetId)!;
            return (
              <line
                key={`base-${n.id}-${targetId}`}
                x1={n.x}
                y1={n.y}
                x2={target.x}
                y2={target.y}
                stroke="#2A4268"
                strokeWidth="2"
              />
            );
          })
        )}
      </g>

      {/* Illuminate all options for the next hour, including guarded roads. */}
      {current && nextStops.map(id => {
        const target = nodeById.get(id)!;
        return (
          <line key={id} x1={current.x} y1={current.y} x2={target.x} y2={target.y}
            stroke="#BFD7EE" strokeWidth="2.5" strokeDasharray="4 4" />
        );
      })}

      {/* Locked corridor: blurred gold underglow, solid core, cream hairline */}
      {pathLocked && (
        <g strokeLinecap="round">
          {activePath.slice(1).map((toId, i) => {
            const from = nodeById.get(activePath[i]);
            const to = nodeById.get(toId);
            if (!from || !to) return null;
            return (
              <g key={`locked-${from.id}-${to.id}`}>
                <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="#E5A024" strokeWidth="12" opacity="0.55" filter="url(#jm-glow)" className="anim-lantern" />
                <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="#E5A024" strokeWidth="5" />
                <line x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="#F4E7CE" strokeWidth="1.2" strokeOpacity="0.8" />
              </g>
            );
          })}
        </g>
      )}

      {/* Preview trail: marching dashes over a soft gold bed */}
      {!pathLocked && (
        <g strokeLinecap="round">
          {nodes.flatMap((n) =>
            n.next
              .filter((targetId) => isConsecutiveStep(activePath, n.id, targetId))
              .map((targetId) => {
                const target = nodeById.get(targetId)!;
                return (
                  <g key={`preview-${n.id}-${targetId}`}>
                    <line x1={n.x} y1={n.y} x2={target.x} y2={target.y} stroke="#E5A024" strokeOpacity="0.22" strokeWidth="8" />
                    <line
                      x1={n.x}
                      y1={n.y}
                      x2={target.x}
                      y2={target.y}
                      stroke="#F7C65E"
                      strokeWidth="3"
                      strokeDasharray="8 4"
                      className="anim-dash"
                    />
                  </g>
                );
              })
          )}
        </g>
      )}

      {/* ── Patrol searchlights (nodes patrolled at the current hora) ─ */}
      {patrolledNodes.map((n, i) => (
        <g key={`patrol-${n.id}`}>
          <g transform={`translate(${n.x}, ${n.y})`}>
            <g className="anim-alert">
              <circle r="29" fill="none" stroke="#F07373" strokeWidth="2" strokeDasharray="5 3" />
            </g>
          </g>
          <g transform={`translate(${n.x + TOWER_OFFSET.x}, ${n.y + TOWER_OFFSET.y}) rotate(28)`}>
            <g className="anim-searchlight" style={{ animationDelay: `${-i * 1.3}s` }}>
              <polygon points="0,0 -17,-72 17,-72" fill="url(#jm-beam)" />
              <line x1="0" y1="0" x2="0" y2="-68" stroke="#F4E7CE" strokeOpacity="0.18" strokeWidth="1" />
            </g>
          </g>
        </g>
      ))}

      {/* ── Fog over Judea: slow drifting mist banks ───────────────── */}
      {fogActive && (
        <g className="pointer-events-none">
          <g transform="translate(500, 236)">
            <g className="anim-mist">
              <ellipse rx="240" ry="96" fill="url(#jm-fog)" />
            </g>
          </g>
          <g transform="translate(380, 140)">
            <g className="anim-mist" style={{ animationDuration: "15s", animationDelay: "-5s" }}>
              <ellipse rx="200" ry="64" fill="url(#jm-fog)" />
            </g>
          </g>
          <g transform="translate(690, 170)">
            <g className="anim-mist" style={{ animationDuration: "13s", animationDelay: "-9s" }}>
              <ellipse rx="150" ry="70" fill="url(#jm-fog)" />
            </g>
          </g>
          <g fill="none" stroke="#F4E7CE" strokeOpacity="0.1" strokeWidth="6" strokeLinecap="round">
            <path d="M 260 210 C 340 196 420 222 520 204" />
            <path d="M 400 280 C 480 268 560 292 660 272" />
          </g>
        </g>
      )}

      {/* ── Waypoint nodes ──────────────────────────────────────────── */}
      {nodes.map((n) => {
        const active = activePath.includes(n.id);
        const patrolledNow = n.patrolledHoras.includes(currentHora);
        const isTerminal = n.next.length === 0 || n.layer === 0;
        const ringColor = active ? "#F4E7CE" : patrolledNow ? "#B8282E" : nextStops.includes(n.id) ? "#BFD7EE" : "#4A648C";
        return (
          <g key={n.id}>
            {active && <circle cx={n.x} cy={n.y} r={NODE_RADIUS + 14} fill="url(#jm-node-glow)" />}
            <circle cx={n.x} cy={n.y} r={NODE_RADIUS + 2} fill="#060D18" />
            <circle cx={n.x} cy={n.y} r={NODE_RADIUS} fill={active ? "#E5A024" : "#12213A"} stroke={ringColor} strokeWidth="2.5" />
            <circle
              cx={n.x}
              cy={n.y}
              r={NODE_RADIUS - 5}
              fill="none"
              stroke={active ? "#060D18" : "#F4E7CE"}
              strokeOpacity={active ? 0.35 : 0.12}
              strokeWidth="1"
              strokeDasharray={isTerminal ? undefined : "2 3"}
            />
            <text
              x={n.x}
              y={n.y + 4}
              textAnchor="middle"
              fill={active ? "#060D18" : "#F4E7CE"}
              fontSize="15"
              fontWeight="bold"
              fontFamily="ui-monospace, monospace"
            >
              {n.id}
            </text>

            {/* Watchtower glyph with a flickering crimson beacon */}
            {patrolledNow && (
              <g transform={`translate(${n.x + TOWER_OFFSET.x}, ${n.y + TOWER_OFFSET.y})`}>
                <rect x="-4" y="-2" width="8" height="10" fill="#060D18" stroke="#B8282E" strokeWidth="1.2" />
                <path d="M -6 -2 L -6 -5 L -3 -5 L -3 -3 L 3 -3 L 3 -5 L 6 -5 L 6 -2 Z" fill="#B8282E" />
                <g transform="translate(0, -9)">
                  <g className="anim-torch">
                    <polygon points="0,-6 4,2 -4,2" fill="#F7C65E" />
                    <polygon points="0,-2 2,2 -2,2" fill="#B8282E" />
                  </g>
                </g>
              </g>
            )}

            <text x={n.x} y={n.y + 36} textAnchor="middle" fill="#F4E7CE" fontSize="13" fontWeight="bold" {...LABEL_HALO}>
              {n.name}
            </text>
            <text x={n.x} y={n.y + 51} textAnchor="middle" fill="#DFCFAF" fontSize="12" {...LABEL_HALO}>
              {n.hora}
              {n.band ? ` · ${n.band}` : ""}
            </text>
          </g>
        );
      })}

      {/* Draw the key over the searchlights so the moving beams cannot obscure it. */}
      <g transform="translate(18 18)" fontFamily="ui-monospace, monospace" fontWeight="bold" fontSize="11" fill="#F4E7CE">
        <rect x="-9" y="-12" width={nextStops.length ? 322 : 201} height="24" fill="#060D18" fillOpacity="0.9" />
        <line x2="22" stroke="#F7C65E" strokeWidth="3" />
        <text x="29" y="4">{pathLocked ? "LOCKED" : "ROUTE"}</text>
        <circle cx="102" r="6" fill="none" stroke="#F07373" strokeWidth="2" strokeDasharray="4 2" />
        <text x="116" y="4">PATROL NOW</text>
        {nextStops.length > 0 && (
          <>
            <line x1="208" x2="232" stroke="#BFD7EE" strokeWidth="2.5" strokeDasharray="4 3" />
            <text x="239" y="4">NEXT ROADS</text>
          </>
        )}
      </g>

      {/* ── Brass compass rose (north toward the upper left) ───────── */}
      <g transform="translate(812, 312)">
        <circle r="33" fill="#060D18" fillOpacity="0.9" stroke="#E5A024" strokeWidth="1.5" />
        <g className="anim-spin-slow">
          {compassTicks.map((t, i) => (
            <line
              key={i}
              x1={t.x1}
              y1={t.y1}
              x2={t.x2}
              y2={t.y2}
              stroke={t.isMajor ? "#F7C65E" : "#E5A024"}
              strokeOpacity={t.isMajor ? 0.9 : 0.5}
              strokeWidth={t.isMajor ? 1.6 : 0.8}
            />
          ))}
        </g>
        <circle r="22" fill="none" stroke="#E5A024" strokeOpacity="0.35" strokeWidth="0.8" />
        <g transform={`rotate(${MAP_NORTH_DEG})`}>
          <g className="anim-compass">
            {/* Inter-cardinal points sit under the cardinal star */}
            <polygon points="0,-12 2.4,-2.4 12,0 2.4,2.4 0,12 -2.4,2.4 -12,0 -2.4,-2.4" fill="#DFCFAF" opacity="0.6" transform="rotate(45)" />
            <polygon points="0,-21 4,-4 0,0" fill="#B8282E" />
            <polygon points="0,-21 -4,-4 0,0" fill="#7E191E" />
            <polygon points="0,21 4,4 0,0" fill="#E5A024" />
            <polygon points="0,21 -4,4 0,0" fill="#B07A16" />
            <polygon points="21,0 4,-4 0,0" fill="#F4E7CE" />
            <polygon points="21,0 4,4 0,0" fill="#DFCFAF" />
            <polygon points="-21,0 -4,-4 0,0" fill="#F4E7CE" />
            <polygon points="-21,0 -4,4 0,0" fill="#DFCFAF" />
            <text y="-36" textAnchor="middle" fill="#F7C65E" fontSize="8" fontWeight="bold" fontFamily="Georgia, serif" {...LABEL_HALO}>
              N
            </text>
          </g>
        </g>
        <circle r="3" fill="#B8282E" stroke="#F4E7CE" strokeWidth="1" />
      </g>
    </svg>
  );
};
