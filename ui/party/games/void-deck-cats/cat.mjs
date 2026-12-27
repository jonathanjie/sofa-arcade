import { LOOKS } from '../../looks.mjs';
import { INK, brush, clip, curve, group, oval, path, poly, stroke } from './paint.mjs';

/** Each resident has a coat as well as a collar. Cream socks repeat on its
 * head, a recognisable marking from behind and in the tiny join portrait. */
export const coats = [
  ['#ff9b33', '#b8431c', '#fff0c9', 'tabby'],
  ['#333444', '#181f32', '#fff3da', 'tux'],
  ['#f7e9c9', '#db692f', '#fff5db', 'calico'],
  ['#92a6b3', '#46567b', '#dde7dc', 'tabby'],
  ['#ecd8c8', '#624140', '#f7e2cc', 'point'],
  ['#f3eedc', '#b99273', '#fff9df', 'snow'],
  ['#ab6746', '#573638', '#f5d795', 'tabby'],
  ['#553749', '#241f31', '#efad87', 'tux'],
  ['#333342', '#141e2b', '#4a4652', 'void'],
  ['#eca063', '#884735', '#ffdfa6', 'tux'],
  ['#e4b9a3', '#905c5b', '#fff5d4', 'point'],
  ['#758283', '#364254', '#dcdaca', 'tux'],
  ['#fff0dd', '#392835', '#fff5de', 'calico'],
  ['#b3a7a9', '#67586c', '#ece2c5', 'snow'],
  ['#605575', '#30283f', '#f5dbd5', 'tabby'],
  ['#fad998', '#c4562f', '#fff2d9', 'tabby'],
];

const silhouette =
  'M-28 -8 Q-32 -19 -30 -36 Q-29 -42 -23 -38 L-9 -28 Q-1 -30 8 -28 L23 -39 Q27 -42 29 -37 Q32 -26 28 -10 Q36 2 32 11 L35 13 Q30 23 17 25 Q0 31 -19 25 Q-30 22 -35 12 L-31 11 Q-35 4 -28 -8Z';
export function head(c, look, ...pose) {
  // The ginger tom has a narrow jaw and taller ears, even on his join stamp.
  if (look === 0) group(c, 0, 0, () => faceArt(c, look, ...pose), 0.87, 0.96);
  else faceArt(c, look, ...pose);
}
function faceArt(c, look, turn = 0, open = false, blink = false, back = false, happy = false) {
  const [fur, mark, cream, coat] = coats[look];
  const dark = ['void', 'tux'].includes(coat);
  path(c, silhouette, fur, INK, 2.65);
  clip(c, silhouette, () => {
    if (coat === 'tabby') {
      path(c, 'M-13 -30 L-10 -17 Q-7 -12 -7 -19 L-7 -31 M-4 -31 Q1 -3 3 -24 L4 -30 M8 -29 L8 -17 Q12 -13 15 -29', mark);
      for (const side of [-1, 1])
        group(
          c,
          0,
          0,
          () => {
            path(c, 'M35 -8 L23 0 Q19 4 34 1 M36 5 L23 8 Q21 11 36 12', mark);
          },
          side,
          1,
        );
    }
    if (coat === 'tux' && !back) {
      path(c, 'M-19 18 Q-6 3 -4 -18 Q0 -28 4 -14 Q6 5 19 12 L18 25 L-18 25Z', cream);
    }
    if (coat === 'calico') {
      path(c, 'M-36 -42 L-6 -38 Q-5 -6 -22 2 Q-34 5 -38 2Z', mark);
      path(c, 'M4 -35 Q-2 -13 13 -6 Q24 -3 36 -15 L34 -44Z', look === 12 ? '#dc702d' : '#3c343c');
    }
    if (coat === 'point') {
      path(c, 'M-32 -39 L-19 -39 L-9 -25 Q-20 -24 -29 -11 M9 -24 Q24 -21 30 -12 L32 -44Z', mark);
      if (!back) path(c, 'M-6 -12 Q0 -14 6 -13 Q34 -18 20 8 L10 16 L-10 16 Q-33 1 -18 -11Z', mark);
    }
    path(c, 'M-35 -10 Q-27 23 12 21 Q29 20 34 7 L37 32 L-40 33Z', '#47213830');
    path(c, 'M-33 -36 Q-29 -44 -25 -35 L-16 -26 L-25 -31 L-30 -13Z', '#fff2a94a');
  });
  if (back) {
    path(c, 'M-30 -12 Q-29 -34 -23 -33 M27 -12 Q29 -28 24 -34', null, '#f4bd815c', 2);
    return;
  }
  for (const side of [-1, 1]) {
    group(
      c,
      0,
      0,
      () => {
        path(c, 'M13 -25 L24 -34 Q27 -35 26 -17 Q22 -22 13 -25Z', '#ef8982', '#994956', 1.1);
        path(c, 'M20 -25 L25 -24 L23 -21 L26 -20 L23 -16Z', cream);
      },
      side,
      1,
    );
  }
  group(c, turn * 6.2, 0, () => {
    if (coat !== 'void' && coat !== 'point') {
      path(c, 'M-26 12 Q-22 3 -12 6 Q0 2 13 6 Q23 5 26 11 Q22 27 0 27 Q-18 27 -26 12Z', cream);
    }
    const darkFace = coat === 'point' || dark;
    for (const side of [-1, 1]) {
      group(
        c,
        side * 13.8,
        -2.1,
        () => {
          if (blink || happy) {
            path(c, 'M-6 2 Q0 -4 6 2', null, darkFace ? '#ffda8d' : '#37252b', 2.9);
          } else {
            const rim = darkFace ? '#ffc259' : '#ffdb83';
            oval(c, 0, 0, 6.4, 7.4, rim, INK, 1.4);
            oval(c, turn * 2, -0.2, 4.2, 6.7, '#211d28');
            oval(c, turn * 2 - 1, -3.2, 1.9, 1.9, '#fff5cf');
            if (!open) stroke(c, darkFace ? '#a89170' : '#85392c', 1.7, -4, -10, 3, -11);
          }
        },
        1 - Math.max(0, turn * side) * 0.27,
        1,
      );
    }
    if (open) {
      oval(c, 0, 14.2, 6.4, 6.5, '#542637', INK, 1);
      oval(c, 0.4, 17.2, 4, 2.5, '#ff8473');
    }
    const muzzle = coat === 'void' ? '#787075' : cream;
    oval(c, -6, 9.3, 8.2, 5.6, muzzle);
    oval(c, 6, 9.3, 8.2, 5.6, muzzle);
    path(c, 'M-9 12 Q-6 15 -3 13 L0 10 L3 13 Q7 15 9 12', null, INK, 1.5);
    path(c, 'M-4 6 Q0 4 4 6 Q3 9 0 10 Q-4 9 -4 6Z', '#e6796f', '#762f38', 1);
    for (const side of [-1, 1])
      group(
        c,
        0,
        0,
        () => {
          const fill = darkFace ? '#ffe7bd' : '#714031';
          oval(c, 9.5, 8.6, 0.9, 0.85, fill);
          oval(c, 12.7, 10.2, 0.87, 0.85, fill);
          stroke(c, fill, 1.1, 17, 9, 36, 6);
          stroke(c, fill, 1.1, 17, 12, 34, 15);
        },
        side,
        1,
      );
  });
}

