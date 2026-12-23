// The crew's own bench: tools on the left, and a pile of silver that was not there before.
import { K, coins, pouch, cord, table, wall, rect, wash, foreground } from '../props.mjs';
const { C, g, poly, line, stipple } = K;
const Y = 300;
const key = (x, y, s, rot) => { const m = K.chain(K.move(x, y), K.turn(rot), K.scale(s)); return g('key', [line('0,0~ -16,-14~ -34,0~ -16,14~ 0,0', C.ink, 13, { m }), line('0,0 92,0', C.ink, 13, { m }), line('64,0 64,24', C.ink, 10, { m }), line('84,0 84,28', C.ink, 10, { m }), line('0,-2~ -16,-16~ -34,-2', '#b9c2d0', 4, { m }), line('0,-3 90,-3', '#b9c2d0', 4, { m })]); };
const mallet = g('mallet', [poly('250,560 262,584 520,476 512,452', C.ink, { op: 0.5 }), poly('236,548 250,572 512,464 500,440', '#9a5a2c'), poly('236,548 240,556 503,447 500,440', C.amberLit), poly('470,366 560,404 520,512 428,470', C.rust), poly('470,366 560,404 576,392 488,354', C.amber), poly('560,404 576,392 536,498 520,512', C.ink), stipple('470,366 560,404 520,512 428,470', C.ink, [540, 500, 470, 390], { k: 0.9 })]);
const lock = g('wooden lock', [poly('96,470 330,470 366,440 366,330 132,330 96,356', C.ink), poly('96,356 330,356 330,470 96,470', '#8d4a1f'), poly('96,356 132,330 366,330 330,356', C.amber), poly('330,356 366,330 366,440 330,470', C.rust), ...[140, 184, 228].map(x => poly([{ x, y: 330 }, { x: x + 16, y: 330 }, { x: x + 16, y: 286 }, { x, y: 286 }], C.cream)), poly('60,396 372,396 372,424 60,424', C.sand), poly('60,396 372,396 372,402 60,402', C.creamLit), stipple('96,356 330,356 330,470 96,470', C.ink, [330, 470, 150, 380], { k: 0.8 })]);
const coil = g('coil of rope', [0, 1, 2, 3].map(i => cord(Array.from({ length: 15 }, (_, k) => { const a = k / 14 * Math.PI * 2; return { x: 640 + Math.cos(a) * (118 - i * 9), y: 366 - i * 17 + Math.sin(a) * (40 - i * 3), sm: true }; }), 21, { shadow: i ? 0 : 9 })));
// A heap: rows that climb to a point, back to front, so it reads as a pile and not a pattern.
const heap = []; const r = K.rng(23);
for (const [y, half, n] of [[400, 270, 7], [440, 320, 8], [486, 350, 8], [536, 350, 8], [588, 300, 6]]) for (let i = 0; i < n; i++) heap.push([1130 + (i / (n - 1) - 0.5) * 2 * half + (r() - 0.5) * 34, y + (r() - 0.5) * 24, 0.86 + (y - 400) / 700]);
const top = []; for (const [y, half, n] of [[372, 190, 5], [404, 206, 6], [440, 190, 5], [350, 110, 3], [382, 120, 4], [412, 90, 3], [330, 40, 2], [356, 56, 2]]) for (let i = 0; i < n; i++) top.push([1130 + (i / Math.max(1, n - 1) - 0.5) * 2 * half + (r() - 0.5) * 26, y + (r() - 0.5) * 10, 0.94]);
export default K.picture([
  wall(-30, Y), g('shelf', [rect(-30, 92, 760, 112, C.rust), rect(-30, 92, 760, 97, C.amber), ...[[90, 60], [180, 44], [260, 66], [420, 40], [520, 56]].map(([x, h]) => rect(x, 92 - h, x + 44, 92, C.ink))]),
  K.glow(836, 150, 720, C.amber, 0.8), wash(C.ink, [-60, 0, 420, 0], 0.8, [-30, -30, 1702, Y]), wash(C.ink, [1740, 0, 1280, 0], 0.9, [-30, -30, 1702, Y]),
  K.lantern({ x: 836, y: -6, h: 190 }),
  table(Y), K.glow(980, 420, 700, C.amberLit, 0.8), wash(C.navy, [0, 640, 420, 470], 0.9, [-30, Y, 800, 971]),
  lock, coil, mallet, key(660, 540, 1.3, 14),
  poly('780,470~ 900,360~ 1130,318~ 1370,360~ 1500,480~ 1440,640~ 1130,690~ 820,630', C.ink, { op: 0.6 }),
  coins(heap, 58, { flat: 0.46 }), coins(top, 56, { flat: 0.44 }), coins([[640, 620, 1.05], [752, 646, 1.1], [1546, 560, 1]], 58),
  pouch(1520, 520, 210, { flip: true }), foreground(640),
]);
