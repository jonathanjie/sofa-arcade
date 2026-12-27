import { DARK, INK, PAPER, group, oval, path, rect, stroke } from './paint.mjs';
import { drawItem } from './props.mjs';

export const wardrobe = {
  hock: {
    skin: '#cd8056',
    cheek: '#b55138',
    hair: '#463331',
    shirt: '#f8e6bb',
    seam: '#22777d',
    short: '#254e72',
    shoe: '#307580',
  },
  mei: {
    skin: '#e9a772',
    cheek: '#cc6a45',
    hair: '#3f2b3c',
    shirt: '#ee5662',
    seam: '#a12f48',
    short: '#4a4277',
    shoe: '#fff5d1',
  },
  devi: {
    skin: '#91523a',
    cheek: '#813627',
    hair: '#33272e',
    shirt: '#edaf1c',
    seam: '#bc4f41',
    short: '#285e66',
    shoe: '#5c3751',
  },
  ahma: {
    skin: '#e4a177',
    cheek: '#bb5e45',
    hair: '#f6e6cf',
    shirt: '#a15181',
    seam: '#e08592',
    short: '#4b3f61',
    shoe: '#4b3f61',
  },
  din: {
    skin: '#ad6841',
    cheek: '#873e2c',
    hair: '#372732',
    shirt: '#66b588',
    seam: '#266e69',
    short: '#195672',
    shoe: '#fff2c6',
  },
  lim: {
    skin: '#d99566',
    cheek: '#bd6344',
    hair: '#f1e3cf',
    shirt: '#fff8df',
    seam: '#b4cbd2',
    short: '#445771',
    shoe: '#23a6b5',
  },
  partner: {
    skin: '#cb8052',
    cheek: '#b5613f',
    hair: '#565060',
    shirt: '#8f67bc',
    seam: '#5d4290',
    short: '#755045',
    shoe: '#a64231',
  },
  salmah: {
    skin: '#b36f4e',
    cheek: '#964539',
    hair: '#803852',
    shirt: '#e35f63',
    seam: '#a13053',
    short: '#68384e',
    shoe: '#194951',
  },
  ravi: {
    skin: '#9f5d41',
    cheek: '#843b31',
    hair: '#332830',
    shirt: '#ffbd38',
    seam: '#e7642f',
    short: '#275f78',
    shoe: '#fff5d1',
  },
  teh: {
    skin: '#efb17a',
    cheek: '#d46c49',
    hair: '#382f35',
    shirt: '#f4efc8',
    seam: '#2b8883',
    short: '#594249',
    shoe: '#39343b',
  },
};

