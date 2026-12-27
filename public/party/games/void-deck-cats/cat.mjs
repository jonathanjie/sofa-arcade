import { LOOKS } from '../../looks.mjs';
import { INK, brush, clip, curve, group, oval, path, poly, stroke } from './paint.mjs';
import { catStyle } from './wardrobe.mjs';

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

// The two worlds use the same palette. A grey British Shorthair has a
// solid coat, and the Singapura's sepia ticked coat is much lighter than
// the original chocolate tabby. Never change a returning player's coat.
export const breedCoats = [
  coats[0],
  ['#dbb481', '#875940', '#fff1c8', 'tabby'],
  coats[2],
  ['#8496a8', '#566786', '#bdcfda', 'snow'],
  coats[4],
  ['#fbf7ed', '#c0bcce', '#fffdf4', 'snow'],
  coats[6],
  coats[8],
];
export const irises = ['#ffdb83', '#a5d585', '#f6c653', '#ffac55', '#78cff7', '#6ecabb', '#d6d85b', '#ffad3b'];

const silhouette =
  'M-28 -8 Q-32 -19 -30 -36 Q-29 -42 -23 -38 L-9 -28 Q-1 -30 8 -28 L23 -39 Q27 -42 29 -37 Q32 -26 28 -10 Q36 2 32 11 L35 13 Q30 23 17 25 Q0 31 -19 25 Q-30 22 -35 12 L-31 11 Q-35 4 -28 -8Z';
export function head(c, look, turn = 0, open = false, blink = false, back = false, happy = false, style) {
  const outfit = catStyle(look, style);
  const { custom, breed, neck } = outfit;
  const draw = () => faceArt(c, outfit, turn, open, blink, back, happy);
  if (custom) {
    group(c, 0, 0, () => {
      oval(c, 0, 23, 23, 13, LOOKS[look].colour, INK, 2);
      if (breed === 0) group(c, 0, 0, draw, 0.87, 0.96);
      else draw();
      if (neck) group(c, 1, 29, () => neckwear(c, neck, back));
      if (!back && neck) collarTag(c, look, 19, 29);
    }, breed === 6 ? 0.76 : 0.82);
    return;
  }
  // The ginger tom has a narrow jaw and taller ears, even on his join stamp.
  if (look === 0) group(c, 0, 0, draw, 0.87, 0.96);
  else draw();
}

// Contours are in face coordinates, with both eyes on the same datum.
// Keeping the crown and jaw close lets the same hat sit on every head.
const faces = [
  silhouette,
  'M-27 -9 Q-36 -24 -33 -43 Q-31 -49 -24 -44 L-9 -28 Q1 -30 9 -28 L24 -44 Q32 -49 33 -42 Q35 -24 27 -9 C39 20 17 27 1 28 C-21 28 -38 14 -27 -9Z',
  'M-27 -12 L-27 -39 Q-26 -45 -21 -41 L-7 -26 Q-2 -28 7 -26 L22 -41 Q27 -45 27 -37 L27 -11 Q36 0 32 12 L35 12 Q28 25 0 27 Q-26 26 -34 13 L-31 12 Q-35 3 -27 -12Z',
  'M-32 -12 Q-33 -34 -27 -34 Q-22 -36 -14 -27 Q0 -32 14 -27 Q23 -36 27 -34 Q34 -33 32 -12 C51 42 -50 42 -32 -12Z',
  'M-27 -10 Q-39 -33 -37 -43 Q-34 -49 -21 -39 L-8 -27 Q0 -29 8 -27 L21 -39 Q34 -49 37 -43 Q39 -33 27 -10 Q31 13 12 22 Q0 31 -12 22 Q-31 13 -27 -10Z',
  'M-27 -10 Q-31 -23 -28 -42 L-24 -39 L-22 -43 L-8 -28 L-2 -32 L-3 -28 L6 -31 L5 -27 L10 -28 L24 -43 L25 -39 L29 -42 Q31 -24 27 -10 Q36 -1 37 7 L33 6 L39 14 L32 13 Q29 22 19 23 L20 26 L12 25 Q1 32 -14 25 L-20 27 L-19 23 Q-29 22 -34 17 L-32 14 L-39 15 L-33 7 L-37 8 Q-35 -3 -27 -10Z',
  'M-29 -11 Q-34 -24 -32 -47 L-29 -42 L-28 -50 Q-26 -40 -9 -27 L-5 -28 L-10 -32 L2 -28 L8 -30 L7 -26 Q25 -39 28 -50 L29 -41 L33 -47 Q34 -28 29 -11 L39 1 L34 1 L40 12 L35 11 L35 18 L28 15 L28 22 L20 21 L14 27 Q0 30 -15 27 L-21 21 L-29 23 L-28 16 L-36 19 L-34 12 L-40 13 L-35 1 L-39 1Z',
  'M-28 -13 Q-31 -28 -26 -36 Q-22 -40 -11 -27 Q0 -30 11 -27 Q22 -40 26 -36 Q31 -28 28 -13 C47 37 -44 37 -28 -13Z',
];

