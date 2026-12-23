/** The house. Plain for now: whoever builds it in 3D replaces the inside of this file and keeps what it returns. */
import { BEAM, FRIEND_SPOTS, STAIR, UPSTAIRS, beamEnds } from './maps.mjs';
import { createPlainScene } from './plain-scene.mjs';

function paint({ box, context, dot, project, shape, text }, view, map) {
  const { beam, shades = '', friends = [], inside = 0, ready = '', room = [], tally = 0 } = view;
  shape([[0, 0, 0], [14, 0, 0], [14, 7, 0], [0, 7, 0]], '#4a3524', '#1a100a');
  shape([[0, 7, 0], [10, 7, 0], [10, 7, -UPSTAIRS], [0, 7, -UPSTAIRS]], '#38271b', '#1a100a');
  for (let n = 0; n < 6; n++) { const z = STAIR.z0 + (STAIR.z1 - STAIR.z0) * n / 6; shape([[STAIR.x0, z, 0], [STAIR.x1, z, 0], [STAIR.x1, z + 0.5, 0], [STAIR.x0, z + 0.5, 0]], '#6a4c33', '#1a100a'); }
  box([5, 3.1, 8.4, 4.3], 0.7, '#7a5533');
  [2, 5, 8, 11].forEach((x, n) => box([x - 0.6, -0.1, x + 0.6, 0], 1.8, shades[n] === '1' ? '#241810' : '#5d6f96'));
  shape([[0, 11.6, 0], [0, 13.4, 0], [0, 13.4, 2.1], [0, 11.6, 2.1]], '#8a5a35', '#1a100a');
  if (view.stage === 'play') { text(0, 15.3, 1.9, '|'.repeat(tally), '#f4e7ce'); text(0.2, 12.5, 2.3, 'Street door'); text(8.4, 8, 2.1, `Back door${ready[1] === '1' ? ' ✓' : ''}`); }
  for (const [x, z, wide, deep] of room) box([x - wide / 2, z - deep / 2, x + wide / 2, z + deep / 2], wide === deep ? 2 : 0.7, '#7d6a55');
  for (const [x, z] of FRIEND_SPOTS.slice(0, inside)) { box([x - 0.2, z - 0.2, x + 0.2, z + 0.2], 0.8, '#a08a6a'); dot(x, z, 1, 0.22, '#b98a62'); }
  for (const [x, z] of friends) { box([x - 0.2, z - 0.2, x + 0.2, z + 0.2], 1.1, '#a08a6a'); dot(x, z, 1.35, 0.24, '#b98a62'); }
  if (beam) {
    const [from, to] = beamEnds({ x: beam[0], z: beam[1], a: beam[2] }).map(([x, z]) => project(x, z, 0.7));
    Object.assign(context, { strokeStyle: '#c08a4c', lineWidth: BEAM.thick * 0.8 * (project(1, 0).x - project(0, 0).x) * Math.SQRT2, lineCap: 'butt' });
    context.beginPath(); context.moveTo(from.x, from.y); context.lineTo(to.x, to.y); context.stroke();
  }
  if (view.stage === 'ending' && view.t > 16_500) { context.fillStyle = `rgba(255, 196, 110, ${Math.min(0.45, (view.t - 16_500) / 4_000)})`; context.fillRect(0, 0, context.canvas.width, context.canvas.height); }
  void map;
}
export const createHouseScene = (canvas, options) => createPlainScene(canvas, { ...options, ground: '#3a2a1e', line: '#1a100a', paint });