function face(c, id, colors, startled, happy) {
  const { skin, cheek, hair } = colors;
  const glasses = id === 'lim' || id === 'teh' || id === 'ahma';
  const scarf = id === 'salmah';
  if (scarf) {
    path(c, 'M-25 -3 Q-24 -29 2 -28 Q21 -28 22 -3 L28 27 Q-17 36 -34 23Z', hair, '#56243a', 2);
  }
  path(c, 'M-17 -14 Q-2 -29 17 -15 Q22 -7 21 6 Q28 18 9 22 L-5 21 Q-20 17 -17 -14Z', skin, '#633638', 1.7);
  path(c, 'M-16 -1 L-6 12 L-2 21 L-16 17Z', cheek);
  oval(c, -15, 5, 5, 7, skin, '#743c34', 1.3);
  oval(c, -14, 6, 1.7, 2.8, cheek);
  if (scarf) {
    path(
      c,
      'M-21 0 Q-16 -23 4 -24 Q23 -23 23 -8 Q19 -13 8 -13 Q-4 -15 -10 -3 Q-15 8 -6 18 L10 25 L-21 31 Q-25 14 -21 0Z',
      '#f29378',
      '#9f3946',
      1.6,
    );
    path(c, 'M-19 12 Q-17 29 20 24 L6 37 Q-20 31 -19 12Z', '#ca4a62', hair, 1.5);
    oval(c, -11, 20, 2.4, 2.4, '#ffd78b');
  } else if (id === 'lim') {
    path(
      c,
      'M-20 0 Q-25 -11 -19 -17 Q-21 -22 -13 -21 Q-1 -28 3 -21 Q-11 -19 -9 -11 Q-19 -10 -11 3Z',
      hair,
      '#6c4840',
      1.4,
    );
    path(c, 'M-9 -15 Q-3 -29 16 -22 M-8 -10 Q-5 -25 17 -18', null, '#ede5d8', 2.7);
    path(c, 'M-6 -22 Q7 -25 15 -20', null, '#a58b79', 1);
  } else {
    path(
      c,
      'M-16 0 Q-24 -2 -23 -16 Q-23 -28 -10 -25 Q-8 -32 2 -27 Q15 -29 18 -22 Q26 -23 23 -9 Q15 -6 11 -14 Q10 -8 -4 -8 L1 -14 L-9 -10 L-11 2Z',
      hair,
      INK,
      1.8,
    );
    stroke(c, '#ffffff36', 3, -16, -19, -7, -22);
  }
  if (id === 'mei' || id === 'devi' || id === 'ahma') oval(c, -18, -21, 13, 12, hair, INK, 1.6);
  if (id === 'partner' || id === 'din') {
    path(c, 'M-22 -10 Q-26 -34 -1 -33 Q16 -34 21 -15 L29 -12 L24 -8 L-20 -8Z', '#f0bd60', '#92482c', 1.8);
    stroke(c, '#ae5c35', 4, -21, -15, 21, -15);
  }
  for (const x of [0, 15]) {
    if (happy) path(c, x ? 'M12 1 Q15 -4 18 1' : 'M-3 1 Q0 -4 3 1', null, INK, 2);
    else oval(c, x + 1, 2, startled ? 2.9 : 2.3, startled ? 4.1 : 3.1, INK);
    if (glasses) oval(c, x, 2, 7, 6.7, '#fffcdc20', '#38363a', 2);
    stroke(c, id === 'lim' ? '#f7e6cb' : '#593537', 2, x - 3, startled ? -9 : -5, x + 3, -7);
  }
  if (glasses) stroke(c, INK, 1.8, -15, -1, -7, 1);
  oval(c, 9, 7, 3.8, 2.8, cheek);
  oval(c, -6, 9, 4, 2.1, '#df594060');
  if (startled) oval(c, 10, 14, 3.7, 3.3, '#542727');
  else if (happy) path(c, 'M3 12 Q10 22 16 12Z', '#fff4d3', INK, 1.6);
  else stroke(c, '#703e38', 1.8, 5, 14, 13, 14);
}

// The room sends the time left on a grab. Keep the wind-up in sync on
// phones and TV, including a player who first sees it halfway through.
export function chasePose(p, time, motion) {
  if (p.mode !== 'pursuit' || p.carry || p.sit || (p.id !== 'lim' && p.id !== 'salmah')) return;
  const grabbing = p.reach > 0;
  if (!grabbing && !p.walk && p.say) return; // The initial double take.
  const phase = time * 0.014 + (p.id === 'lim' ? 0 : 1.6);
  const running = motion && p.walk;
  const stride = running ? Math.sin(phase) : 0;
  // Spread both elbows, hold the silhouette, then scoop low on the last
  // four simulation steps. Reduced motion holds the widest pose throughout.
  const left = motion ? p.reach : 300;
  const brace = grabbing ? Math.min(1, 0.4 + (550 - left) / 180) : 0;
  const t = grabbing ? Math.min(1, Math.max(0, (265 - left) / 185)) : 0;
  const scoop = t * t * (3 - 2 * t);
  return {
    brace,
    scoop,
    lean: 0.29 + brace * 0.1 + scoop * 0.3,
    stride,
    step: running ? stride * 20 : brace * 15,
    lift: running ? Math.cos(phase) : 0,
  };
}