function faceArt(c, outfit, turn, open, blink, back, happy) {
  const { coat: look, head: hat, glasses: specs } = outfit;
  const breed = outfit.custom ? outfit.breed : -1;
  const [fur, mark, cream, coat] = breed < 0 ? coats[look] : breedCoats[breed];
  const outline = faces[breed] ?? silhouette;
  const dark = ['void', 'tux'].includes(coat);
  path(c, outline, fur, INK, 2.65);
  clip(c, outline, () => {
    if (breed === 1) {
      path(c, 'M-10 -28 L-6 -21 L-5 -29 M-3 -29 L0 -18 L3 -29 M6 -30 L6 -21 L11 -30', mark);
      if (!back) path(c, 'M-27 -5 Q-24 -19 -9 -13 L-16 -12 Q-23 -10 -27 -5 M27 -5 Q24 -19 9 -13 L16 -12 Q23 -10 27 -5', cream);
    } else if (coat === 'tabby') {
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
      path(c, breed === 4 ? 'M-42 -49 H-19 L-7 -24 Q-21 -24 -30 -5 L-40 0 M7 -24 Q21 -24 30 -5 L42 -6 L42 -49 H19Z' : 'M-32 -39 L-19 -39 L-9 -25 Q-20 -24 -29 -11 M9 -24 Q24 -21 30 -12 L32 -44Z', mark);
      if (!back) path(c, 'M-6 -12 Q0 -14 6 -13 Q34 -18 20 8 L10 16 L-10 16 Q-33 1 -18 -11Z', mark);
    }
    if (breed >= 0) {
      path(c, 'M-32 4 Q-32 -13 -20 -18 Q-10 -25 2 -23 Q-15 -20 -22 -13 Q-29 -7 -32 4Z', '#fff2cf42');
      path(c, 'M30 -13 Q26 12 9 19 L28 9 L34 -5 L39 26 L17 31 L28 20 Q10 35 -35 22 L-36 40 L44 40 L45 -21Z', '#4821391d');
    }
    path(c, 'M-35 -10 Q-27 23 12 21 Q29 20 34 7 L37 32 L-40 33Z', '#47213830');
    if (breed === 7) path(c, 'M-21 -16 Q-7 -31 13 -23 Q-8 -24 -21 -16 M-24 2 Q-21 10 -17 11 L-24 11Z', '#92a5ca47');
    path(c, 'M-33 -36 Q-29 -44 -25 -35 L-16 -26 L-25 -31 L-30 -13Z', '#fff2a94a');
  });
  if (back) {
    path(c, 'M-30 -12 Q-29 -34 -23 -33 M27 -12 Q29 -28 24 -34', null, '#f4bd815c', 2);
    if (specs) {
      stroke(c, '#ffd067', 2, -30, -6, -23, -11);
      stroke(c, '#ffd067', 2, 30, -6, 23, -11);
    }
    headdress(c, hat, true, specs);
    return;
  }
  for (const side of [-1, 1]) {
    group(
      c,
      0,
      0,
      () => {
        const inner = breed === 1 || breed === 4 ? 'M14 -24 L28 -39 Q32 -39 25 -15 Q22 -21 14 -24Z'
          : breed === 3 || breed === 7 ? 'M17 -24 Q28 -34 27 -17 Q23 -22 17 -24Z'
          : breed === 6 ? 'M12 -24 L27 -38 L27 -16Z' : 'M13 -25 L24 -34 Q27 -35 26 -17 Q22 -22 13 -25Z';
        path(c, inner, '#ef8982', '#994956', 1.1);
        if (breed !== 3 && breed !== 7) path(c, 'M20 -25 L25 -24 L23 -21 L26 -20 L23 -16Z', cream);
        if (breed === 6 || breed === 5) path(c, 'M24 -15 L20 -24 L26 -19 L24 -31 L30 -16Z', cream);
      },
      side,
      1,
    );
  }
  group(c, turn * 6.2, 0, () => {
    if (coat !== 'void' && coat !== 'point') {
      path(c, 'M-26 12 Q-22 3 -12 6 Q0 2 13 6 Q23 5 26 11 Q22 27 0 27 Q-18 27 -26 12Z', cream);
    }
    if (breed >= 0) for (const side of [-1, 1]) {
      oval(c, 19 * side, 8, 5.2, 2.5, '#fd846a57');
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
            const rim = irises[breed] ?? (darkFace ? '#ffc259' : '#ffdb83');
            oval(c, 0, 0, 6.4, 7.4, rim, INK, 1.4);
            oval(c, turn * 2, -0.2, 4.2, 6.7, '#211d28');
            const shine = breed >= 0 ? 2.25 : 1.9;
            oval(c, turn * 2 - 1, -3.2, shine, shine, '#fff5cf');
            if (breed >= 0) oval(c, 1.5 + turn * 2, 2.3, 0.9, 0.9, '#fff5cfa1');
            if (!open && !specs && hat !== 6) {
              const brow = breed >= 0 ? (darkFace ? '#f7c491' : mark) : (darkFace ? '#a89170' : '#85392c');
              stroke(c, brow, 1.7, -4, -10, 3, -11);
            }
          }
        },
        (1 - Math.max(0, turn * side) * 0.27) * (breed === 1 ? 1.31 : breed === 7 ? 1.15 : 1),
        breed === 1 ? 1.15 : breed === 4 ? 0.85 : 1,
        breed === 4 ? -0.18 * side : 0,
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
    if (specs) glasses(c, turn);
  });
  headdress(c, hat, false, specs);
}

