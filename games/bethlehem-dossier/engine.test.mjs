import test from 'node:test';
import assert from 'node:assert/strict';
import { bethlehemEngine as engine } from './engine.mjs';

function table(count = 2) {
  let state = engine.create({ roomCode: 'ABCD23', matchId: 'first' });
  let now = 1_000;
  for (const id of engine.playerIds.slice(0, count)) state = engine.join(state, id, 'Clerk ' + id, now);
  function command(payload) {
    return engine.normalizeAction({ matchId: state.matchId, phaseId: state.phaseId, ...payload });
  }
  function send(actor, payload, options = {}) {
    const before = structuredClone(state);
    const result = engine.apply(state, actor, command(payload), { now, ...options });
    assert.deepEqual(state, before, 'the reducer must leave its input intact');
    state = result.state;
    return result.feedback;
  }
  function host(action, options) {
    return send('host', { type: 'HOST_COMMAND', action }, options);
  }
  function open() {
    host('START_GAME');
    host('STORY_DISMISS');
  }
  return {
    send, host, open, command, get state() { return state; },
    advance(ms) { now += ms; }
  };
}

const dispatch = { type: 'SUBMIT_ACT1', dispatchId: 'DISP-53' };
const claim = tray => ({ type: 'CLAIM_TRAY', tray });
const pin = (tray, code) => ({ type: 'PIN_FINDING', tray, code });
const route = ['N0', 'N3', 'N5', 'N8', 'N9'];

test('Dossier phones and TV complete the case, including the interactive instruments and debrief', () => {
  const t = table(6);
  t.host('START_GAME');
  assert.equal(t.state.game.storySlide.deckId, 'INTRO');
  t.host('STORY_NEXT');
  assert.equal(t.state.game.storySlide.index, 1);
  t.host('STORY_PREV');
  t.host('STORY_DISMISS');
  assert.equal(t.send('p1', dispatch).ok, true);
  assert.equal(t.state.game.phase, 'ACT_2_DOSSIER');

  for (const [id, tray] of [['p1', 'A'], ['p2', 'B'], ['p3', 'C'], ['p4', 'D']]) t.send(id, claim(tray));
  t.send('p2', { type: 'SET_ASTROLABE_ROTATION', rotationDeg: 75 });
  t.send('p2', { type: 'PROJECT_BEARING', bearingDeg: 105 });
  t.send('p5', { type: 'LOG_HINT_USED', stage: 'TRAY_D', tier: 1 });
  assert.equal(t.state.game.projectedBearingDeg, 105);
  assert.equal(t.state.game.hintsUsedCount, 1);
  for (const [id, tray, code] of [['p1', 'A', 'F-47'], ['p2', 'B', 'B-31'], ['p3', 'C', 'CAVE-06'], ['p4', 'D', 'F-13']]) {
    assert.equal(t.send(id, pin(tray, code)).ok, true);
    assert.equal(t.state.game.pinnedFindings[tray].pinnedBy, 'Clerk ' + id);
  }

  assert.equal(t.state.game.phase, 'TWIST_CIPHER');
  t.host('STORY_NEXT');
  const solve = { type: 'SUBMIT_TWIST', phrase: 'SEIZE CHILD AT DAWN' };
  assert.throws(() => t.send('p5', solve));
  t.send('p6', { type: 'SET_CIPHER_DIALS', dials: [7, 1, 6, 3] });
  assert.equal(t.send('p5', solve).ok, true);
  t.host('STORY_DISMISS');
  assert.equal(t.state.game.phase, 'ACT_3_ESCAPE_MAP');
  t.advance(13 * 60_000);
  t.send('p3', { type: 'PREVIEW_ESCAPE_PATH', pathNodes: route.slice(0, 3) });
  assert.deepEqual(t.state.game.escapeState.previewPathNodes, route.slice(0, 3));
  assert.equal(t.send('p4', { type: 'SUBMIT_ESCAPE_PATH', pathNodes: route }).ok, true);
  const magi = { type: 'SUBMIT_MAGI', road: 'RD-3', signal: 'AMBER-13' };
  t.send('p2', magi);
  assert.equal(t.state.game.storySlide.deckId, 'MAGI_SAVED');
  t.host('STORY_NEXT');
  assert.throws(() => t.send('p1', magi));
  assert.equal(t.send('p6', { type: 'SUBMIT_GIFT_SEAL', gold: 34, frankincense: 13, myrrh: 26 }).ok, true);
  assert.equal(t.state.phase, 'finished');
  assert.equal(t.state.game.storySlide.deckId, 'ESCAPE_VICTORY');
  assert.equal(t.state.game.completedElapsedMs, 13 * 60_000);
  t.host('STORY_DISMISS');
  t.host('DEBRIEF_NEXT');
  assert.equal(t.state.game.debriefCardIdx, 1);
  assert.throws(() => t.host('START_GAME'));
  const oldAction = t.command({ type: 'HOST_COMMAND', action: 'DEBRIEF_PREV' });
  t.host('RESET_ROOM', { matchId: 'second' });
  assert.equal(t.state.phase, 'lobby');
  assert.deepEqual(t.state.game.pinnedFindings, {});
  assert.equal(Object.keys(t.state.game.players).length, 6);
  assert.throws(() => t.send('host', oldAction), { code: 'stale_match' });
});

