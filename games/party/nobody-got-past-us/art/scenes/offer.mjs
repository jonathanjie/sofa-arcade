// The Dossier's empty tomb at sunrise, with nobody there, and the red flowers of a Jerusalem spring.
import { K } from '../props.mjs';
import morning from '../../../bethlehem-dossier/art/vector/scenes/comic-18-empty-tomb.mjs';
const { C, g, poly, line } = K;
const people = morning.indexOf('<g data-name="shadow" ');
if (people < 0) throw new Error('The empty tomb has no visitors to take away.');
const r = K.rng(17);
const flower = (x, y, s) => { const P = (q, c) => poly(K.parse(q).map(p => ({ x: x + p.x * s, y: y + p.y * s, sm: p.sm })), c), S = q => line(K.parse(q).map(p => ({ x: x + p.x * s, y: y + p.y * s, sm: p.sm })), '#3f4a2c', 4 * s); return g('anemone', [S('0,0~ -4,40~ 4,90'), P('2,60 -30,40 -14,70', '#56632f'), P('4,72 34,48 18,80', '#3f4a2c'), P('0,6~ -30,-2~ -28,-28~ -4,-22~', C.crimson), P('0,6~ 30,-4~ 26,-30~ 2,-22~', C.crimsonLit), P('0,4~ -18,-26~ 0,-44~ 18,-26~', '#d8483a'), P('0,6~ -26,14~ -12,26~ 6,14~', C.crimsonDeep), P('0,6~ 26,12~ 14,26~ -4,14~', C.crimson), P('-7,-4~ 0,-11~ 7,-4~ 0,4~', C.ink)]); };
const spots = Array.from({ length: 26 }, () => [40 + r() * 560, 640 + r() * 190]).concat(Array.from({ length: 9 }, () => [1290 + r() * 350, 800 + r() * 60])).sort((a, b) => a[1] - b[1]);
export default `${morning.slice(0, people)}${spots.map(([x, y]) => flower(x, y, 0.3 + (y - 620) / 260)).join('')}</g></svg>`;
