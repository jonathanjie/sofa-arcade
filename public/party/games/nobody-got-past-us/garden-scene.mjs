/** The garden. Plain for now: whoever builds it in 3D replaces the inside of this file and keeps what it returns. */
import { BASKET, BENCH, FIRES, GROWTH, GUARDS, HUT, PLACES, RACK, STONE, WELL } from './maps.mjs';
import { createPlainScene } from './plain-scene.mjs';

function paint({ box, dot, ring, text }, view, map) {
  const { fires = '', gaps = [], hung = [], trouble = [], wind = 0, tirzah, ropes } = view;
  box([0, -0.6, map.size[0], 0], 3, '#39445c');
  dot(STONE.x, STONE.z + 0.7, 1.1, 1.3, view.stage === 'quake' && view.t > 7_000 ? '#0a0d14' : '#8b93a6');
  if (ropes) text(STONE.x, STONE.z, 3, `${ropes.ends.filter(ends => !ends.includes(null)).length} of ${ropes.knots.length} ropes`);
  for (const [place, colour, tall] of [[HUT, '#5b4a3c', 1.7], [WELL, '#66708a', 0.8], [BENCH, '#6b5033', 0.8], [BASKET, '#7d6237', 0.6], [RACK, '#6b5033', 0.6]]) box(place, tall, colour);
  for (const { x, z, r, kind } of GROWTH) box([x - r, z - r, x + r, z + r], kind === 'tree' ? 2.4 : 0.9, kind === 'tree' ? '#3d5145' : kind === 'thorn' ? '#4a3f33' : '#5c6578');
  if (wind) for (const { x, z } of GROWTH.filter(({ kind }) => kind === 'tree')) text(x, z, 2.9, wind > 1 ? '~~~' : '~', '#bcd2ff');
  for (const { x, z } of GUARDS) box([x - 0.25, z - 0.25, x + 0.25, z + 0.25], 1.3, '#4c4f5a');
  for (const [name, { post: [x, z] }] of Object.entries(PLACES)) { box([x - 0.25, z - 0.25, x + 0.25, z + 0.25], 1.1, '#9aa3b5'); const bell = hung.find(([place]) => place === name)?.[1]; if (bell !== null && bell !== undefined) text(x, z, 1.4, `bell ${'ABCDE'[bell]}`, '#ffd98a'); }
  FIRES.slice(0, fires.length).forEach(({ x, z }, n) => { box([x - 0.35, z - 0.35, x + 0.35, z + 0.35], 0.3, '#4a3b30'); if (fires[n] === '1') dot(x, z, 0.7, 0.4, '#ff9a3c'); });
  for (const [name, need, rocks] of gaps) { const [x, z] = PLACES[name].gap; const full = rocks.reduce((sum, size) => sum + size, 0); if (full) box([x - 0.6, z - 0.6, x + 0.6, z + 0.6], full * 0.28, '#8d93a3'); text(x, z, need * 0.28 + 0.3, `${full} of ${need}`); }
  for (const { k, x, z, coat, done } of trouble) { ring(x, z, 1, '#ff6b5a'); if (k === 'goat' || k === 'fox') box([x - 0.45, z - 0.25, x + 0.45, z + 0.25], 0.7, { white: '#e8e6df', grey: '#8f949e', black: '#24262c' }[coat] ?? '#c96b32'); text(x, z, 1.4, `${k} ${Math.round(done * 100)}`, '#ffd0c8'); }
  if (tirzah) { box([tirzah[0] - 0.2, tirzah[1] - 0.2, tirzah[0] + 0.2, tirzah[1] + 0.2], 1.2, '#d8d2c2'); text(tirzah[0], tirzah[1], 1.7, 'Tirzah'); }
}
export const createGardenScene = (canvas, options) => createPlainScene(canvas, { ...options, ground: '#1d2a3c', line: '#0b1220', paint });
