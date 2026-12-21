import React from "react";

interface Props {
  imagePath: string;
}

/*
 * Transparent motion layer that sits on top of each comic panel.
 * Coordinates are in the 1600x900 panel space and match the light sources
 * painted in each image (stars, lamps, torches, the sun). The layer shares
 * the image's Ken Burns drift, so the effects stay pinned to the artwork.
 */

type GradientId = "sa-gold" | "sa-gold-soft" | "sa-crimson" | "sa-cream";

const Glow: React.FC<{
  x: number;
  y: number;
  rx: number;
  ry?: number;
  gradient: GradientId;
  motion?: "anim-lantern" | "anim-torch" | "anim-star" | "anim-seal-glow" | "anim-rays";
  delay?: number;
}> = ({ x, y, rx, ry = rx, gradient, motion = "anim-lantern", delay = 0 }) => (
  <g transform={`translate(${x}, ${y})`}>
    <g className={motion} style={{ animationDelay: `${delay}s` }}>
      <ellipse rx={rx} ry={ry} fill={`url(#${gradient})`} />
    </g>
  </g>
);

/** Searchlight wedge. `angle` is the resting direction in degrees (0 = pointing right). */
const Beam: React.FC<{
  x: number;
  y: number;
  angle: number;
  length: number;
  halfWidth: number;
  gradient: "sa-beam-cream" | "sa-beam-crimson";
  delay?: number;
}> = ({ x, y, angle, length, halfWidth, gradient, delay = 0 }) => (
  <g transform={`translate(${x}, ${y}) rotate(${angle})`}>
    <g className="anim-searchlight" style={{ animationDelay: `${delay}s` }}>
      <polygon points={`0,-3 ${length},${-halfWidth} ${length},${halfWidth} 0,3`} fill={`url(#${gradient})`} />
    </g>
  </g>
);

/** Rising sparks from a fire source. Each spark has its own drift lane and phase. */
const Embers: React.FC<{ x: number; y: number; lanes: number[]; colors?: string[] }> = ({
  x,
  y,
  lanes,
  colors = ["#F7C65E", "#E5A024", "#F4E7CE"]
}) => (
  <g transform={`translate(${x}, ${y})`}>
    {lanes.map((dx, i) => (
      <g key={i} transform={`translate(${dx}, 0)`}>
        <g className="anim-ember" style={{ animationDelay: `${(-i * 0.73).toFixed(2)}s`, animationDuration: `${3 + (i % 3) * 0.6}s` }}>
          <rect x="-2.5" y="-2.5" width="5" height="5" transform="rotate(45)" fill={colors[i % colors.length]} />
        </g>
      </g>
    ))}
  </g>
);

/** Eight-ray Style-D star: four long cardinal rays, four short diagonal rays. */
const StarRays: React.FC<{ x: number; y: number; size: number }> = ({ x, y, size }) => {
  const thin = size * 0.06;
  const short = size * 0.45;
  return (
    <g transform={`translate(${x}, ${y})`}>
      <ellipse rx={size * 1.6} ry={size * 1.6} fill="url(#sa-gold)" className="anim-lantern" />
      <g className="anim-star">
        <polygon points={`0,${-size} ${thin},0 0,${size} ${-thin},0`} fill="#F7C65E" opacity="0.75" />
        <polygon points={`${-size},0 0,${thin} ${size},0 0,${-thin}`} fill="#F7C65E" opacity="0.75" />
        <g transform="rotate(45)">
          <polygon points={`0,${-short} ${thin},0 0,${short} ${-thin},0`} fill="#F4E7CE" opacity="0.6" />
          <polygon points={`${-short},0 0,${thin} ${short},0 0,${-thin}`} fill="#F4E7CE" opacity="0.6" />
        </g>
      </g>
    </g>
  );
};

/** Faint twinkling pin-prick stars. */
const Twinkles: React.FC<{ points: Array<[number, number]> }> = ({ points }) => (
  <g fill="#F4E7CE">
    {points.map(([px, py], i) => (
      <g key={i} transform={`translate(${px}, ${py})`}>
        <g className="anim-twinkle" style={{ animationDelay: `${(-i * 0.9).toFixed(1)}s` }}>
          <polygon points="0,-5 1,-1 5,0 1,1 0,5 -1,1 -5,0 -1,-1" />
        </g>
      </g>
    ))}
  </g>
);

