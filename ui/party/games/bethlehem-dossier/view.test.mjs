import assert from 'node:assert/strict';
import test from 'node:test';
import { bethlehemDossier as game, startPart } from '../../../../games/party/bethlehem-dossier/rules.mjs';
import * as THREE from '../../vendor/three.module.min.js';
import { mapOf } from './town-map.mjs';
import { VIEW, arrowTo, frameAll, guide, phoneTall } from './view.mjs';
import { CAPTAIN_DOOR, CAPTAIN_ROUTES, CLERK_RADIUS, PALACE } from './world.mjs';

/** Boxes measured in a browser: a small phone held sideways, and an upright one between the browser's bars. */
const SCREENS = [
  { width: 568, height: 270, foot: 84, stick: [26, 120, 154, 248], button: [404, 144, 542, 248], hint: [20, 58, 66, 104] },
  { width: 454, height: 320, foot: 95, stick: [26, 170, 154, 298], button: [290, 194, 428, 298], hint: [20, 104, 66, 150] },
];

/** The same camera as stage.mjs, so this checks the sums against the real one. */
function camera({ width, height }, focus, zoom = 1) {
  const tall = phoneTall(width / height);
  const eye = new THREE.OrthographicCamera(-tall * width / height / 2, tall * width / height / 2, tall / 2, -tall / 2, 0.1, 120);
  const centre = new THREE.Vector3(...focus);
  eye.position.copy(centre).addScaledVector(new THREE.Vector3(...VIEW), 50);
  eye.lookAt(centre);
  eye.zoom = zoom;
  eye.updateProjectionMatrix();
  eye.updateMatrixWorld();
  return ({ x, z }, lift, map = PALACE) => {
    const point = new THREE.Vector3(x, map.heightAt(x, z) + lift, z).project(eye);
    return { x: (point.x + 1) / 2 * width, y: (1 - point.y) / 2 * height, depth: point.z };
  };
}

function floor(map, x1, z1) {
  const spots = [];
  for (let x = 0.5; x < x1; x += 0.75) for (let z = 0.5; z < z1; z += 0.75) {
    const kept = map.confine({ x, z }, x, z);
    const clear = map.solids.every(([a, b, c, d]) => Math.hypot(x - Math.max(a, Math.min(c, x)), z - Math.max(b, Math.min(d, z))) >= CLERK_RADIUS);
    if (clear && kept.x === x && kept.z === z) spots.push({ x, z });
  }
  return spots;
}

test('a frozen phone keeps its clerk and the captain in the clear part of the picture', () => {
  const route = [CAPTAIN_DOOR, ...Object.values(CAPTAIN_ROUTES).flat().map(([x, z]) => ({ x, z }))];
  const town = mapOf(3);
  for (const screen of SCREENS) {
    const clear = [screen.stick[2] + 10, screen.foot + 36, screen.width - 10, screen.height - 10];
    const check = (map, people) => {
      const { zoom, focus } = frameAll(people, map, screen, clear);
      assert.ok(zoom <= 0.55 && zoom > 0.25, `zoom ${zoom}`);
      const project = camera(screen, focus, zoom);
      for (const person of people) for (const lift of [0, 1.9]) {
        const { x, y, depth } = project(person, lift, map);
        assert.ok(x >= clear[0] && x <= clear[2] && y >= clear[1] && y <= clear[3] && Math.abs(depth) < 1, `${JSON.stringify(people)} at ${x},${y}`);
      }
    };
    for (const clerk of floor(PALACE, 24, 16)) for (const captain of route) check(PALACE, [clerk, captain]);
    check(PALACE, [{ x: 12, z: 6 }]);
    check(town, [{ x: 25, z: 1 }, { x: 0.85, z: 14.9 }, { x: 25, z: 14.9 }, { x: 0.85, z: 3.9 }]);
  }
});

test('each phone can explore unprompted and ask for its own route without losing urgent directions', () => {
  const state = { ...game.createRound([{ id: 'a', name: 'Ana', look: 0 }], 'explore'), stage: 'play' };
  const phone = () => game.projectForPhone(state, 'a');
  state.stuckMs.jobs = 60_000;
  const view = phone();
  assert.ok(view.aim && view.hint);
  assert.equal(guide(view, false), false);
  assert.equal(guide(view, true), true);
  assert.equal(guide(view, false), false);
  state.players[0].item = 'bag0';
  assert.equal(guide(phone(), false), true);
  for (const [phase, aim] of [['jobs', 'desk1'], ['pull', 'pull'], ['heave', 'door'], ['run', 'door'], ['away', [0.6, 14.7]], ['lead', 'torch1']]) {
    assert.equal(guide({ ...view, phase, aim }, false), true, phase);
  }
  assert.equal(guide({ ...view, phase: 'find', aim: [12, 5] }, false), false);
  assert.equal(guide({ ...view, aim: null }, true), false);
});

test('the gold arrow never hides under a thumb, and shows whenever the ring is covered', () => {
  const clerks = [0, 1, 2].map(look => ({ id: `p${look}`, name: 'Ana', look }));
  const base = { ...game.createRound(clerks, 'arrow'), stage: 'play' };
  const escape = structuredClone(base);
  startPart(escape, 2);
  const jobs = {
    jobs: [base], bag: [base, 'bag0'], report: [base, 'scroll0'], pull: [{ ...base, phase: 'pull' }],
    key: [escape, 'key0'], letter: [escape, 'letter0'], ...Object.fromEntries(['rings', 'latch', 'heave'].map(phase => [phase, [{ ...escape, phase }]])),
  };
  let covered = 0;
  for (const screen of SCREENS) for (const [job, [night, item = null]] of Object.entries(jobs)) for (const clerk of floor(PALACE, 24, 16)) {
    const s = structuredClone(night);
    s.floor = [];
    Object.assign(s.players[0], clerk, { item });
    const { aim, prompt } = game.projectForPhone(s, 'p0');
    const spot = Array.isArray(aim) ? { x: aim[0], z: aim[1] } : PALACE.stations.find(({ id }) => id === aim);
    const [x, z] = PALACE.lookAt(clerk.x, clerk.z);
    const project = camera(screen, [x, PALACE.heightAt(clerk.x, clerk.z) + 0.6, z]);
    const picture = [30, screen.foot + 20, screen.width - 30, screen.height - 30];
    const blocks = [screen.stick, screen.hint, ...(prompt ? [screen.button] : [])];
    const to = project(spot, 0.3);
    const arrow = arrowTo(project(clerk, 0.9), to, picture, blocks);
    const where = `${job} ${screen.width} ${JSON.stringify(clerk)}`;
    const under = (at, room) => blocks.some(([left, top, right, bottom]) => at.x > left - room && at.x < right + room && at.y > top - room && at.y < bottom + room);
    const seen = to.x > picture[0] && to.x < picture[2] && to.y > picture[1] && to.y < picture[3];
    if (seen && under(to, 0)) covered++;
    assert.equal(Boolean(arrow), !seen || under(to, 20), where);
    if (!arrow) continue;
    assert.ok(!under(arrow, 18), `covered: ${where}`);
    assert.ok(arrow.x >= 29 && arrow.x <= screen.width - 29 && arrow.y >= screen.foot + 19 && arrow.y <= screen.height - 29, `off the picture: ${where}`);
    // It points straight at the ring.
    assert.ok(Math.abs(Math.sin(arrow.angle - Math.atan2(to.y - arrow.y, to.x - arrow.x))) < 1e-9, where);
  }
  assert.ok(covered > 50, 'some of these rings lie under a button');
});