function arm(c, p, id, lift, swing, front, chase) {
  const { shirt, skin, seam } = wardrobe[id];
  const start = front ? -13 + (chase ? chase.scoop * 7 : 0) : 14;
  let elbow = start + swing + (lift ? 6 : -3);
  let end = start + (lift ? 30 : swing * 1.5);
  let hand = lift ? -23 : p.sit ? -3 : 1;
  let ay = lift ? -7 : -9;
  if (chase) {
    const { lean, stride, brace, scoop } = chase;
    const wind = brace - scoop;
    const shoulder =
      lean + (front ? -1 : 1) * (-stride * 0.76 * (1 - brace) + wind * 1.18) + scoop * (front ? 0.44 : 0.84);
    const wrist = shoulder + 0.96 * (1 - brace) + (front ? 1.96 : 0.55) * wind + (front ? 0.27 : 0.12) * scoop;
    elbow = start + Math.sin(shoulder) * 19;
    ay = -24 + Math.cos(shoulder) * 19;
    end = elbow + Math.sin(wrist) * 21;
    hand = ay + Math.cos(wrist) * 21;
  }
  stroke(c, '#663d35', 13.5, start, -24, elbow, ay, end, hand);
  stroke(c, skin, 10.3, start, -24, elbow, ay, end, hand);
  if (id !== 'lim') {
    const sx = chase ? start + 0.62 * (elbow - start) : elbow;
    const sy = chase ? -24 + 0.62 * (ay + 24) : ay - 6;
    stroke(c, seam, 15.1, start, -24, sx - 1, sy);
    stroke(c, shirt, 13, start, -24, sx, sy);
  }
  oval(c, end, hand, 6.1, 5.9, skin, '#8d5039', 1);
  if (lift || chase) oval(c, end - 2, hand - 4, 3.3, 3, skin);
  if (id === 'lim' && front) {
    const x = end - (end - elbow) * 0.43,
      y = hand - (hand - ay) * 0.43;
    oval(c, x, y, 5.4, 5.2, '#b0e0db', INK, 2.4);
  }
}