function glasses(c, turn) {
  const brass = '#ffcd60';
  for (const side of [-1, 1]) {
    const x = side * 13.8;
    const w = 11.2 * (1 - Math.max(0, turn * side) * 0.2);
    stroke(c, INK, 3.9, x + side * w, -5, 30 * side - 5 * turn, -7);
    stroke(c, brass, 1.6, x + side * w, -5, 30 * side - 5 * turn, -7);
    oval(c, x, -2.1, w, 11.2, '#9be8ff20', INK, 4.9);
    oval(c, x, -2.1, w, 11.2, null, brass, 2.5);
    path(c, side > 0 ? 'M7 -9 L10 -11' : 'M-21 -9 L-18 -11', null, '#fff8d2', 1.7);
  }
  path(c, 'M-3 -3 Q0 -5 3 -3', null, INK, 4);
  path(c, 'M-3 -3 Q0 -5 3 -3', null, brass, 2);
}

function headdress(c, accessory, back, specs = false) {
  // Sit the flower and brim just above the brass frames. Moving the
  // headwear keeps the eyes and lenses centred through a blink or a meow.
  if (specs && (accessory === 4 || accessory === 6)) {
    return group(c, 0, accessory === 6 ? -8 : -7, () => headdress(c, accessory, back));
  }
  if (accessory === 4) {
    group(c, back ? 23 : -23, -22, () => {
      path(c, 'M-4 0 Q-18 -4 -17 -15 Q-6 -15 0 -4 M-5 4 Q-18 2 -19 9 Q-11 15 -2 8', '#398454', INK, 2);
      for (let i = 0; i < 5; i++) {
        group(c, 0, 0, () => {
          path(c, 'M0 2 C-18 -7 -7 -16 -1 -13 C8 -17 13 -6 0 2Z', '#ff7196', '#8b2947', 1.7);
          path(c, 'M0 0 L-4 -9 L-1 -6 L2 -10 L1 0Z', '#d43a5a');
        }, 1, 1, i * Math.PI * 0.4);
      }
      oval(c, 0, 0, 3.4, 3.4, '#ffc84d');
      stroke(c, '#fff6a3', 1.7, 0, 0, -7, -6);
      oval(c, -7, -6, 2.6, 2.5, '#ffd845');
    }, back ? -1 : 1, 1);
  } else if (accessory === 5) {
    path(c, 'M-9 -24 Q-13 -35 -21 -40 Q-8 -39 -2 -33 Q-6 -41 -16 -46 Q0 -45 6 -34 Q10 -43 25 -45 Q14 -39 9 -25Z', '#3caa53', INK, 2.2);
    path(c, 'M-13 -44 Q0 -40 2 -27 M-15 -37 L-5 -27 M5 -27 Q11 -41 21 -43', null, '#cce86b', 2);
    path(c, 'M-12 -28 Q0 -33 12 -29 L10 -23 Q0 -20 -11 -23Z', '#19704b', INK, 1.5);
  } else if (accessory === 6) {
    path(c, 'M-28 -24 Q0 -35 28 -24 L29 -13 Q0 -20 -29 -12Z', '#367cde', INK, 2.4);
    path(c, 'M-26 -21 Q-1 -29 25 -22', null, '#88e7ff', 2.4);
    if (!back) {
      path(c, 'M-28 -15 Q4 -25 29 -17 Q40 -12 31 -10 Q6 -8 -28 -15Z', '#1c4fa0', INK, 2.1);
      path(c, 'M-16 -15 Q8 -22 30 -14', null, '#62beff', 2);
    }
  }
}