test('Dossier binds host controls and seats to the authenticated actor, with phase and timer guards', () => {
  assert.throws(() => table(1).host('START_GAME'));
  const t = table();
  assert.throws(() => t.send('p1', { type: 'HOST_COMMAND', action: 'START_GAME' }));
  assert.throws(() => t.send('p1', { type: 'HOST_KICK_PLAYER', targetPlayerId: 'p2' }));
  assert.throws(() => t.send('p1', dispatch));
  t.host('START_GAME');
  assert.throws(() => t.send('p1', dispatch));
  t.host('STORY_DISMISS');
  const old = t.command(dispatch);
  t.host('TOGGLE_PAUSE');
  assert.throws(() => t.send('p1', dispatch));
  t.advance(7_000);
  t.host('TOGGLE_PAUSE');
  assert.equal(t.state.game.timerEndsAt, 8_000 + 55 * 60_000);
  assert.throws(() => t.send('p1', old), { code: 'stale_phase' });
  assert.throws(() => t.send('p3', dispatch));
  assert.throws(() => t.send('host', dispatch));
  assert.throws(() => t.send('p1', claim('A')));
  assert.throws(() => t.host('TOGGLE_FOG'));
  t.send('p2', dispatch);
  t.host('COURIER_BURST_IN');
  assert.equal(Object.keys(t.state.game.pinnedFindings).length, 4);
  assert.equal(t.state.game.phase, 'TWIST_CIPHER');
});

test('Dossier takeovers, independent claims and seat removal keep the clue split and desk ownership consistent', () => {
  const t = table(3);
  t.open();
  t.send('p1', dispatch);
  const a = t.command(claim('A')), b = t.command(claim('B'));
  t.send('p1', a);
  assert.equal(engine.canRebaseAction(t.state, 'p2', a), false);
  assert.equal(engine.canRebaseAction(t.state, 'p2', b), true);
  assert.throws(() => t.send('p2', pin('A', 'F-47')));
  t.send('p2', a);
  assert.throws(() => t.send('p1', pin('A', 'F-47')));
  t.send('host', { type: 'HOST_KICK_PLAYER', targetPlayerId: 'p2' });
  assert.equal(t.state.game.trayOwners.A, null);
  assert.equal(engine.hasPlayer(t.state, 'p2'), false);
  assert.equal(t.state.game.players.p3.seatIndex, 1);
  const restored = engine.join(t.state, 'p2', 'Other', 2_000);
  assert.equal(restored.game.players.p2.seatIndex, 2);
  assert.throws(() => engine.join(restored, 'p7', 'Out of range', 2_001));
});

test('Dossier cooldown survives save and reload and never exposes attempt history or private feedback', () => {
  const t = table();
  t.open();
  const wrong = { ...dispatch, dispatchId: 'DISP-14' };
  t.send('p1', wrong);
  t.send('p1', wrong);
  assert.equal(t.send('p2', wrong).cooldownMs, 15_000);
  const snapshot = JSON.parse(JSON.stringify(t.state));
  assert.equal(engine.apply(snapshot, 'p2', t.command(dispatch), { now: 2_000 }).feedback.cooldownMs, 14_000);
  assert.deepEqual(engine.project(snapshot, { role: 'public' }), {});
  assert.deepEqual(engine.project(snapshot, { role: 'player', playerId: 'p4' }), {});
  const view = engine.project(snapshot, { role: 'host' }, { p2: { connected: false } });
  assert.equal(view.game.players.p2.connected, false);
  assert.equal(snapshot.game.players.p2.connected, true);
  assert.deepEqual(Object.keys(view).sort(), ['game', 'matchId', 'phaseId']);
  t.advance(15_000);
  assert.equal(t.send('p1', dispatch).ok, true);
});

test('Dossier actions have canonical identities, strict shapes, bounded values and valid route edges', () => {
  const t = table();
  for (const bad of [
    { ...dispatch, playerId: 'p2' },
    { type: 'JOIN_ROOM', name: 'Someone' },
    { type: 'HOST_COMMAND', action: 'UNKNOWN' },
    { type: 'SET_ASTROLABE_ROTATION', rotationDeg: NaN },
    { type: 'SET_CIPHER_DIALS', dials: [1, 1, 1, 10] },
    { type: 'SET_CIPHER_DIALS', dials: [1, 1] },
    { type: 'PREVIEW_ESCAPE_PATH', pathNodes: ['N0', 'N9'] },
    { type: 'SUBMIT_ESCAPE_PATH', pathNodes: ['N0', 'N3->N5->N8', 'N9'] },
    { type: 'SUBMIT_GIFT_SEAL', gold: 34, frankincense: '13', myrrh: 26 },
    { type: 'RENAME_PLAYER', name: 'x'.repeat(25) },
    pin('__proto__', 'F-47'),
  ]) assert.throws(() => t.command(bad));
  const key = payload => engine.actionKey(t.command(payload));
  assert.equal(key(dispatch), key({ dispatchId: ' disp-53 ', type: 'SUBMIT_ACT1' }));
  assert.notEqual(key(dispatch), key({ ...dispatch, dispatchId: 'DISP-14' }));
});