export function portrait(canvas, look = 0) {
  const c = brush(canvas.getContext('2d'));
  c.clearRect(0, 0, canvas.width, canvas.height);
  group(
    c,
    canvas.width / 2,
    canvas.height * 0.543,
    () => {
      oval(c, 0, 19, 22, 16, LOOKS[look].colour, INK, 2);
      head(c, look, 0.1);
      oval(c, 1, 29, 5.6, 5.3, '#ffca4d', INK, 1.4);
      stroke(c, INK, 1.3, -1, 30, 3, 30);
    },
    canvas.width / 81,
  );
}

function tail(c, look, length, wag, jump) {
  const [fur, mark, cream, coat] = coats[look];
  const slim = look === 0;
  const start = [-length, slim ? -29 : -23];
  const a = [-length - 29 - 10 * wag, -18 - 13 * wag];
  const b = [-length - 37 - 7 * wag, -69 + 12 * wag - (slim ? 20 : 0)];
  const end = [-length - 15 + wag * 6, jump ? -31 : -59 + 10 * wag - (slim ? 12 : 0)];
  curve(c, INK, slim ? 11.8 : 15.2, ...start, ...a, ...b, ...end);
  curve(c, fur, slim ? 7.9 : 10.8, ...start, ...a, ...b, ...end);
  const part = (t) =>
    [0, 1].map(
      (i) => (1 - t) ** 3 * start[i] + 3 * (1 - t) ** 2 * t * a[i] + 3 * t ** 2 * (1 - t) * b[i] + t ** 3 * end[i],
    );
  if (coat === 'tabby' || coat === 'calico') {
    for (const t of [0.29, 0.56, 0.81]) stroke(c, mark, slim ? 7 : 8, ...part(t), ...part(t + 0.025));
  }
  stroke(c, coat === 'tabby' || coat === 'point' ? mark : cream, slim ? 7.9 : 10.4, ...part(0.942), ...end);
}

function leg(c, x, y, phase, fur, cream, front, jump, sit, swat, slim) {
  const step = Math.cos(phase);
  const height = sit ? 3 : jump ? 6 : swat ? -4 : (slim ? 19 : 12) - Math.max(0, Math.sin(phase)) * 4;
  const foot = jump ? (front ? 19 : -19) : swat ? 22 : step * (slim ? 11 : 7);
  const px = x + foot;
  const py = y + height;
  const knee = x + (front ? 1 : -1) * (sit ? 8 : slim ? 3 : 5);
  stroke(c, INK, slim ? 10.9 : 14.3, x, y - 7, knee, y, px, py);
  stroke(c, fur, slim ? 7 : 10.4, x, y - 7, knee, y, px, py);
  oval(c, px + 1.7, py + 0.75, slim ? 5.3 : 6.3, slim ? 3.8 : 4.4, cream, INK, 1.6);
}

