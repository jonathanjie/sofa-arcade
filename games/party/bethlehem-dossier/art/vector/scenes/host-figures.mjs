// The heavenly army (comic 15): angels in flight, seen from the side, rising toward the heart of the light.
// Drawn facing right with the light ahead of them, so the breast, face and leading edge of the wing are bright and the back is ember.
// Hips at 0,0 roughly; the crown of the head is at y=-600. `flip` turns figure and light together.
import * as K from '../kit/index.mjs'; import { blade, GLORY } from './light-figures.mjs';
const { g, poly, draw, chain, move, scale, turn, C } = K;

// ---- colours by distance: near ranks are dark against the light, far ranks dissolve into it
export const DEPTH = {
  near: { ...GLORY, robe: '#e07a16', robeLit: C.creamLit, robeMid: C.amber, robeDark: '#9c3a1a', robeDeep: C.crimsonDeep, w1: C.crimsonDeep, w2: C.crimson, w3: '#c9571c', w4: C.amber, wEdge: C.creamLit, far1: '#54161f', far2: C.crimsonDeep, hair: '#8c3a18', face: C.creamLit, faceDim: C.amberLit },
  mid:  { ...GLORY, robe: C.amberLit, robeLit: C.white, robeMid: '#ffdf94', robeDark: '#d8721a', robeDeep: '#b0401c', w1: C.crimson, w2: '#c9571c', w3: C.amber, w4: C.amberLit, wEdge: C.white, far1: '#8c2722', far2: '#a8421e', hair: C.amberDeep, face: C.white, faceDim: '#ffdf94' },
  far:  { ...GLORY, robe: '#ffdf94', robeLit: C.white, robeMid: C.creamLit, robeDark: C.amber, robeDeep: '#d8721a', w1: '#d8721a', w2: C.amber, w3: C.amberLit, w4: '#ffdf94', wEdge: C.white, far1: '#c9671c', far2: C.amber, hair: C.amber, face: C.white, faceDim: C.creamLit },
};
const robe = [
  ['robe', 'robe', '-26,-490 -54,-446 -60,-370 -48,-304 -72,-200~ -124,-70~ -236,66 -168,42 -196,132 -112,64 -100,190 -44,70 -16,140 4,20 30,-90~ 42,-200~ 36,-300 50,-382 42,-450 20,-490'],
  ['robe back', 'robeDark', '-54,-446 -60,-370 -48,-304 -72,-200~ -124,-70~ -236,66 -168,42 -110,-60~ -58,-190~ -32,-306 -40,-372 -34,-440'],
  ['fold', 'robeDeep', '-32,-300 -48,-170~ -90,-30~ -196,132 -150,94 -66,-20~ -26,-170~'], ['fold', 'robeDark', '-14,-300 -20,-150~ -48,0~ -100,190 -76,130 -22,10~ 0,-150~'],
  ['robe light', 'robeLit', '20,-490 42,-450 50,-382 36,-300 42,-200~ 30,-90~ 4,20 -16,140 -14,40 8,-90~ 18,-200~ 12,-300 24,-380 14,-446'], ['robe half light', 'robeMid', '14,-446 24,-380 12,-300 18,-200~ 8,-90~ -14,40 -26,80 -10,-60~ 2,-200~ -4,-300 6,-380 2,-440'],
  ['girdle', 'robeDark', '-50,-318 38,-314 36,-298 -48,-300'],
];
const head = (dx, dy, a) => { const m = chain(move(dx, dy), turn(a)), p = s => K.parse(s).map(q => { const [x, y] = K.at(m, q.x, q.y); return { ...q, x, y }; }); return [
  ['neck', 'faceDim', p('-16,30 14,24 24,58 -24,62')],
  ['hair', 'hair', p('26,-44 14,-58~ -10,-62~ -32,-48~ -42,-22~ -44,8 -66,40 -96,66 -56,62 -28,52 -8,26 4,0')], ['hair light', 'robe', p('26,-44 14,-58~ -10,-62~ -26,-53 0,-48 12,-36 6,-10 16,-24')],
  ['face', 'faceDim', p('20,-46 30,-30 31,-18 40,-4 33,0 35,8 32,12 33,20 24,30 6,26 -8,8 0,-20 12,-32')], ['face light', 'face', p('20,-46 30,-30 31,-18 40,-4 33,0 35,8 32,12 33,20 24,30 18,28 22,10 18,-10 22,-24')],
]; };
export const HOST = [
  { name: 'angel, arms flung up', layers: [
    ['far arm', 'robeDark', '10,-478 52,-520 96,-600 116,-592 112,-520 128,-430 74,-446 30,-420'], ['far hand', 'faceDim', '94,-598 100,-640 122,-682 120,-642 118,-592'],
    ...robe, ...head(8, -540, -16),
    ['near arm', 'robeMid', '-22,-486 16,-482 70,-500 128,-566 152,-552 150,-480 176,-372 104,-416 36,-396 -10,-420'], ['near sleeve shade', 'robeDark', '176,-372 104,-416 36,-396 -10,-420 40,-430 104,-444 136,-476'], ['near arm light', 'robeLit', '16,-482 70,-500 128,-566 152,-552 150,-480 138,-522 84,-470 30,-458'], ['near hand', 'face', '126,-564 142,-606 172,-644 166,-608 178,-622 164,-582 150,-552']] },
  { name: 'angel, hands joined', layers: [
    ...robe, ...head(14, -536, 6),
    ['near arm', 'robeMid', '-24,-486 18,-484 34,-440 66,-410 112,-440 126,-424 116,-376 96,-300 64,-350 14,-366 -20,-410'], ['near sleeve shade', 'robeDark', '116,-376 96,-300 64,-350 14,-366 -20,-410 24,-392 74,-382'], ['near arm light', 'robeLit', '18,-484 34,-440 66,-410 112,-440 126,-424 122,-402 72,-388 26,-416'], ['hands', 'face', '110,-438 132,-474 154,-496 148,-462 128,-422']] },
  { name: 'angel, one arm lifted, one on the breast', layers: [
    ...robe, ...head(10, -540, -8),
    ['near arm', 'robeMid', '-22,-486 16,-484 60,-516 104,-600 128,-592 132,-510 158,-400 90,-438 30,-406 -12,-424'], ['near sleeve shade', 'robeDark', '158,-400 90,-438 30,-406 -12,-424 40,-446 92,-470 118,-500'], ['near arm light', 'robeLit', '16,-484 60,-516 104,-600 128,-592 132,-510 116,-548 74,-482 26,-462'], ['near hand', 'face', '102,-598 110,-646 132,-694 131,-650 127,-590'],
    ['lower arm', 'robeDark', '-40,-440 -22,-380 40,-366 64,-392 70,-380 50,-340 -10,-338 -46,-380'], ['lower hand', 'face', '44,-372 66,-402 78,-398 66,-372 52,-358']] },
].map(f => ({ ...f, anchor: [0, 0], height: 600, tones: DEPTH.mid }));