/** Four silhouettes and an independent walk cycle, scaled around the feet. */
export function neighbour(c, p, time, motion = true) {
  const id = p.id,
    m = wardrobe[id];
  const school = id === 'ravi' || id === 'mei',
    lady = ['salmah', 'ahma', 'devi'].includes(id),
    cook = id === 'teh' || id === 'hock';
  const size = school ? 0.86 : lady ? 1.03 : 1;
  const rush = p.mode === 'pursuit';
  const chase = chasePose(p, time, motion);
  const react = p.mode === 'cheer';
  const looking = p.mode === 'tidy' || p.mode === 'look';
  const idle = motion ? Math.cos(time * 0.0027 + id.length * 1.7) : 0;
  const phase = time * (rush ? 0.014 : 0.01);
  const swing = motion && p.walk ? Math.sin(phase) : 0;
  const kneel = p.sit || looking;
  const hip = chase ? -46 + chase.stride ** 2 * 4 + chase.brace * 5 : kneel ? -32 : -46 - Math.abs(swing) * 3;
  const torso = (looking ? 13 : 0) + hip + (chase ? 0 : idle * 1.15);
  group(
    c,
    0,
    0,
    () => {
      for (const n of [1, -1]) {
        const step = (chase ? chase.step : swing * 14) * n;
        const x = n * 8;
        const lift = chase ? Math.max(0, n * chase.lift) : 0;
        const foot = (kneel ? 21 : step) + x - lift * 13;
        const y = -6 - (chase ? lift * 15 : motion && p.walk ? 8 * Math.max(0, n * Math.cos(phase)) : 0);
        const knee = kneel ? x + 24 : x + 4 + step * 0.63 + lift * 4;
        const k = kneel ? hip + 6 : hip + 17;
        stroke(c, '#784136', 13.6, x, hip, knee, k, foot, y);
        stroke(c, lady || cook ? m.short : m.skin, 10.6, x, hip, knee, k, foot, y);
        stroke(c, m.short, 18, x, hip, knee, k - 4);
        const bare = id === 'lim' && n === -1;
        oval(c, foot + 4, y + 2, 10.4, 5.5, bare ? m.skin : m.shoe, INK, 1.25);
        if (!bare) stroke(c, school ? '#df573a' : '#fffbdb', 2.3, foot + 4, y - 1, foot - 1, y - 3);
      }
      group(
        c,
        looking ? 10 : 0,
        torso,
        () => {
          arm(c, p, id, react || p.sit, -swing * 10, false, chase);
          const width = lady ? 1.1 : 1;
          group(
            c,
            0,
            0,
            () => {
              path(
                c,
                'M-17 -28 Q-11 -36 8 -34 Q18 -33 19 -20 L22 -3 L23 4 Q-1 10 -20 4 L-18 -10Z',
                m.shirt,
                '#78413b',
                2,
              );
              path(c, 'M-17 -29 L-10 -25 L-6 -3 L15 3 L-18 3Z', '#3a344827');
              if (lady) {
                if (chase)
                  group(
                    c,
                    0,
                    0,
                    () => {
                      path(c, 'M-18 -8 Q1 -2 20 -6 L29 17 Q8 26 -23 20Z', m.shirt, m.seam, 1.7);
                    },
                    1,
                    1,
                    -chase.lean * 0.7,
                  );
                else path(c, 'M-18 -3 Q2 2 20 -5 L26 18 Q8 24 -23 20Z', m.shirt, m.seam, 1.7);
                for (let i = 0; i < 16; i++) {
                  const x = (i % 4) * 10 - 13,
                    y = Math.floor(i / 4) * 10 - 18 + (i % 2) * 5;
                  oval(c, x, y, 2.9, 1.8, '#ffbf75', null, 0, 0.62);
                  oval(c, x, y, 1.6, 3, '#fff2be', null, 0, -0.6);
                }
              } else if (school) {
                stroke(c, PAPER, 3, -17, -14, 20, -14);
                stroke(c, m.seam, 3, -17, -8, 20, -8);
              } else if (cook) {
                path(c, 'M1 -34 L5 -34 L9 -23 L16 -23 L18 -34 L21 -30 L22 12 L-8 12 L-6 -21 L5 -22Z', DARK);
                rect(c, 1, -7, 16, 11, '#599b8c');
              } else if (id === 'lim') {
                path(c, 'M1 -33 Q12 -7 15 -30', null, m.seam, 3.5);
              } else {
                for (let x = -10; x <= 10; x += 8) stroke(c, '#e9eed5', 1.7, x, -30, x, 3);
                for (let y = -25; y < 6; y += 8) stroke(c, '#dae8b8', 1.3, -16, y, 19, y);
              }
            },
            width,
            1,
          );
          if (!chase) arm(c, p, id, !!p.carry || p.sit || react || (cook && p.mode === 'order'), swing * 10, true);
          if (p.carry) drawItem(c, p.carry, 23, -20, 0.76, -0.25);
          group(
            c,
            3,
            -51 + idle * 0.9,
            () => face(c, id, m, rush || looking || (!!p.say && !react), react || cook || id === 'partner'),
            1.13,
            1.12,
            chase ? -0.14 - chase.scoop * 0.39 : looking ? 0.28 : rush ? -0.19 : -0.035,
          );
          if (chase) arm(c, p, id, false, 0, true, chase);
        },
        1,
        1,
        chase ? chase.lean : looking ? 0.3 : rush ? 0.105 : 0,
      );
    },
    size * p.face,
    size,
  );
}