/** Grounded diagonal walk cycle, a compressed loaf, reaching paw and tucked jump. */
export function cat(c, p, t, reduced = false, kitten = false) {
  const look = p.look ?? 1;
  const [fur, mark, cream, coat] = coats[look];
  const side = p.dx ?? p.face;
  const flip = side < -0.04 ? -1 : 1;
  const across = Math.abs(side);
  const back = p.dz < -0.47;
  const jump = p.jumping;
  const sit = p.hide || (p.on && !jump) || (kitten && !p.walk) || p.sit;
  const walk = !reduced && p.walk && !sit;
  const stride = t * (0.013 + Math.min(250, p.walk || 100) * 0.000042) + look;
  const breathing = reduced ? 0 : Math.cos(t * 0.003 + look * 1.7);
  const bob = walk ? -Math.abs(Math.sin(stride)) * 4 : breathing * 1.3;
  const paw = !reduced && p.paw > 0 && !p.item;
  const slim = look === 0;
  const length = (sit ? (slim ? 7 : 10) : 7 + (slim ? 17 : 13) * across) + (jump ? 4 : 0);
  const lean = slim ? 20 : 13;
  const belly = (sit ? -18 : slim ? -30 : -23) + bob * 0.4;
  const headX = sit ? 4 * across : length + (across - 0.7) * 12;
  const headY = (p.hide ? -28 : sit ? -47 : slim ? -54 : -44) + bob + (back ? -10 : 0);
  const blink = !reduced && (t + look * 347) % 3871 < 103;
  group(
    c,
    0,
    0,
    () => {
      const face = () =>
        group(
          c,
          headX,
          headY,
          () => head(c, look, 0.69 * across, p.meow > 270, blink, back, p.happy),
          slim ? 0.76 : 0.82,
          slim ? 0.76 : 0.82,
          p.meow ? -0.12 : 0,
        );
      if (p.hide) {
        face();
        return;
      }
      if (!back) tail(c, look, length, reduced ? 0 : Math.sin(0.004 * t + look), jump);
      else face();
      for (const front of [false, true]) {
        const phase = walk ? stride + (front ? 0 : Math.PI) : 1.57;
        const splay = (front ? -1 : 1) * (sit ? 1 : 5);
        leg(
          c,
          (front ? length - 4 : -length + 1) + splay,
          (slim ? -26 : -20) + bob * 0.25,
          phase,
          mark,
          cream,
          front,
          jump,
          sit,
          false,
          slim,
        );
      }
      if (slim && !sit) {
        // Arched haunch, high waist and a small bib of cream under the chin.
        group(
          c,
          0,
          belly,
          () => {
            const body =
              'M-34 0 C-31 -22 -14 -14 0 -13 Q17 -12 25 -20 Q39 -17 33 3 Q27 18 11 12 Q-3 6 -14 9 Q-34 16 -34 0Z';
            path(c, body, fur, INK, 2.4);
            clip(c, body, () => {
              path(c, 'M-29 11 Q-22 0 -2 5 Q16 11 29 -8 L33 -29 L46 26 L-30 23Z', cream);
              for (const x of [-23, -12, -1, 10])
                group(c, x, 0, () => {
                  path(c, 'M-1 -17 Q-8 -6 0 2 Q-1 -7 6 -17Z', mark);
                });
            });
          },
          (length + 11) / 34,
          1,
        );
      } else {
        oval(c, 0, belly, length + 15, sit ? 20 : 17.7, fur, INK, 2.45);
        if (coat !== 'void') oval(c, 5, belly + 7.5, length + 7, 8, cream);
      }
      if ((coat === 'tabby' || coat === 'calico') && (!slim || sit)) {
        for (let i = 0; i < 3; i++) {
          const x = (i - 1) * 9 - 5;
          const y = belly - (i === 0 ? 12 : 16);
          poly(c, [x - 4, y, x + 3, y, x - 2, y + 14], mark);
        }
      }
      for (const front of [false, true]) {
        const phase = walk ? stride + (front ? Math.PI : 0) : 1.57;
        leg(c, front ? length - 2 : -length, sit ? -7 : -lean, phase, fur, cream, front, jump, sit, front && paw, slim);
      }
      oval(c, -length + 3, belly + 3, slim ? 8.5 : 13, slim ? 7.4 : 10, fur);
      if (!back) {
        oval(c, headX - 1, headY + 18, slim ? 13 : 17.1, slim ? 6 : 8, LOOKS[look].colour, INK, 2);
        oval(c, headX + 7, headY + 25, 4.45, 4.45, '#ffcc56', INK, 1.4);
        face();
      } else {
        stroke(c, LOOKS[look].colour, 6, headX - 12, headY + 21, headX + 13, headY + 20);
        tail(c, look, length * 0.55, reduced ? 0 : Math.sin(0.004 * t), jump);
      }
    },
    flip,
    1,
  );
  return { x: flip * (headX + across * 10), y: headY + 13, back, flip };
}