// Centred on the collar, above the first pair of paws.
function neckwear(c, accessory, back = false) {
  switch (accessory) {
    case 1:
      path(c, 'M-19 -4 Q0 5 19 -4', null, INK, 6.2);
      path(c, 'M-19 -4 Q0 5 19 -4', null, '#cf2444', 3.6);
      if (!back) {
        oval(c, 0, 2, 3.5, 4, '#f6a81b', INK, 1.8);
        oval(c, 0, 7, 8.5, 8.5, '#e6871d', INK, 2);
        oval(c, -1, 5.1, 7.3, 6, '#ffce42');
        oval(c, -3, 3, 2.5, 1.8, '#ffffca');
        oval(c, 0, 8.4, 2.25, 2.25, INK);
        stroke(c, INK, 1.7, 0, 9, 0, 15);
      }
      break;
    case 2: {
      const cloth = back ? 'M-20 -4 Q0 1 20 -4 L20 1 Q0 8 -20 1Z' : 'M-20 -6 Q-4 -2 20 -6 L18 1 L4 16 Q1 18 -1 16 L-19 3Z';
      path(c, cloth, '#d32d38', INK, 2.1);
      clip(c, cloth, () => {
        for (let i = -17; i <= 18; i += 8) {
          stroke(c, '#fff3d6a6', 3.7, i, -8, i + 5, 19);
          if (i > -8) stroke(c, '#fff3d685', 3.6, -21, i + 3, 21, i - 4);
        }
      });
      path(c, 'M-18 -4 L-24 -10 Q-29 -4 -23 0 L-27 6 Q-20 9 -16 1Z', '#ef4843', INK, 1.7);
      break;
    }
    case 3:
      if (back) {
        stroke(c, '#018d8b', 4.5, -18, -2, 0, 1, 18, -2);
        break;
      }
      for (const side of [-1, 1]) group(c, 0, 0, () => {
        path(c, 'M1 2 Q17 -10 20 -5 Q23 4 19 13 Q15 15 1 7Z', '#028f88', INK, 2);
        path(c, 'M3 4 L16 -2 L14 3 L18 4 L13 8Z', '#56d8ba');
      }, side, 1);
      oval(c, 0, 4, 5.5, 5.4, '#26c9b5', INK, 2);
      break;
  }
}

