import assert from 'node:assert/strict';
import test from 'node:test';
import { bethlehemEngine as engine } from './engine.mjs';

const now = 5_000;
const invalid = { code: 'invalid_action' };
const offices = {
  wadi: { stops: ['N5', 'N8'], staff: ['Yael', 'Ruth', 'Oren'], guard: ['clear', 'N5', 'N8'], guides: ['alone', 'cache', 'shelter'] },
  coast: { stops: ['N5', 'N7'], staff: ['Tamar', 'Micah', 'Leah'], guard: ['N7', 'both', 'clear'], guides: ['shelter', 'shelter', 'alone'] },
  well: { stops: ['N6', 'N8'], staff: ['Asa', 'Dinah', 'Joel'], guard: ['N6', 'clear', 'both'], guides: ['cache', 'alone', 'cache'] }
};
const pin = (road, lead, choice) => ({ type: 'ROAD_PIN', road, lead, choice });
const trail = id => pin(id, 'trail', offices[id].stops.join('-'));
const recipient = (id, watch = 0) => pin(id, 'recipient', offices[id].staff[watch]);
const command = (state, body) => engine.normalizeAction({ matchId: state.matchId, phaseId: state.phaseId, ...body });
const apply = (state, actor, body) => engine.apply(state, actor, command(state, body), { now });
const send = (state, actor, body) => apply(state, actor, body).state;
const host = (state, action) => send(state, 'host', { type: 'HOST_COMMAND', action });
const advance = state => {
  const next = host(state, 'ADVANCE_PHASE');
  return next.game.storySlide ? host(next, 'STORY_DISMISS') : next;
};

function atPress(watch = 0, shared = true) {
  let state = engine.create({ matchId: 'original', roomCode: 'ABCD23' });
  if (shared) state = host(state, 'TOGGLE_TABLE');
  for (let i = 1; i <= (shared ? 12 : 2); i++) state = engine.join(state, 'p' + i, 'Reader ' + i, now);
  for (let i = 0; i < watch; i++) state = host(state, 'NEXT_WATCH');
  return advance(advance(host(host(state, 'START_GAME'), 'STORY_DISMISS')));
}
function takePencil(state) {
  return send(state, 'p1', {
    type: 'TABLE_TAKE', ref: { id: 'pencil', gen: state.game.table.items.pencil.gen },
    destSlotRev: state.game.table.slots.p1.tool
  });
}
function path(state, road, options = {}) {
  return {
    type: 'SUBMIT_ESCAPE_PATH', pathNodes: ['N0', 'N3', ...offices[road].stops, 'N9'],
    hands: [{ id: 'pencil', gen: state.game.table.items.pencil.gen }], ...options
  };
}

test('Twelve concurrent night-post readings stay independent through all three patrol rotas', () => {
  for (const watch of [0, 1, 2]) {
    const start = atPress(watch);
    const readings = Object.entries(offices).flatMap(([id, post]) => [
      trail(id), recipient(id, watch), pin(id, 'patrol', post.guard[watch]), pin(id, 'guide', post.guides[watch])
    ]);
    const jobs = readings.map((reading, i) => ({ actor: 'p' + (i + 1), action: command(start, reading) }));
    let state = start;
    for (const { actor, action } of jobs.toReversed()) {
      assert.equal(engine.canRebaseAction(state, actor, action), true);
      state = engine.apply(state, actor, action, { now }).state;
    }
    assert.equal(start.game.roadWork, undefined);
    const projected = engine.project(state, { role: 'host' }).game.roadWork;
    for (const [index, { road, lead, choice }] of readings.entries()) {
      assert.deepEqual(projected.drafts[road][lead], { value: choice, by: 'Reader ' + (index + 1) });
    }
    assert.equal(projected.letter, undefined);
    assert.deepEqual(send(state, 'p9', trail('wadi')), state);
    state = takePencil(advance(JSON.parse(JSON.stringify(state))));
    for (const [id, post] of Object.entries(offices)) {
      const escort = post.guides[watch];
      let startRoute = state;
      if (escort !== 'alone') {
        const answer = escort === 'shelter' ? ['PRJDJ', 'DPJRD', 'JRDPP'][watch] : ['132645', '342516', '135624'][watch];
        const stopped = apply(state, 'p1', path(state, id, { letter: id }));
        assert.equal(stopped.feedback.ok, false);
        assert.equal(stopped.state.game.roadWork.letter, undefined);
        startRoute = send(state, 'p2', { type: 'RESTORE_RECORD', record: escort, answer });
      }
      const route = path(startRoute, id, { letter: id, ...(escort !== 'alone' && { escort }) });
      const result = send(startRoute, 'p1', route);
      assert.equal(result.game.escapeState.pathLocked, true);
      assert.equal(result.game.roadWork.letter, id);
      assert.equal(engine.project(result, { role: 'player', playerId: 'p12' }).game.roadWork.letter, id);
      assert.throws(() => send(result, 'p1', route), invalid);
      assert.throws(() => send(result, 'p2', recipient(id, watch)), invalid);
    }
  }
});