// One wing: an arm from the shoulder to the wrist, long flight feathers fanned from the wrist, shorter ones hung along the arm.
// open = degrees the whole wing is turned; feathers are blades split into a lit and a dim face.
function wing(m, t, { open = 0, far = false, detail = 1, size = 1 }) {
  const w = chain(m, move(-22, -452), turn(open), scale(size)), wrist = [-96, -214], out = [];
  if (detail < 1) { const [a, b, c] = far ? ['far1', 'far1', 'far2'] : ['w1', 'w2', 'w4'];
    return g('wing', [poly('0,0 -60,-90~ -96,-214 -150,-560 -230,-420 -300,-380 -300,-240 -310,-140 -230,-110 -170,0 -90,-10 -30,40', t[a], { m: w }), poly('0,0 -60,-90~ -96,-214 -150,-560 -200,-360 -210,-210 -190,-110 -110,-60 -20,24', t[b], { m: w }), poly('0,0 -60,-90~ -96,-214 -150,-560 -142,-330 -130,-200~ -80,-84~ -16,14', t[c], { m: w }), poly('0,0 -60,-90~ -96,-214 -150,-560 -122,-330 -112,-200~ -70,-86~ -10,10', t[far ? 'far2' : 'wEdge'], { m: w })]); }
  const P = far ? ['far1', 'far2'] : null;
  const fan = (n, a0, a1, L0, L1, wd, lit, dim) => { for (let i = 0; i < n; i++) { const u = i / (n - 1); out.push(blade(w, [wrist[0] * (1 - u * .8), wrist[1] * (1 - u * .85)], a0 + (a1 - a0) * u, L0 + (L1 - L0) * u ** .8, wd, t[P ? P[1] : lit], t[P ? P[0] : dim], { bend: 10 })); } };
  fan(9, 188, 128, 430, 220, 54, 'w2', 'w1'); fan(8, 218, 140, 440, 170, 50, 'w3', 'w2'); fan(6, 240, 152, 450, 130, 44, 'w4', 'w3');
  out.push(poly('0,0 -52,-96~ -84,-214 -150,-610 -122,-400 -120,-226 -92,-130~ -40,-40~ -16,26', t[far ? 'far2' : 'wEdge'], { m: w }));
  return g(far ? 'far wing' : 'near wing', out);
}
export function hostAngel({ x, y, h, pose = 0, flip = false, rot = 0, depth = 'mid', spread = 0, detail = 1, size = .8 }) {
  const t = DEPTH[depth], m = chain(move(x, y), turn(rot), scale((flip ? -1 : 1) * h / 600, h / 600));
  return g(HOST[pose].name, [wing(m, t, { open: 20 + spread, far: true, detail, size }), wing(m, t, { open: -8 + spread, detail, size }), draw(HOST[pose], { m, tones: t })]);
}
