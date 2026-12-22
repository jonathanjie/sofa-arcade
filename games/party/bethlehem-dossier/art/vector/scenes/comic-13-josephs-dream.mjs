// Matthew 2:13. An angel of the Lord comes to Joseph in a dream while Mary and the child sleep.
import * as K from '../kit/index.mjs'; import { F, S, flags, josephAsleep, maryChildAsleep, dreamAngelFigure } from './magi-figures.mjs';
const { C, g, draw, shadow } = K;

// ---- tune here
const ANGEL = { x: 1180, y: 622, h: 440 }, HEART = { x: 1176, y: 311 };
const JOS = { x: 690, y: 706, h: 232 }, MC = { x: 330, y: 548, h: 172 };
const night = { wall: '#101c36', wallMid: '#17274a', wallDim: '#20325a', deep: C.ink, wallWarm: '#33202c' };
// Shafts of light from the angel: [degrees clockwise from right, width in degrees, reach in px, colour]
const SHAFTS = [[-4, 9, 700, C.amberDeep], [16, 8, 700, C.rust], [34, 7, 760, C.amberDeep], [-24, 10, 760, C.amber], [-46, 8, 700, C.amberDeep], [-68, 11, 620, C.amber], [-92, 9, 600, C.amberDeep], [-113, 12, 640, C.amber], [-136, 8, 900, C.amberDeep], [-153, 10, 1050, C.amber], [-170, 6, 1150, C.rust],
  [176, 8, 1000, C.amberDeep], [161, 7, 760, C.rust], [146, 9, 640, C.amber]];
const WING = .2; // how solid the wings are
const almond = k => { const h = 420 * k, w = 178 * k, x = HEART.x - 8, y = HEART.y + 62; return [[0, -h], [w * .62, -h * .62, 1], [w, -h * .08, 1], [w * .7, h * .5, 1], [0, h], [-w * .7, h * .5, 1], [-w, -h * .08, 1], [-w * .62, -h * .62, 1]].map(([u, v, sm]) => ({ x: x + u, y: y + v, sm })); };
// The TV's own bar and buttons cover the top right corner, so the angel stands below and left of them.
const placed = points => points.replace(/(-?\d+),(-?\d+)/g, (_, x, y) => `${Math.round(HEART.x + (x - 1286) * .9)},${Math.round(HEART.y + (y - 236) * .9)}`);
const blade = (q, color, st) => [F(placed(q), color, { op: WING }), S(placed(q), C.creamLit, placed(`${st[0]},${st[1]} ${st[2]},${st[3]}`).split(/[ ,]/).map(Number), .9)];

export default K.picture([
  g('dark room', [
    F('-30,-30 1710,-30 1710,980 -30,980', night.wall), F('-30,-30 420,-30 250,330 0,600 -30,600', night.deep), F('640,-30 900,-30 700,600 560,600', night.wallMid), F('900,-30 1710,-30 1710,660 700,660', night.wallWarm),
    K.joints(-30, -30, 1710, 620, { color: C.ink, tint: null, row: 84, len: 170, seed: 14 })]),
  g('light breaking in', [
    K.glow(HEART.x, HEART.y, 860, C.amber, .95), ...SHAFTS.map(([angle, spread, len, color]) => K.beam(HEART.x, HEART.y, { angle, spread, len, color, k: 1.5 })),
    K.glow(HEART.x, HEART.y, 460, C.amberLit, 1),
    F(almond(1), C.amber, { op: .35 }),
    g('great wings of light', [ // blades, not feathers
      blade('1250,250 1130,120 960,-10 800,-90 940,90 1080,210 1240,320', '#ffdc8c', [1240, 260, 860, -40]), blade('1250,230 1190,60 1120,-90 1040,-140 1110,30 1190,200 1250,290', C.creamLit, [1250, 240, 1090, -80]),
      blade('1330,250 1450,130 1600,30 1740,-20 1620,120 1490,230 1340,320', '#ffdc8c', [1340, 260, 1700, 20]), blade('1330,230 1380,70 1440,-70 1500,-130 1450,40 1390,200 1330,290', C.creamLit, [1330, 240, 1470, -60])]),
    F(almond(.86), C.amberLit, { op: .8 }), F(almond(.7), '#ffd477', { op: .9 })]),
  g('sleeping alcove', [
    F('14,548 14,296 50,206~ 140,140~ 330,114~ 520,140~ 612,206~ 648,296 648,548', night.wallDim), ...[[34, 300, 8, 296], [70, 226, 46, 206], [150, 170, 136, 142], [240, 154, 232, 126], [330, 146, 330, 114], [420, 154, 430, 126], [510, 170, 522, 141], [40, 420, 14, 420]].map(([a, b, c, d]) => K.line([{ x: a, y: b }, { x: c, y: d }], C.ink, 2.4)), F('648,548 648,296 612,206~ 560,164 530,196~ 586,232~ 620,300 620,548', C.amberDeep), F('40,548 40,300 70,226~ 150,170~ 330,146~ 510,170~ 590,226~ 620,300 620,548', C.ink),
    S('330,146~ 510,170~ 590,226~ 620,300 620,548 200,548', '#4a2f38', [250, 540, 430, 200], 1.2),
    F('-30,548 660,548 690,572 -30,572', '#6b6474'), F('380,548 660,548 690,572 440,572', C.sand), F('-30,572 690,572 690,660 -30,660', night.wallMid), F('690,572 716,580 716,660 690,660', C.amberDeep), S('300,572 690,572 690,660 300,660', '#5a3a3c', [690, 600, 330, 600], 1)]),
  draw(maryChildAsleep, { ...MC, tones: { skin: '#5a382f' } }), draw(K.casket, { x: 612, y: 549, h: 44 }), draw(K.jar, { x: 566, y: 549, h: 46 }),
  g('floor', [F('-30,640 1710,640 1710,980 -30,980', '#0d1730'), F('1000,640 1710,640 1710,700 1500,760 300,800 420,720', C.amberDeep), F('1080,640 1560,640 1400,740 420,790 560,730', C.amber), flags(HEART.x, 640, night.deep, .55), S('-30,980 1710,980 1710,690 -30,690', C.navy, [0, 850, 0, 730], 1.3)]),
  draw(dreamAngelFigure, ANGEL), K.smoothGlow(ANGEL.x - 6, ANGEL.y - 392, 96, C.white, 1), K.smoothGlow(ANGEL.x - 6, ANGEL.y - 387, 185, C.white, .7), K.smoothGlow(ANGEL.x, ANGEL.y - 290, 167, C.white, .75),
  shadow(josephAsleep, JOS, { angle: 164, len: .7, color: C.ink }), draw(josephAsleep, { ...JOS, tones: { skin: '#8a5230', cloak: '#8a6a52' } }),
]);