test('Only the pencil can attach one fully addressed letter matching the actual road', () => {
  let state = takePencil(advance(atPress()));
  const letter = path(state, 'wadi', { letter: 'wadi' });
  assert.throws(() => send(state, 'p1', letter), invalid);
  state = send(state, 'p2', recipient('wadi'));
  assert.throws(() => send(state, 'p1', letter), invalid);
  state = send(state, 'p3', trail('wadi'));
  assert.throws(() => send(state, 'p2', letter), invalid);
  assert.throws(() => send(state, 'p1', path(state, 'well', { letter: 'wadi' })), invalid);
  assert.throws(() => command(state, { ...letter, type: 'PREVIEW_ESCAPE_PATH' }), invalid);
  assert.throws(() => command(state, { ...letter, letter: ['wadi', 'coast'] }), invalid);
  const plain = send(state, 'p1', path(state, 'wadi'));
  assert.equal(plain.game.escapeState.pathLocked, true);
  assert.equal(plain.game.roadWork.letter, undefined);
  const reset = engine.apply(plain, 'host', command(plain, { type: 'HOST_COMMAND', action: 'RESET_ROOM' }),
    { now, matchId: 'fresh' }).state;
  assert.equal(reset.game.roadWork, undefined);
});

test('Wrong road advice stays private, and inactive or malformed research cannot change the register', () => {
  const press = atPress();
  const wrong = apply(press, 'p2', recipient('wadi', 2));
  assert.equal(wrong.state, press);
  assert.equal(wrong.feedback.playerId, 'p2');
  assert.equal(wrong.feedback.ok, false);
  assert.throws(() => command(press, { ...trail('coast'), by: 'Fake' }), invalid);
  assert.throws(() => command(press, pin('well', 'recipient', 'Yael')), invalid);
  assert.throws(() => command(press, pin('toString', 'trail', 'N5-N7')), invalid);
  assert.throws(() => command(press, pin('well', 'constructor', 'N5-N7')), invalid);
  assert.throws(() => send(host(press, 'TOGGLE_PAUSE'), 'p1', trail('coast')), invalid);
  assert.throws(() => send(press, 'host', trail('coast')), invalid);
  assert.throws(() => send(atPress(0, false), 'p1', trail('coast')), invalid);
  const next = advance(press);
  assert.throws(() => engine.apply(next, 'p1', command(press, trail('coast')), { now }), { code: 'stale_phase' });
});

test('A private road hint gives the stops, recipient, patrol and escort for just that letter', () => {
  for (const watch of [0, 1, 2]) {
    for (const [road, post] of Object.entries(offices)) {
      const stage = road.toUpperCase();
      let s = atPress(watch);
      for (const tier of [1, 2, 3]) {
        s = send(s, 'p2', { type: 'LOG_HINT_USED', stage, tier });
        const forClerk = playerId => engine.project(s, { role: 'player', playerId }).game.material.hints;
        assert.deepEqual(forClerk('p1'), {});
        assert.deepEqual(Object.keys(forClerk('p2')), [stage + '-' + tier]);
        const text = forClerk('p2')[stage + '-' + tier];
        if (tier < 3) {
          assert.ok(!text.includes(post.staff[watch]));
          continue;
        }
        assert.ok(text.includes(post.stops.join(' → ')));
        assert.ok(text.includes(post.staff[watch]));
        assert.ok(text.includes('Patrol · ' + post.guard[watch]));
        assert.ok(text.includes({ shelter: 'couriers', cache: 'grain carts', alone: 'alone' }[post.guides[watch]]));
      }
    }
  }
});