// Keep a sliver of each player's colour visible when a wide knot or
// bib covers the collar. The same colour lights the trail under the cat.
function collarTag(c, look, x, y) {
  group(c, x, y, () => {
    path(c, 'M-5 -5 H5 Q7 -5 7 -3 V3 L0 7 L-6 3 V-3 Q-6 -5 -5 -5Z', LOOKS[look].colour, INK, 1.9);
    stroke(c, '#fff5cac7', 1.6, -3, -2, 1, -2);
  }, 1, 1, -0.25);
}

/** Standalone stamp for the small, wordless accessory tray. */
export function accessoryIcon(canvas, index) {
  const c = brush(canvas.getContext('2d'));
  c.clearRect(0, 0, canvas.width, canvas.height);
  const d = Math.min(canvas.width, canvas.height);
  group(c, canvas.width / 2, canvas.height / 2, () => {
    if (index >= 1 && index <= 3) {
      group(c, index === 2 ? 3 : 0, -4, () => neckwear(c, index), index === 2 ? 1.05 : 1.22);
    } else if (index >= 4 && index <= 6) {
      const offsets = [[25, 22, 1.63], [-2, 34, 1.16], [-3, 20, 0.94]];
      const [x, y, k] = offsets[index - 4];
      group(c, x * k, y * k, () => headdress(c, index, false), k);
    } else if (index === 7) {
      group(c, 0, 2, () => glasses(c, 0));
    } else {
      oval(c, 0, 0, 20, 20, null, INK, 4.5);
      stroke(c, INK, 4.5, -14, -14, 14, 14);
    }
  }, d / 69);
}