/** Long, very slow sun rays fanning out from the horizon. */
const SunRays: React.FC<{ x: number; y: number }> = ({ x, y }) => {
  const rayCount = 16;
  return (
    <g transform={`translate(${x}, ${y})`}>
      <g className="anim-spin-slow">
        <g className="anim-rays">
          {Array.from({ length: rayCount }, (_, i) => (
            <polygon
              key={i}
              points="0,0 560,-26 560,26"
              fill="url(#sa-beam-gold)"
              transform={`rotate(${(360 / rayCount) * i})`}
            />
          ))}
        </g>
      </g>
    </g>
  );
};

function slideNumber(imagePath: string) {
  const match = imagePath.match(/comic-0?(\d+)/);
  return match ? Number(match[1]) : 0;
}

export const SlideAtmosphereOverlay: React.FC<Props> = ({ imagePath }) => {
  const slide = slideNumber(imagePath);

  return (
    <svg
      key={imagePath}
      viewBox="0 0 1600 900"
      preserveAspectRatio="xMidYMid slice"
      className="comic-ken-burns pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id="sa-gold">
          <stop offset="0%" stopColor="#F7C65E" stopOpacity="0.5" />
          <stop offset="45%" stopColor="#E5A024" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#E5A024" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="sa-gold-soft">
          <stop offset="0%" stopColor="#F7C65E" stopOpacity="0.28" />
          <stop offset="60%" stopColor="#E5A024" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#E5A024" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="sa-crimson">
          <stop offset="0%" stopColor="#E04A50" stopOpacity="0.5" />
          <stop offset="45%" stopColor="#B8282E" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#7E191E" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="sa-cream">
          <stop offset="0%" stopColor="#F4E7CE" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#F4E7CE" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="sa-beam-cream" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#F4E7CE" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#F4E7CE" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="sa-beam-crimson" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#E04A50" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#B8282E" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="sa-beam-gold" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#F7C65E" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#E5A024" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="sa-shaft" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#F7C65E" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#E5A024" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="sa-horizon" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#E5A024" stopOpacity="0" />
          <stop offset="50%" stopColor="#F7C65E" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#E5A024" stopOpacity="0" />
        </linearGradient>
      </defs>

      {slide === 9 && <Glow x={890} y={145} rx={96} gradient="sa-gold" motion="anim-torch" />}
      {slide === 10 && <>
        <StarRays x={210} y={147} size={42} />
        <Glow x={757} y={400} rx={132} gradient="sa-gold" />
        <Glow x={757} y={400} rx={42} gradient="sa-cream" motion="anim-torch" />
      </>}

      {/* 01 · Eastern riders: guiding star rays, gate torches, warm archway */}
      {slide === 1 && (
        <>
          <StarRays x={1121} y={62} size={78} />
          <Glow x={794} y={359} rx={70} gradient="sa-gold" motion="anim-torch" />
          <Glow x={1381} y={359} rx={70} gradient="sa-gold" motion="anim-torch" delay={-0.8} />
          <Glow x={1100} y={500} rx={230} ry={260} gradient="sa-gold-soft" />
        </>
      )}

      {/* 02 · Herod's desk: breathing oil lamp, diagonal light shaft with dust motes */}
      {slide === 2 && (
        <>
          <g className="anim-lantern">
            <polygon points="380,0 640,0 980,640 700,660" fill="url(#sa-shaft)" />
          </g>
          <Glow x={670} y={580} rx={200} ry={150} gradient="sa-gold" />
          <Glow x={670} y={575} rx={46} gradient="sa-gold" motion="anim-torch" />
          <Embers x={700} y={480} lanes={[-150, -70, 0, 70, 140]} colors={["#F4E7CE", "#F7C65E"]} />
        </>
      )}

      {/* 03 · Kataluma night: watchtower beams, stable lantern halo, moon */}
      {slide === 3 && (
        <>
          <Glow x={220} y={75} rx={110} gradient="sa-cream" />
          <Beam x={392} y={158} angle={-6} length={460} halfWidth={46} gradient="sa-beam-cream" />
          <Beam x={675} y={230} angle={-10} length={380} halfWidth={40} gradient="sa-beam-cream" delay={-2.4} />
          <Glow x={1148} y={500} rx={260} ry={220} gradient="sa-gold-soft" />
          <Glow x={1330} y={172} rx={120} gradient="sa-gold" />
          <Glow x={1330} y={172} rx={40} gradient="sa-gold" motion="anim-torch" />
        </>
      )}

      {/* 04 · Red seal twist: pulsing seal, palace torches, crimson frame */}
      {slide === 4 && (
        <>
          <Glow x={689} y={660} rx={300} ry={200} gradient="sa-crimson" motion="anim-seal-glow" />
          <Glow x={40} y={630} rx={160} gradient="sa-gold" motion="anim-torch" />
          <Glow x={1081} y={316} rx={42} gradient="sa-crimson" motion="anim-torch" />
          <Glow x={1191} y={287} rx={42} gradient="sa-crimson" motion="anim-torch" delay={-0.6} />
          <Glow x={1383} y={206} rx={42} gradient="sa-crimson" motion="anim-torch" delay={-1.2} />
          <g className="anim-lantern">
            <rect x="10" y="10" width="1580" height="880" fill="none" stroke="#B8282E" strokeWidth="6" strokeOpacity="0.45" />
            <rect x="26" y="26" width="1548" height="848" fill="none" stroke="#B8282E" strokeWidth="1.5" strokeOpacity="0.3" />
          </g>
        </>
      )}

      {/* 05 · Defection: window lantern halo and moon */}
      {slide === 5 && (
        <>
          <Glow x={1440} y={90} rx={130} gradient="sa-cream" />
          <Glow x={1230} y={630} rx={230} gradient="sa-gold" />
          <Glow x={1230} y={640} rx={50} gradient="sa-gold" motion="anim-torch" />
        </>
      )}

      {/* 06 · Magi beacon: wind-blown embers, beacon glow, star twinkles */}
      {slide === 6 && (
        <>
          <Glow x={300} y={100} rx={220} ry={170} gradient="sa-gold" motion="anim-torch" />
          <Embers x={320} y={90} lanes={[-30, -10, 10, 30, 50, 70, 90]} />
          <Twinkles points={[[1060, 90], [1240, 220], [1460, 140], [900, 260], [1340, 60], [700, 330]]} />
          <Glow x={1300} y={480} rx={260} ry={80} gradient="sa-gold-soft" />
        </>
      )}

      {/* 07 · Flight to Egypt: ridge patrol torches sweep crimson searchlights into the canyon */}
      {slide === 7 && (
        <>
          <Glow x={1200} y={100} rx={150} gradient="sa-cream" />
          <Beam x={230} y={80} angle={62} length={420} halfWidth={60} gradient="sa-beam-crimson" />
          <Beam x={600} y={70} angle={82} length={480} halfWidth={64} gradient="sa-beam-crimson" delay={-2.1} />
          <Beam x={790} y={100} angle={100} length={460} halfWidth={60} gradient="sa-beam-crimson" delay={-4} />
          {[
            [230, 80],
            [600, 70],
            [790, 100]
          ].map(([tx, ty], i) => (
            <Glow key={i} x={tx} y={ty} rx={40} gradient="sa-crimson" motion="anim-torch" delay={-i * 0.45} />
          ))}
        </>
      )}

      {/* 08 · Dawn in Egypt: slow sun rays, warm horizon band, river shimmer */}
      {slide === 8 && (
        <>
          <SunRays x={1056} y={300} />
          <Glow x={1056} y={300} rx={280} gradient="sa-gold" />
          <rect x="0" y="240" width="1600" height="140" fill="url(#sa-horizon)" className="anim-lantern" />
          <Glow x={900} y={730} rx={420} ry={60} gradient="sa-gold-soft" motion="anim-rays" />
        </>
      )}
    </svg>
  );
};