export function portrait(canvas, look = 0, style) {
  const c = brush(canvas.getContext('2d'));
  c.clearRect(0, 0, canvas.width, canvas.height);
  const { breed, custom } = catStyle(look, style);
  if (custom) {
    group(c, canvas.width / 2, canvas.height / 2 + (breed === 6 ? 0.021 * canvas.height : 0),
      () => head(c, look, 0.1, false, false, false, false, style), Math.min(canvas.width, canvas.height) / 84);
    return;
  }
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

function tail(c, palette, length, wag, jump, breed, slim) {
  const [fur, mark, cream, coat] = palette;
  if (breed === 2) {
    group(c, -length - 11, -31 + 4 * wag, () => {
      oval(c, 0, -1, 11, 10.8, '#352b33', INK, 2.5);
      path(c, 'M-9 4 Q-16 -8 -4 -11 L3 -10 L-1 -6 L4 -7 L-1 -1 L-5 -2Z', cream);
    });
    return;
  }
  if (breed === 5 || breed === 6) {
    group(c, -length, -22, () => {
      const plume = 'M3 4 Q-17 9 -34 -3 L-29 -4 Q-41 -11 -40 -22 L-36 -20 C-43 -51 -12 -63 -6 -40 Q-20 -45 -19 -27 L-15 -31 Q-20 -15 -5 -12Z';
      path(c, plume, fur, INK, 2.6);
      clip(c, plume, () => {
        path(c, 'M-40 -17 Q-32 -45 -16 -41 Q-6 -38 -4 -29 L4 -54 L-40 -64Z', cream);
        path(c, 'M-34 -21 Q-28 -8 -12 -9 Q-22 -7 -28 -11 Q-23 -6 -18 -4 Q-32 -7 -34 -21Z', mark);
      });
    }, 1, 1, (jump ? -0.5 : 0) + 0.19 * wag);
    return;
  }
  const start = [-length, slim ? -29 : -23];
  const a = [-length - 29 - 10 * wag, -18 - 13 * wag];
  const b = [-length - 37 - 7 * wag, -69 + 12 * wag - (slim ? 20 : 0)];
  const end = [-length - 15 + wag * 6, jump ? -31 : -59 + 10 * wag - (slim ? 12 : 0)];
  if (breed === 1 || breed === 4 || breed === 7) {
    b[0] -= 6;
    b[1] -= 2;
    end[0] += 4;
    end[1] += 4;
  }
  curve(c, INK, slim ? 11.8 : 15.2, ...start, ...a, ...b, ...end);
  curve(c, fur, slim ? 7.9 : 10.8, ...start, ...a, ...b, ...end);
  const part = (t) =>
    [0, 1].map(
      (i) => (1 - t) ** 3 * start[i] + 3 * (1 - t) ** 2 * t * a[i] + 3 * t ** 2 * (1 - t) * b[i] + t ** 3 * end[i],
    );
  if ((coat === 'tabby' && breed !== 1) || coat === 'calico') {
    for (const t of [0.29, 0.56, 0.81]) stroke(c, mark, slim ? 7 : 8, ...part(t), ...part(t + 0.025));
  }
  stroke(c, breed === 7 || breed === 3 ? fur : coat === 'tabby' || coat === 'point' ? mark : cream, slim ? 7.9 : 10.4, ...part(0.942), ...end);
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
  const style = catStyle(look, kitten ? undefined : p.style);
  const breed = style.custom ? style.breed : -1;
  const palette = style.custom ? breedCoats[breed] : coats[look];
  const [fur, mark, cream, coat] = palette;
  const size = breed === 1 ? 0.86 : breed === 6 ? 1.06 : 1;
  const side = p.dx ?? p.face ?? 0;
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
  const slim = style.custom ? [0, 1, 4, 7].includes(breed) : look === 0;
  const length = (sit ? (slim ? 7 : 10) : 7 + (slim ? 17 : 13) * across) + (jump ? 4 : 0);
  const lean = slim ? 20 : style.custom ? 15 : 13;
  const belly = (sit ? -18 : slim ? -30 : style.custom ? -26 : -23) + bob * 0.4;
  const headX = sit ? 4 * across : length + (across - 0.7) * 12;
  const headY = (p.hide ? -28 : sit ? -47 : slim ? -54 : -44) + bob + (back ? -10 : 0);
  const headScale = breed === 1 ? 0.87 : breed === 4 ? 0.72 : slim ? 0.76 : 0.82;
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
          () => style.custom
            ? faceArt(c, style, 0.69 * across, p.meow > 270, blink, back, p.happy)
            : head(c, look, 0.69 * across, p.meow > 270, blink, back, p.happy),
          headScale * (breed === 0 ? 0.87 : 1),
          headScale * (breed === 0 ? 0.96 : 1),
          p.meow ? -0.12 : 0,
        );
      if (p.hide) {
        face();
        return;
      }
      if (!back) tail(c, palette, length, reduced ? 0 : Math.sin(0.004 * t + look), jump, breed, slim);
      else face();
      for (const front of [false, true]) {
        const phase = walk ? stride + (front ? 0 : Math.PI) : 1.57;
        const splay = (front ? -1 : 1) * (sit ? 1 : 5);
        leg(
          c,
          (front ? length - 4 : -length + 1) + splay,
          (slim ? -26 : style.custom ? -18 : -20) + bob * 0.25,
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
              if (breed !== 7) path(c, 'M-29 11 Q-22 0 -2 5 Q16 11 29 -8 L33 -29 L46 26 L-30 23Z', cream);
              else path(c, 'M-30 -4 Q-23 -16 7 -10 Q-21 -10 -30 -4Z', '#849bb856');
              if (breed === 4) path(c, 'M-40 -22 Q-12 -13 -29 15 L-40 15Z', mark);
              if (breed >= 0) path(c, 'M-34 -2 Q-26 -18 -13 -13 Q-28 -11 -34 -2Z M-28 -8 Q-20 -16 7 -11 Q-9 -10 -28 -8Z', '#ffffea37');
              if (coat === 'tabby' && breed !== 1) for (const x of [-23, -12, -1, 10])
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
        if (style.custom) {
          oval(c, -10, belly - 8, 9.5, 3.5, '#fff3cc40', null, 2, -0.31);
          oval(c, 7, belly + 4.5, length + 5, 13, '#51283929');
        }
        if (coat !== 'void') oval(c, 5, belly + 7.5, length + 7, 8, cream);
      }
      if (breed === 2) {
        oval(c, -length + 3, belly - 5, 10.2, 9.1, mark);
        oval(c, 3, belly - 6, 7.8, 8.6, '#3c343c');
      } else if ((coat === 'tabby' || coat === 'calico') && (!slim || sit)) {
        for (let i = 0; i < 3; i++) {
          const x = (i - 1) * 9 - 5;
          const y = belly - (i === 0 ? 12 : 16);
          poly(c, [x - 4, y, x + 3, y, x - 2, y + 14], mark);
        }
      }
      for (const front of [false, true]) {
        const phase = walk ? stride + (front ? Math.PI : 0) : 1.57;
        leg(c, front ? length - 2 : -length, sit ? -7 : -lean, phase, fur, breed === 4 ? mark : cream, front, jump, sit, front && paw, slim);
      }
      oval(c, -length + 3, belly + 3, slim ? 8.5 : 13, slim ? 7.4 : 10, fur);
      if (style.custom && !sit) {
        group(c, -length + 3, belly + 2, () => {
          path(c, 'M-6 1 Q-6 -7 2 -6 L0 -4 Q-4 -3 -6 1Z', '#fff9d62e');
        });
      }
      if (!back) {
        if (breed === 6 || breed === 5) group(c, headX - 1, headY + 18, () => {
          path(c, 'M-19 -11 L17 -11 L20 6 L15 4 L16 12 L10 10 L5 20 L1 16 L-5 22 L-9 15 L-15 18 L-14 10 L-21 13 L-18 5 L-23 6Z', cream, INK, 1.9);
        });
        if (style.custom) {
          group(c, headX, headY + 22, () => {
            path(c, 'M-17 -6 Q0 -10 16 -6 Q20 4 10 6 Q-5 10 -16 4 Q-19 1 -17 -6Z', LOOKS[look].colour, INK, 2.3);
            stroke(c, '#fff9d6a8', 1.6, -13, 0, -9, 2);
          }, slim ? 0.83 : 1, 1);
        } else {
          oval(c, headX - 1, headY + 18, slim ? 13 : 17.1, slim ? 6 : 8, LOOKS[look].colour, INK, 2);
          oval(c, headX + 7, headY + 25, 4.45, 4.45, '#ffcc56', INK, 1.4);
        }
        face();
        if (style.neck) group(c, headX + across * 4, headY + 24, () => {
          neckwear(c, style.neck);
          collarTag(c, look, style.neck === 1 ? 13 : 17, 2);
        }, headScale);
      } else {
        stroke(c, LOOKS[look].colour, 6, headX - 12, headY + 21, headX + 13, headY + 20);
        if (style.neck) group(c, headX, headY + 22, () => neckwear(c, style.neck, true), headScale);
        tail(c, palette, length * 0.55, reduced ? 0 : Math.sin(0.004 * t), jump, breed, slim);
      }
    },
    flip * size,
    size,
  );
  return { x: flip * size * (headX + across * 10), y: (headY + 13) * size, back, flip };
}

/** The fitting-room pose uses the same rig as the illustrated street. */
export function drawCatPreview(canvas, look = 0, style, time = 0, reduced = false, turn = 0, pet = false) {
  const c = brush(canvas.getContext('2d'));
  c.clearRect(0, 0, canvas.width, canvas.height);
  const { breed } = catStyle(look, style);
  const dim = Math.min(canvas.width, canvas.height);
  const scale = dim / (breed === 6 ? 143 : 134);
  const tilt = reduced ? 0 : Math.sin(time * 0.0015);
  const angle = 0.61 + turn + 0.08 * tilt;
  const dx = -Math.sin(angle), dz = Math.cos(angle);
  const y = canvas.height / 2 + 0.329 * dim;
  const x = canvas.width / 2 + (breed === 2 ? -6 : 4) * scale * dx;
  oval(c, x, y, (24 + 18 * Math.abs(dx)) * scale, 7 * scale, '#6e443f3b');
  group(c, x, y, () => cat(c, { look, style, dx, dz, meow: pet ? 412 : 0, happy: pet }, time + 700, reduced), scale);
}
