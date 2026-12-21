import test from 'node:test';
import assert from 'node:assert/strict';
import { bethlehemEngine as engine } from './engine.mjs';

function table(count = 2) {
  let state = engine.create({ roomCode: 'ABCD23', matchId: 'first' });
  for (const id of engine.playerIds.slice(0, count)) state = engine.join(state, id, 'Clerk ' + id, 1_000);
  return resume(state);
}

function resume(state) {
  let now = 1_000;
  function command(payload) {
    return engine.normalizeAction({ matchId: state.matchId, phaseId: state.phaseId, ...payload });
  }
  function attempt(actor, payload, options = {}) {
    const before = structuredClone(state);
    const result = engine.apply(state, actor, command(payload), { now, ...options });
    assert.deepEqual(state, before, 'the reducer must leave its input intact');
    return result;
  }
  function send(actor, payload, options) {
    const result = attempt(actor, payload, options);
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
    // Probe alternatives from the same point without locking a report or accumulating strikes.
    accepts(actor, payload) { return attempt(actor, payload).feedback.ok; },
    advance(ms) { now += ms; }
  };
}

function dismissLedgers(t) {
  assert.deepEqual(t.state.game.storySlide, { deckId: 'LEDGERS', index: 0, resumePhase: 'ACT_2_DOSSIER' });
  t.host('STORY_DISMISS');
  assert.equal(t.state.game.storySlide, null);
}

const dispatch = { type: 'SUBMIT_ACT1', slip: 'gate', dispatchIds: ['DISP-53', 'DISP-68'] };
const wax = { type: 'SUBMIT_ACT1', slip: 'wax', dispatchIds: ['DISP-41', 'DISP-53'] };
function turnDials(t, steps) {
  for (const [ring, delta] of steps.entries()) {
    for (let i = 0; i < Math.abs(delta); i++) {
      t.send('p' + (ring % 2 + 1), { type: 'TURN_RING', ring, step: Math.sign(delta) });
    }
  }
}
const claim = tray => ({ type: 'CLAIM_TRAY', tray });
const pin = (tray, code, evidence = { A: 4, B: 105, C: 8, D: 19 }[tray]) => ({ type: 'PIN_FINDING', tray, code, evidence });
const route = ['N0', 'N3', 'N5', 'N8', 'N9'];
const viaWell = ['N0', 'N3', 'N6', 'N8', 'N9'];
const viaCoast = ['N0', 'N3', 'N5', 'N7', 'N9'];
const roads = { N1: ['N4', 'N6'], N2: ['N4', 'N5'], N3: ['N5', 'N6'], N4: ['N7', 'N8'], N5: ['N7', 'N8'], N6: ['N8'] };
const paths = ['N1', 'N2', 'N3'].flatMap(gate => roads[gate].flatMap(stop =>
  roads[stop].map(exit => ['N0', gate, stop, exit, 'N9'])));
const restore = (record, answer) => ({ type: 'RESTORE_RECORD', record, answer });

// Independent solutions from the printed clues. No server answer tables are imported.
const rotas = [
  { gate: dispatch.dispatchIds, wax: wax.dispatchIds, genuine: 'DISP-53',
    ledgers: { A: ['F-47', 4], B: ['B-31', 105], C: ['CAVE-06', 8], D: ['F-13', 19] },
    rotation: 75, archive: { shelter: 'PRJDJ', cache: '132645' },
    beacon: { type: 'SUBMIT_MAGI', road: 'RD-3', signal: 'AMBER-13' },
    seal: { type: 'SUBMIT_GIFT_SEAL', gold: 34, frankincense: 13, myrrh: 26 },
    shelter: viaCoast, cache: viaWell,
    cipher: 'ZFOCL DNLSE GW KBCQ', key: [7, 1, 6, 3], clear: route, fog: [viaCoast, route, viaWell] },
  { gate: ['DISP-14', 'DISP-29'], wax: ['DISP-29', 'DISP-68'], genuine: 'DISP-29',
    ledgers: { A: ['F-58', 3], B: ['B-38', 120], C: ['CAVE-04', 7], D: ['M-12', 18] },
    rotation: 90, archive: { shelter: 'DPJRD', cache: '342516' },
    beacon: { type: 'SUBMIT_MAGI', road: 'RD-4', signal: 'VIOLET-12' },
    seal: { type: 'SUBMIT_GIFT_SEAL', gold: 35, frankincense: 30, myrrh: 12 },
    shelter: viaCoast, cache: route,
    cipher: 'WGQHI EPQPF IB HCEV', key: [4, 2, 8, 8], clear: viaWell, fog: [route, viaWell] },
  { gate: ['DISP-41', 'DISP-68'], wax: ['DISP-14', 'DISP-68'], genuine: 'DISP-68',
    ledgers: { A: ['F-63', 6], B: ['B-24', 90], C: ['CAVE-02', 6], D: ['F-14', 20] },
    rotation: 60, archive: { shelter: 'JRDPP', cache: '135624' },
    beacon: { type: 'SUBMIT_MAGI', road: 'RD-2', signal: 'AMBER-14' },
    seal: { type: 'SUBMIT_GIFT_SEAL', gold: 37, frankincense: 14, myrrh: 32 },
    shelter: route, cache: viaWell,
    cipher: 'WHKDI FJMPG CX HDYR', key: [4, 3, 2, 4], clear: viaCoast, fog: [viaCoast, route] }
];

const legacyCiphers = [
  rotas[0],
  { cipher: 'YHJGK FIPRG BA JDXU', key: [6, 3, 1, 7] },
  { cipher: 'VLOAH JNJOK GU GHCO', key: [3, 7, 6, 1] }
];

test('Only the lobby host can cycle all three watches and every clerk keeps their seat', () => {
  const t = table(6);
  const seats = structuredClone(t.state.game.players);
  const next = { type: 'HOST_COMMAND', action: 'NEXT_WATCH' };
  assert.equal(engine.isHostAction(t.command(next)), true);
  assert.throws(() => t.send('p1', next), { code: 'invalid_action' });
  assert.throws(() => t.command({ ...next, watch: 2 }), { code: 'invalid_action' });
  for (const watch of [1, 2, 0]) {
    t.host('NEXT_WATCH');
    assert.equal(t.state.phase, 'lobby');
    assert.equal(t.state.game.escapeState.watch, watch);
    assert.deepEqual(t.state.game.players, seats);
    const phone = engine.project(t.state, { role: 'player', playerId: 'p6' });
    assert.equal(phone.game.escapeState.watch, watch);
    assert.equal(phone.game.casebookVersion, 1);
  }
  t.open();
  assert.throws(() => t.host('NEXT_WATCH'), { code: 'invalid_action' });
  assert.equal(t.state.game.escapeState.watch, 0);
});

test('Dossier rematches rotate the two reports, cipher and patrols together, then return to the first case', () => {
  const t = table();
  const ids = ['DISP-14', 'DISP-29', 'DISP-41', 'DISP-53', 'DISP-68'];
  const pairs = ids.flatMap((id, i) => ids.slice(i + 1).map(other => [id, other]));
  assert.equal(paths.length, 10);
  const permitted = () => paths.filter(pathNodes => t.accepts('p1', { type: 'SUBMIT_ESCAPE_PATH', pathNodes }));

  for (const [watch, expected] of rotas.entries()) {
    assert.equal(t.state.game.escapeState.watch, watch);
    assert.equal(t.state.game.escapeState.fogActive, false);
    assert.deepEqual(t.state.game.escapeState.previewPathNodes, ['N0']);
    t.open();
    const gate = pairs.filter(dispatchIds => t.accepts('p1', { ...dispatch, dispatchIds }));
    const seal = pairs.filter(dispatchIds => t.accepts('p2', { ...wax, dispatchIds }));
    assert.deepEqual(gate, [expected.gate]);
    assert.deepEqual(seal, [expected.wax]);
    assert.deepEqual(gate[0].filter(id => seal[0].includes(id)), [expected.genuine]);
    t.send('p1', { ...dispatch, dispatchIds: gate[0] });
    const result = t.send('p2', { ...wax, dispatchIds: seal[0] });
    assert.ok(result.message.includes(expected.genuine));
    dismissLedgers(t);

    t.host('COURIER_BURST_IN');
    for (const [tray, [code]] of Object.entries(expected.ledgers)) {
      assert.equal(t.state.game.pinnedFindings[tray].code, code, 'The courier uses the current watch’s ledgers');
    }
    t.host('STORY_DISMISS');
    const solve = { type: 'SUBMIT_TWIST', phrase: 'SEIZE CHILD AT DAWN' };
    // The engine permits only the actual text showing on the drum. At zero
    // it displays the literal ciphertext and cannot yet unlock the map.
    assert.deepEqual(t.state.game.cipherDials, [0, 0, 0, 0]);
    assert.equal(t.accepts('p1', { ...solve, phrase: expected.cipher }), false);
    assert.throws(() => t.accepts('p1', solve), { code: 'invalid_action' });
    turnDials(t, expected.key.map(n => n > 5 ? n - 10 : n));
    assert.deepEqual(t.state.game.cipherDials, expected.key);
    assert.equal(t.send('p2', solve).ok, true);
    t.host('STORY_DISMISS');

    assert.deepEqual(permitted(), [expected.clear]);
    t.host('TOGGLE_FOG');
    assert.deepEqual(permitted(), expected.fog, 'Mist hides one patrol but never changes the folio band');
    t.send('p1', { type: 'SUBMIT_ESCAPE_PATH', pathNodes: expected.clear });
    assert.equal(t.state.game.escapeState.navigator, 'Clerk p1');
    assert.equal(Object.hasOwn(t.state.game.escapeState, 'escort'), false);
    assert.throws(() => t.send('p2', { type: 'PREVIEW_ESCAPE_PATH', pathNodes: ['N0'] }));
    t.host('RESET_ROOM', { matchId: 'repeat-' + watch });
    assert.equal(t.state.game.escapeState.watch, (watch + 1) % rotas.length);
    assert.equal(t.state.game.escapeState.pathLocked, false);
    assert.deepEqual(t.state.game.reports, {});
  }
});

function openMap(t) {
  const { gate, wax: seal } = rotas[t.state.game.escapeState.watch];
  t.open();
  t.send('p1', { ...dispatch, dispatchIds: gate });
  t.send('p2', { ...wax, dispatchIds: seal });
  dismissLedgers(t);
  t.host('COURIER_BURST_IN');
  t.host('STORY_DISMISS');
  t.host('ADVANCE_PHASE');
  t.host('STORY_DISMISS');
}

test('Each recovered record opens precisely one guarded road on every watch, independently of mist', () => {
  for (const escort of ['shelter', 'cache']) {
    const t = table();
    for (const [watch, expected] of rotas.entries()) {
      openMap(t);
      const request = { type: 'SUBMIT_ESCAPE_PATH', pathNodes: expected[escort], escort };
      assert.throws(() => t.send('p2', request), { code: 'invalid_action' });
      assert.equal(t.send('p1', restore(escort, expected.archive[escort])).ok, true);
      const other = escort === 'shelter' ? 'cache' : 'shelter';
      assert.throws(() => t.send('p2', { ...request, escort: other, pathNodes: expected[other] }), { code: 'invalid_action' });
      assert.equal(t.accepts('p2', { ...request, pathNodes: request.pathNodes.slice(0, 4) }), false);
      for (const mist of [false, true]) {
        if (mist) t.host('TOGGLE_FOG');
        const escorted = paths.filter(pathNodes => t.accepts('p2', { ...request, pathNodes }));
        const plain = paths.filter(pathNodes => t.accepts('p2', { type: request.type, pathNodes }));
        assert.deepEqual(escorted, [expected[escort]], 'The right guide covers every patrol on just one road');
        assert.deepEqual(plain, mist ? expected.fog : [expected.clear], 'An archive entry is never spent implicitly');
      }
      t.host('TOGGLE_FOG');
      const wrongFolio = structuredClone(t.state);
      wrongFolio.game.pinnedFindings.A.code = 'F-24';
      assert.equal(engine.apply(wrongFolio, 'p2', t.command(request), { now: 1_000 }).feedback.ok, false);

      assert.equal(t.send('p1', expected.beacon).ok, true);
      t.host('STORY_DISMISS');
      assert.equal(t.send('p1', expected.seal).ok, true);
      assert.equal(t.send('p2', request).ok, true);
      assert.equal(t.state.phase, 'finished');
      const { escapeState, archive } = engine.project(JSON.parse(JSON.stringify(t.state)), { role: 'host' }).game;
      assert.equal(archive[escort], 'Clerk p1');
      assert.equal(escapeState.navigator, 'Clerk p2');
      assert.equal(escapeState.escort, escort);
      assert.deepEqual(escapeState.pathNodes, expected[escort]);
      t.host('RESET_ROOM', { matchId: 'watch-' + watch });
      assert.deepEqual(t.state.game.archive, {});
      assert.equal(t.state.game.escapeState.navigator, undefined);
      assert.equal(t.state.game.escapeState.escort, undefined);
    }
  }
});

test('Escorted routes respect cooldowns, stale previews, locks and player permissions', () => {
  const t = table();
  openMap(t);
  const coast = { type: 'SUBMIT_ESCAPE_PATH', pathNodes: viaCoast, escort: 'shelter' };
  const well = { type: 'SUBMIT_ESCAPE_PATH', pathNodes: viaWell, escort: 'cache' };
  t.send('p1', restore('shelter', 'PRJDJ'));
  t.send('p2', restore('cache', '132645'));
  for (const actor of ['host', 'p3']) assert.throws(() => t.send(actor, coast));
  t.host('TOGGLE_PAUSE');
  assert.throws(() => t.send('p2', coast));
  t.host('TOGGLE_PAUSE');

  const wrong = { ...coast, escort: 'cache' };
  assert.equal(t.send('p1', wrong).ok, false);
  assert.equal(t.send('p2', { type: coast.type, pathNodes: viaWell }).ok, false);
  assert.equal(t.send('p1', wrong).cooldownMs, 15_000);
  assert.equal(t.send('p2', well).cooldownMs, 15_000);
  assert.equal(t.state.game.escapeState.navigator, undefined);
  t.advance(15_000);

  const preview = pathNodes => t.send('p1', { type: 'PREVIEW_ESCAPE_PATH', pathNodes });
  preview(viaCoast);
  const old = t.command(coast);
  assert.equal(engine.canRebaseAction(t.state, 'p2', old), true);
  preview(viaCoast.slice(0, 2));
  assert.equal(engine.canRebaseAction(t.state, 'p2', old), false);
  preview(viaWell);
  assert.equal(engine.canRebaseAction(t.state, 'p2', old), false);
  assert.throws(() => t.send('p2', coast), { code: 'invalid_action' });
  assert.equal(t.send('p2', well).ok, true);
  assert.equal(engine.canRebaseAction(t.state, 'p1', t.command(well)), false);
  assert.throws(() => t.send('p1', coast));
  assert.throws(() => preview(route));
  assert.equal(t.state.game.escapeState.escort, 'cache');
  assert.deepEqual(t.state.game.escapeState.pathNodes, viaWell);
});

function fileReports(t, rota) {
  const gate = { ...dispatch, dispatchIds: rota.gate };
  const seal = { ...wax, dispatchIds: rota.wax };
  assert.equal(t.send('p1', gate).ok, true);
  assert.equal(t.state.game.phase, 'ACT_1_ONBOARDING');
  assert.throws(() => t.send('p1', seal));
  assert.throws(() => t.send('p3', gate));
  assert.equal(t.send('p2', seal).ok, true);
  assert.equal(t.state.game.phase, 'ACT_2_DOSSIER');
  assert.equal(t.state.game.act1PinnedBy, 'Clerk p1 & Clerk p2');
  assert.throws(() => t.send('p1', claim('A')), { code: 'invalid_action' });
  dismissLedgers(t);
}

function solveDesks(t, expected) {
  const others = rotas.filter(other => other !== expected);
  assert.equal(t.send('p5', restore('shelter', 'PRJDP')).ok, false);
  assert.equal(t.send('p6', restore('cache', '123456')).ok, false);
  assert.deepEqual(t.state.game.archive, {});
  for (const other of others) {
    assert.equal(t.accepts('p5', restore('shelter', other.archive.shelter)), false);
    assert.equal(t.accepts('p6', restore('cache', other.archive.cache)), false);
  }
  assert.equal(t.send('p5', restore('shelter', expected.archive.shelter)).ok, true);
  assert.equal(t.send('p6', restore('cache', expected.archive.cache)).ok, true);
  assert.deepEqual(t.state.game.archive, { shelter: 'Clerk p5', cache: 'Clerk p6' });
  assert.throws(() => t.send('p1', restore('cache', expected.archive.cache)));

  const desks = [['p1', 'A'], ['p2', 'B'], ['p3', 'C'], ['p4', 'D']];
  for (const [id, tray] of desks) t.send(id, claim(tray));
  assert.equal(t.send('p2', pin('B', ...expected.ledgers.B)).ok, false, 'Bearing must agree with the live instrument');
  for (const other of others) {
    t.send('p2', { type: 'SET_ASTROLABE_ROTATION', rotationDeg: other.rotation });
    assert.equal(t.accepts('p2', pin('B', ...other.ledgers.B)), false, 'A different watch’s aligned beacon must fail');
  }
  t.send('p2', { type: 'SET_ASTROLABE_ROTATION', rotationDeg: expected.rotation });
  t.send('p2', { type: 'PROJECT_BEARING', bearingDeg: expected.ledgers.B[1] });
  assert.equal(t.state.game.projectedBearingDeg, expected.ledgers.B[1]);
  t.send('p5', { type: 'LOG_HINT_USED', stage: 'TRAY_D', tier: 1 });
  t.send('p1', { type: 'LOG_HINT_USED', stage: 'TRAY_D', tier: 1 });
  assert.equal(t.state.game.hintsUsedCount, 1);
  for (const [id, tray] of desks) {
    const [code, evidence] = expected.ledgers[tray];
    for (const other of others) {
      const [wrongCode, wrongEvidence] = other.ledgers[tray];
      assert.equal(t.accepts(id, pin(tray, wrongCode, wrongEvidence)), false);
      assert.equal(t.accepts(id, pin(tray, wrongCode, evidence)), false);
      assert.equal(t.accepts(id, pin(tray, code, wrongEvidence)), false);
    }
    assert.equal(t.send(id, pin(tray, code, 1)).ok, false, 'An answer alone cannot open the ledger');
    assert.equal(t.send(id, pin(tray, code, evidence)).ok, true);
    const finding = t.state.game.pinnedFindings[tray];
    assert.equal(finding.pinnedBy, 'Clerk ' + id);
    assert.equal(finding.code, code);
    assert.equal(finding.evidence, evidence);
  }
  assert.equal(t.state.game.phase, 'TWIST_CIPHER');
  t.host('STORY_NEXT');
}

function solveCipher(t, annex) {
  const solve = { type: 'SUBMIT_TWIST', phrase: 'SEIZE CHILD AT DAWN' };
  const order = ['ABCD', 'CDBA', 'DACB'][t.state.game.escapeState.watch];
  const key = [...order].map(tray => Number(t.state.game.pinnedFindings[tray].code.at(-1)));
  assert.deepEqual(key, annex.key, 'The seal digits in ring order must yield the key');
  const align = key => turnDials(t, key.map((digit, i) => (digit - t.state.game.cipherDials[i] + 15) % 10 - 5));
  assert.equal(t.accepts('p5', { ...solve, phrase: annex.cipher }), false);
  for (const other of [...rotas, ...legacyCiphers.slice(1)]) {
    if (other.cipher === annex.cipher) continue;
    align(other.key);
    assert.throws(() => t.send('p5', solve), { code: 'invalid_action' });
  }
  align(key);
  assert.deepEqual(t.state.game.cipherDials, annex.key);
  for (const [index, tray] of [...order].entries()) {
    assert.equal(t.state.game.ringClerks[tray], 'Clerk p' + (index % 2 + 1));
  }
  assert.equal(t.send('p5', solve).ok, true);
  t.host('STORY_DISMISS');
  assert.equal(t.state.game.phase, 'ACT_3_ESCAPE_MAP');
}

function finishCase(t, watch, expected) {
  t.advance(13 * 60_000);
  const pathNodes = rotas[watch].clear;
  t.send('p3', { type: 'PREVIEW_ESCAPE_PATH', pathNodes: pathNodes.slice(0, 3) });
  assert.deepEqual(t.state.game.escapeState.previewPathNodes, pathNodes.slice(0, 3));
  assert.equal(t.send('p4', { type: 'SUBMIT_ESCAPE_PATH', pathNodes }).ok, true);
  for (const other of rotas.filter(other => other !== expected)) {
    assert.equal(t.accepts('p2', other.beacon), false);
    assert.equal(t.accepts('p2', { ...expected.beacon, signal: other.beacon.signal }), false);
    assert.equal(t.accepts('p2', { ...expected.beacon, road: other.beacon.road }), false);
    assert.equal(t.accepts('p6', other.seal), false);
    for (const gift of ['gold', 'frankincense', 'myrrh']) {
      assert.equal(t.accepts('p6', { ...expected.seal, [gift]: other.seal[gift] }), false);
    }
  }
  assert.equal(t.send('p2', expected.beacon).ok, true);
  assert.equal(t.state.game.storySlide.deckId, 'MAGI_SAVED');
  t.host('STORY_NEXT');
  assert.throws(() => t.send('p1', expected.beacon));
  assert.equal(t.send('p6', expected.seal).ok, true);
  assert.equal(t.state.phase, 'finished');
  assert.equal(t.state.game.storySlide.deckId, 'ESCAPE_VICTORY');
  assert.equal(t.state.game.completedElapsedMs, 13 * 60_000);
  t.host('STORY_DISMISS');
  t.host('DEBRIEF_NEXT');
  assert.equal(t.state.game.debriefCardIdx, 1);
  assert.throws(() => t.host('START_GAME'));
  assert.throws(() => t.host('NEXT_WATCH'));
  const oldAction = t.command({ type: 'HOST_COMMAND', action: 'DEBRIEF_PREV' });
  t.host('RESET_ROOM', { matchId: 'second' });
  assert.equal(t.state.phase, 'lobby');
  assert.equal(t.state.game.casebookVersion, 1);
  assert.deepEqual(t.state.game.archive, {});
  assert.deepEqual(t.state.game.reports, {});
  assert.deepEqual(t.state.game.ringClerks ?? {}, {});
  assert.equal(t.state.game.escapeState.watch, (watch + 1) % rotas.length);
  assert.deepEqual(t.state.game.pinnedFindings, {});
  assert.equal(Object.keys(t.state.game.players).length, 6);
  assert.throws(() => t.send('host', oldAction), { code: 'stale_match' });
}

for (const [watch, rota] of rotas.entries()) {
  test('Six clerks solve every desk in a fresh match on watch ' + (watch + 1), () => {
    const t = table(6);
    assert.equal(t.state.game.casebookVersion, 1);
    for (let i = 0; i < watch; i++) t.host('NEXT_WATCH');
    t.host('START_GAME');
    assert.equal(t.state.game.storySlide.deckId, 'INTRO');
    t.host('STORY_NEXT');
    assert.equal(t.state.game.storySlide.index, 1);
    t.host('STORY_NEXT');
    assert.equal(t.state.game.storySlide.deckId, 'INTRO');
    assert.equal(t.state.game.storySlide.index, 2);
    t.host('STORY_PREV');
    assert.equal(t.state.game.storySlide.index, 1);
    t.host('STORY_DISMISS');
    assert.equal(t.state.game.escapeState.watch, watch);
    fileReports(t, rota);
    solveDesks(t, rota);
    solveCipher(t, rota);
    finishCase(t, watch, rota);
  });

  if (watch === 0) continue;
  test('A legacy save on watch ' + (watch + 1) + ' keeps its original ledgers, cipher and escape clues until reset', () => {
    const t = table(6);
    t.open();
    // Older rooms rotated the dispatches, cipher order and patrols only.
    const snapshot = JSON.parse(JSON.stringify(t.state));
    delete snapshot.game.casebookVersion;
    snapshot.game.escapeState.watch = watch;
    const restored = resume(snapshot);
    fileReports(restored, rota);
    solveDesks(restored, rotas[0]);
    solveCipher(restored, legacyCiphers[watch]);
    finishCase(restored, watch, rotas[0]);
  });
}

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
  t.send('p1', dispatch);
  t.send('p2', wax);
  dismissLedgers(t);
  t.host('COURIER_BURST_IN');
  assert.equal(Object.keys(t.state.game.pinnedFindings).length, 4);
  assert.equal(t.state.game.phase, 'TWIST_CIPHER');
});

test('Dossier counts active time through overtime and timer adjustments for solved and host-ended cases', () => {
  const minute = 60_000;
  for (const forced of [false, true]) {
    const t = table();
    t.open();
    t.advance(8 * minute);
    t.host('ADJUST_TIMER_PLUS5');
    t.host('TOGGLE_PAUSE');
    assert.equal(t.state.game.remainingMsWhenPaused, 52 * minute);
    t.advance(4 * minute);
    t.host('ADJUST_TIMER_MINUS5');
    assert.equal(t.state.game.remainingMsWhenPaused, 47 * minute);
    t.host('TOGGLE_PAUSE');
    assert.equal(t.state.game.timerEndsAt, 1_000 + 59 * minute);

    t.send('p1', dispatch);
    t.send('p2', wax);
    dismissLedgers(t);
    t.host('COURIER_BURST_IN');
    t.host('STORY_DISMISS');
    t.host('ADVANCE_PHASE');
    t.host('STORY_DISMISS');
    t.advance(49 * minute); // Two minutes past the deadline.
    t.host('ADJUST_TIMER_PLUS5');
    assert.equal(t.state.game.timerEndsAt, 1_000 + 66 * minute, 'Extra time starts when granted');
    t.advance(7 * minute + 500);
    if (forced) {
      t.host('TOGGLE_PAUSE');
      t.advance(3 * minute);
      t.host('ADVANCE_PHASE');
    } else {
      t.send('p1', { type: 'SUBMIT_ESCAPE_PATH', pathNodes: route });
      t.send('p2', { type: 'SUBMIT_GIFT_SEAL', gold: 34, frankincense: 13, myrrh: 26 });
      t.send('p1', { type: 'SUBMIT_MAGI', road: 'RD-3', signal: 'AMBER-13' });
    }
    assert.equal(t.state.phase, 'finished');
    assert.equal(t.state.game.remainingMsWhenPaused, 0);
    assert.equal(t.state.game.completedElapsedMs, 64 * minute + 500);
    assert.equal(t.state.game.activeSince, null);
    t.host('RESET_ROOM', { matchId: 'fresh' });
    assert.equal(t.state.game.completedElapsedMs, null);
    assert.equal(t.state.game.elapsedMs, 0);
  }
});

test('Dossier charges each hint tier once per ledger across clerks and clears it on reset', () => {
  const t = table();
  t.open();
  t.send('p1', dispatch);
  t.send('p2', wax);
  dismissLedgers(t);
  for (const [stage, tier] of [['TRAY_C', 1], ['TRAY_C', 2], ['TRAY_C', 3], ['TRAY_A', 1]]) {
    const hint = { type: 'LOG_HINT_USED', stage, tier };
    t.send('p1', hint);
    t.send('p2', hint);
  }
  assert.equal(t.state.game.hintsUsedCount, 4);
  t.host('RESET_ROOM', { matchId: 'fresh' });
  assert.equal(t.state.game.hintsUsedCount, 0);
  assert.deepEqual(t.state.game.openedHints, []);
});

test('Dossier removes a departed signer’s unfinished report and lets the remaining clerks finish', () => {
  for (const count of [2, 3]) {
    const t = table(count);
    t.open();
    t.send('p2', wax);
    assert.deepEqual(t.state.game.reports, { wax: 'p2' });
    t.send('host', { type: 'HOST_KICK_PLAYER', targetPlayerId: 'p2' });
    assert.deepEqual(t.state.game.reports, {});
    assert.throws(() => t.send('p2', wax));
    t.send('p1', dispatch);
    assert.equal(t.state.game.phase, 'ACT_1_ONBOARDING');
    const solo = count === 2;
    if (!solo) assert.throws(() => t.send('p1', wax));
    assert.equal(t.send(solo ? 'p1' : 'p3', wax).ok, true);
    assert.equal(t.state.game.act1PinnedBy, solo ? 'Clerk p1' : 'Clerk p1 & Clerk p3');
  }
});

test('Renumbering seats cannot give both reports to a single signer while a partner remains', () => {
  for (const [signer, first, second] of [['p2', wax, dispatch], ['p3', dispatch, wax]]) {
    const t = table(3);
    t.open();
    t.send(signer, first);
    t.send('host', { type: 'HOST_KICK_PLAYER', targetPlayerId: 'p1' });
    assert.throws(() => t.send(signer, second));
    assert.equal(t.send(signer === 'p2' ? 'p3' : 'p2', second).ok, true);
    assert.equal(t.state.game.phase, 'ACT_2_DOSSIER');
  }
});

test('Skipping the dispatches and replaying the ledger story both show one plate', () => {
  const t = table();
  t.open();
  t.host('ADVANCE_PHASE');
  dismissLedgers(t);
  t.host('REPLAY_STORY');
  assert.equal(t.state.game.storySlide.deckId, 'LEDGERS');
  t.host('STORY_NEXT');
  assert.equal(t.state.game.storySlide, null);
  assert.equal(t.state.game.phase, 'ACT_2_DOSSIER');
});

test('Five fast astrolabe taps accumulate, and a logged reading stays fixed for all clerks', () => {
  const t = table();
  t.open();
  t.send('p1', dispatch);
  t.send('p2', wax);
  dismissLedgers(t);
  t.send('p2', claim('B'));
  const clockwise = t.command({ type: 'STEP_ASTROLABE', step: 1 });
  assert.throws(() => t.send('p1', clockwise));
  t.send('p2', { type: 'STEP_ASTROLABE', step: -1 });
  assert.equal(t.state.game.astrolabeRotationDeg, 345);
  t.send('p2', clockwise);
  for (let tap = 0; tap < 5; tap++) t.send('p2', clockwise);
  assert.equal(t.state.game.astrolabeRotationDeg, 75);
  t.send('p2', pin('B', 'B-31'));
  assert.equal(engine.project(t.state, { role: 'player', playerId: 'p1' }).game.pinnedFindings.B.evidence, 105);
  assert.throws(() => t.send('p2', clockwise));
  assert.throws(() => t.send('p2', { type: 'SET_ASTROLABE_ROTATION', rotationDeg: 0 }));
  assert.throws(() => t.send('p1', claim('B')));
});

test('Dossier takeovers, independent claims and seat removal keep the clue split and desk ownership consistent', () => {
  const t = table(3);
  t.open();
  t.send('p1', dispatch);
  t.send('p2', wax);
  dismissLedgers(t);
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
  const wrong = { ...dispatch, dispatchIds: ['DISP-14', 'DISP-53'] };
  t.send('p1', wrong);
  t.send('p1', wrong);
  assert.equal(t.send('p1', wrong).cooldownMs, 15_000);
  const snapshot = JSON.parse(JSON.stringify(t.state));
  assert.equal(engine.apply(snapshot, 'p1', t.command(dispatch), { now: 2_000 }).feedback.cooldownMs, 14_000);
  assert.deepEqual(engine.project(snapshot, { role: 'public' }), {});
  assert.deepEqual(engine.project(snapshot, { role: 'player', playerId: 'p4' }), {});
  const view = engine.project(snapshot, { role: 'host' }, { p2: { connected: false } });
  assert.equal(view.game.players.p2.connected, false);
  assert.equal(snapshot.game.players.p2.connected, true);
  assert.deepEqual(Object.keys(view).sort(), ['game', 'matchId', 'phaseId']);
  assert.equal(t.send('p2', wax).ok, true, 'One team can keep solving during the other team’s cooldown');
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
    { type: 'STEP_ASTROLABE', step: 2 },
    { type: 'SET_CIPHER_DIALS', dials: [1, 1, 1, 10] },
    { type: 'TURN_RING', ring: 4, step: 1 },
    { type: 'TURN_RING', ring: 1, step: 3 },
    { ...dispatch, dispatchIds: ['DISP-53', 'DISP-53'] },
    { ...dispatch, slip: 'wax', dispatchIds: ['DISP-53'] },
    { type: 'PIN_FINDING', tray: 'A', code: 'F-47' },
    { type: 'RESTORE_RECORD', record: 'shelter', answer: 'x'.repeat(100) },
    { type: 'PREVIEW_ESCAPE_PATH', pathNodes: ['N0', 'N9'] },
    { type: 'PREVIEW_ESCAPE_PATH', pathNodes: viaCoast, escort: 'shelter' },
    { type: 'SUBMIT_ESCAPE_PATH', pathNodes: ['N0', 'N3', 'N6', 'N7', 'N9'], escort: 'cache' },
    { type: 'SUBMIT_ESCAPE_PATH', pathNodes: viaCoast, navigator: 'Another clerk' },
    ...[null, '', 'SHELTER', 'cache ', 1, ['cache']].map(escort => ({ type: 'SUBMIT_ESCAPE_PATH', pathNodes: viaCoast, escort })),
    { type: 'SUBMIT_ESCAPE_PATH', pathNodes: ['N0', 'N3->N5->N8', 'N9'] },
    { type: 'SUBMIT_GIFT_SEAL', gold: 34, frankincense: '13', myrrh: 26 },
    { type: 'RENAME_PLAYER', name: 'x'.repeat(25) },
    pin('__proto__', 'F-47'),
  ]) assert.throws(() => t.command(bad));
  const key = payload => engine.actionKey(t.command(payload));
  const path = { type: 'SUBMIT_ESCAPE_PATH', pathNodes: viaCoast };
  assert.equal(key({ ...path, escort: 'cache' }), key({ escort: 'cache', ...path }));
  assert.notEqual(key(path), key({ ...path, escort: 'shelter' }));
  assert.notEqual(key({ ...path, escort: 'cache' }), key({ ...path, escort: 'shelter' }));
  assert.equal(key(dispatch), key({ ...dispatch, dispatchIds: [' disp-68 ', 'disp-53'] }));
  assert.notEqual(key(dispatch), key({ ...dispatch, dispatchIds: ['DISP-14', 'DISP-53'] }));
});

test('Shared table lets a single phone investigate all three watches, read the archive and escape unaided', () => {
  const t = table(1);
  const hands = (...ids) => ids.map(id => ({ id, gen: t.state.game.table.items[id].gen }));
  const actWith = (cmd, ...ids) => t.send('p1', { ...cmd, hands: hands(...ids) });
  function take(id, slot) {
    const hand = t.state.game.table;
    const before = Object.keys(hand.items).find(name => hand.items[name].owner === 'p1' &&
      (['gate','wax','census','log','chart','manifest','hours','survey','tariff','witness'].includes(name) ? 'clue' : 'tool') === slot);
    t.send('p1', { type: 'TABLE_TAKE', ref: hands(id)[0], destSlotRev: hand.slots.p1[slot],
      ...(before && { swap: hands(before)[0] }) });
  }
  const note = (id, source) => actWith({ type: 'TABLE_NOTE', note: id }, source);
  t.host('TOGGLE_TABLE');
  for (const [watch, expected] of rotas.entries()) {
    assert.deepEqual(t.state.game.tableWork, { measured: {}, notes: {} });
    t.open();
    assert.throws(() => t.send('p1', dispatch));
    for (const slip of ['gate', 'wax']) {
      take(slip, 'clue');
      assert.equal(actWith({ type: 'SUBMIT_ACT1', slip, dispatchIds: expected[slip] }, slip).ok, true);
    }
    assert.equal(t.state.game.phase, 'ACT_2_DOSSIER');
    dismissLedgers(t);
    assert.throws(() => t.send('p1', claim('B')));
    for (const slip of ['survey', 'tariff', 'hours', 'witness']) {
      take(slip, 'clue');
      note(slip, slip);
    }
    take('chart', 'clue');
    take('astrolabe', 'tool');
    actWith({ type: 'SET_ASTROLABE_ROTATION', rotationDeg: expected.rotation }, 'chart', 'astrolabe');
    assert.equal(actWith(pin('B', ...expected.ledgers.B), 'chart', 'astrolabe').ok, true);

    take('log', 'clue');
    assert.throws(() => note('customs', 'log'));
    take('lamp', 'tool');
    for (const mark of ['customs', 'lodging']) actWith({ type: 'TABLE_LIGHT', mark }, 'log', 'lamp');
    for (const name of ['customs','lodging','tallow']) note(name, 'log');
    actWith({ type: 'TABLE_HOUR', hour: expected.ledgers.C[1] }, 'log', 'lamp');
    assert.equal(actWith(pin('C', ...expected.ledgers.C), 'log', 'lamp').ok, true);

    take('manifest', 'clue');
    take('scales', 'tool');
    const chest = ['CHEST-5','CHEST-6','CHEST-2'][watch];
    assert.throws(() => actWith(pin('D', ...expected.ledgers.D), 'manifest', 'scales'));
    assert.throws(() => actWith({ type: 'TABLE_WEIGH', chest, weight: 1 }, 'manifest', 'scales'));
    assert.deepEqual(t.state.attempts, {});
    actWith({ type: 'TABLE_WEIGH', chest, weight: expected.ledgers.D[1] }, 'manifest', 'scales');
    assert.equal(actWith(pin('D', ...expected.ledgers.D), 'manifest', 'scales').ok, true);
    // On the first watch take up the appeal after filing D. The next two
    // watches skip it entirely and must still reach the same ending.
    if (watch === 0) {
      actWith({ type: 'TABLE_SHARE_WEIGHT', chest }, 'manifest');
      actWith({ type: 'TABLE_WEIGH', chest: 'CHEST-1', weight: 24 }, 'manifest', 'scales');
      actWith({ type: 'TABLE_SHARE_WEIGHT', chest: 'CHEST-1' }, 'manifest');
      t.send('p1', { type: 'TABLE_APPEAL', release: 'CHEST-1', detain: chest });
    }
    take('census', 'clue');
    take('abacus', 'tool');
    actWith({ type: 'TABLE_RATE', rate: expected.ledgers.A[1] }, 'census', 'abacus');
    assert.equal(actWith(pin('A', ...expected.ledgers.A), 'census', 'abacus').ok, true);
    assert.equal(t.state.game.phase, 'TWIST_CIPHER');
    assert.equal(Object.keys(t.state.game.tableWork.notes).length, 7);
    assert.equal(engine.leases(t.state).grants.length, 0);
    t.host('STORY_DISMISS');
    assert.equal(t.send('p1', restore('cache', expected.archive.cache)).ok, true);
    for (const [ring, steps] of expected.key.entries()) {
      take('ring' + ring, 'tool');
      for (let i = 0; i < Math.abs(steps); i++) actWith({ type: 'TURN_RING', ring, step: Math.sign(steps) }, 'ring' + ring);
    }
    assert.equal(t.send('p1', { type: 'SUBMIT_TWIST', phrase: 'SEIZE CHILD AT DAWN' }).ok, true);
    t.host('STORY_DISMISS');
    assert.equal(t.send('p1', restore('shelter', expected.archive.shelter)).ok, true);
    take('pencil', 'tool');
    assert.equal(actWith({ type: 'SUBMIT_ESCAPE_PATH', pathNodes: expected.clear }, 'pencil').ok, true);
    take('signal', 'tool');
    assert.equal(actWith(expected.beacon, 'signal').ok, true);
    t.host('STORY_DISMISS');
    take('provisions', 'tool');
    assert.equal(actWith(expected.seal, 'provisions').ok, true);
    assert.equal(t.state.game.phase, 'DEBRIEF_HISTORICITY');
    const dawn = engine.project(t.state, { role: 'player', playerId: 'p1' }).game;
    assert.equal(dawn.tableWork.appeal?.by, watch === 0 ? 'Clerk p1' : undefined);
    t.host('RESET_ROOM', { matchId: 'solo-' + watch });
    assert.equal(t.state.game.table.rulesVersion, 'table-1');
    assert.equal(t.state.game.escapeState.watch, (watch + 1) % 3);
  }
});

test('One lobby choice sets the puzzle guidance for every seat, independent of the seating mode', () => {
  const t = table();
  const tv = () => engine.project(t.state, { role: 'host' }).game;
  const phone = () => engine.project(t.state, { role: 'player', playerId: 'p1' }).game;
  assert.equal(tv().guidance, 'ESCAPE_ROOM');
  assert.equal(phone().table, undefined);
  for (const action of ['GUIDED', 'ESCAPE_ROOM', 'MASTER_DETECTIVE']) {
    const old = t.command({ type: 'HOST_COMMAND', action: 'START_GAME' });
    assert.throws(() => t.send('p1', { type: 'HOST_COMMAND', action }), { code: 'invalid_action' });
    t.host(action);
    assert.throws(() => engine.apply(t.state, 'host', old, { now: 1001 }), { code: 'stale_phase' });
    assert.equal(tv().guidance, action);
    assert.equal(phone().guidance, action);
  }
  t.host('TOGGLE_TABLE');
  t.host('NEXT_WATCH');
  assert.equal(phone().guidance, 'MASTER_DETECTIVE');
  t.open();
  assert.equal(phone().dispatchWork.repairs.length, 4, 'A small master table still has torn packets');
  assert.equal(tv().damagedRoll, true);
  assert.throws(() => t.host('GUIDED'), { code: 'invalid_action' });
  t.host('RESET_ROOM', { matchId: 'fresh' });
  assert.equal(tv().guidance, 'MASTER_DETECTIVE');
  assert.equal(phone().escapeState.watch, 2);
  t.host('GUIDED');
  t.open();
  assert.equal(phone().dispatchWork.repairs.length, 0);
  assert.equal(tv().damagedRoll, false);
  const old = structuredClone(t.state);
  delete old.game.guidance;
  const legacy = resume(old);
  legacy.host('RESET_ROOM', { matchId: 'again' });
  assert.equal(legacy.state.game.guidance, 'GUIDED');
});

test('Private steps respect report assignments, pause, the current act and seat replacement', () => {
  const t = table();
  const read = playerId => engine.project(t.state, playerId ? { role: 'player', playerId } : { role: 'host' }).game;
  const hint = { type: 'LOG_HINT_USED', stage: 'GATE', tier: 1 };
  const invalid = { code: 'invalid_action' };
  assert.throws(() => t.send('p1', hint), invalid);
  t.host('START_GAME');
  assert.throws(() => t.send('p1', hint), invalid);
  t.host('STORY_DISMISS');
  for (const stage of ['WAX', 'CIPHER', 'TRAY_A', 'ACCUSE', 'SHELTER', 'TRACE_0', 'SIGNAL', 'GIFTS', 'ROUTE']) {
    assert.throws(() => t.send('p1', { ...hint, stage }), invalid);
  }
  for (const invalidAction of [{ tier: 4 }, { tier: 0 }, { tier: 1.5 }, { stage: 'TRACE_8' },
    { stage: 'TRAY_E' }, { stage: '__proto__' }, { stage: 'REPAIR_10' }, { playerId: 'p2' }, { text: 'spoiler' }]) {
    assert.throws(() => t.command({ ...hint, ...invalidAction }), invalid);
  }
  t.send('p1', hint);
  assert.doesNotMatch(read('p1').material.hints['GATE-1'], /53|68/);
  assert.deepEqual(read('p2').material.hints, {});
  assert.deepEqual(read().material.hints, {});
  for (const viewer of [read(), read('p1'), read('p2')]) {
    assert.equal(viewer.hintReads, undefined);
    assert.equal(viewer.openedHints, undefined);
  }
  t.host('TOGGLE_PAUSE');
  assert.deepEqual(read('p1').material.hints, {});
  assert.throws(() => t.send('p1', hint), invalid);
  t.host('TOGGLE_PAUSE');
  t.send('p1', { ...hint, tier: 3 });
  assert.deepEqual(Object.keys(read('p1').material.hints), ['GATE-3']);
  assert.doesNotMatch(read('p1').material.hints['GATE-3'], /Crimson|Star-8/);
  t.send('host', { type: 'HOST_KICK_PLAYER', targetPlayerId: 'p1' });
  const replacement = engine.join(t.state, 'p1', 'New clerk', 1200);
  assert.equal(replacement.game.hintReads?.p1, undefined);
  assert.deepEqual(engine.project(replacement, { role: 'player', playerId: 'p1' }).game.material.hints, {});
});

test('All three casebooks can be completed from the private worked answers through normal controls', () => {
  const t = table();
  for (const [watch, expected] of rotas.entries()) {
    function rescue(stage, playerId = 'p1') {
      const messages = [];
      for (const tier of [1, 2, 3]) {
        const { timerEndsAt, phase, lastCaption } = t.state.game;
        t.send(playerId, { type: 'LOG_HINT_USED', stage, tier });
        const projection = engine.project(t.state, { role: 'player', playerId }).game;
        assert.equal(projection.timerEndsAt, timerEndsAt);
        assert.equal(projection.phase, phase);
        assert.equal(projection.lastCaption, lastCaption);
        assert.deepEqual(Object.keys(projection.material.hints), [stage + '-' + tier]);
        const step = projection.material.hints[stage + '-' + tier];
        assert.ok(step?.length > 15, stage);
        assert.doesNotMatch(step, /undefined|NaN/);
        messages.push(step);
      }
      assert.equal(new Set(messages).size, 3);
      return messages[2];
    }
    t.open();
    for (const [slip, actor] of [['gate', 'p1'], ['wax', 'p2']]) {
      const answer = rescue(slip.toUpperCase(), actor);
      const dispatchIds = answer.match(/\d{2}/g).slice(0, 2).map(id => 'DISP-' + id);
      assert.deepEqual(dispatchIds, expected[slip]);
      assert.ok(t.send(actor, { type: 'SUBMIT_ACT1', slip, dispatchIds }).ok);
    }
    dismissLedgers(t);
    const shelter = rescue('SHELTER').match(/Palm|Reed|Jar|Dove/g).map(name => name[0]).join('');
    assert.ok(t.send('p1', restore('shelter', shelter)).ok);
    const cache = [...rescue('CACHE').matchAll(/(\d) & (\d)/g)].map(m => m[1] + m[2]).join('');
    assert.ok(t.send('p1', restore('cache', cache)).ok);
    for (const [tray, [code, evidence]] of Object.entries(expected.ledgers)) {
      t.send('p1', claim(tray));
      const text = rescue('TRAY_' + tray);
      const entry = text.match(/(?:CAVE|[FBM])-\d\d/)[0];
      assert.equal(entry, code);
      const reading = tray === 'A' ? Number(text.match(/24 ÷ (\d+)/)[1])
        : tray === 'B' ? Number(text.match(/Bull (\d+)°/)[1])
        : tray === 'C' ? 4 + text.match(/gives Hora (VI+)/)[1].length
        : Number(text.match(/weighs (\d+) −/)[1]);
      assert.equal(reading, evidence);
      if (tray === 'B') t.send('p1', { type: 'SET_ASTROLABE_ROTATION', rotationDeg: reading - 30 });
      assert.ok(t.send('p1', pin(tray, entry, reading)).ok);
    }
    t.host('STORY_DISMISS');
    const settings = [...rescue('CIPHER').matchAll(/→ (\d)/g)].map(m => Number(m[1]));
    assert.deepEqual(settings, expected.key);
    turnDials(t, settings);
    assert.ok(t.send('p1', { type: 'SUBMIT_TWIST', phrase: 'SEIZE CHILD AT DAWN' }).ok);
    t.host('STORY_DISMISS');
    const pathNodes = rescue('ROUTE').match(/N\d ·/g).map(m => m.slice(0, 2));
    assert.deepEqual(pathNodes, expected.clear);
    assert.ok(t.send('p1', { type: 'SUBMIT_ESCAPE_PATH', pathNodes }).ok);
    const signal = rescue('SIGNAL');
    const road = signal.match(/RD-\d/)[0];
    const flame = signal.match(/AMBER|VIOLET/)[0];
    const pulse = signal.match(/Pulse (\d\d)/)[1];
    assert.ok(t.send('p1', { type: 'SUBMIT_MAGI', road, signal: flame + '-' + pulse }).ok);
    t.host('STORY_DISMISS');
    const [gold, frankincense, myrrh] = [...rescue('GIFTS').matchAll(/= (\d+)/g)].map(m => Number(m[1]));
    assert.ok(t.send('p1', { type: 'SUBMIT_GIFT_SEAL', gold, frankincense, myrrh }).ok);
    assert.equal(t.state.game.phase, 'DEBRIEF_HISTORICITY');
    assert.equal(t.state.game.hintsUsedCount, 36);
    t.host('RESET_ROOM', { matchId: 'hint-test-' + watch });
    assert.equal(t.state.game.hintsUsedCount, 0);
    assert.equal(t.state.game.hintReads, undefined);
  }
});

test('The visible evidence leaves one solution per ledger and Archive case on each watch', () => {
  // Solve from the printed constraints independently of scoring and hints.
  function permutations(items) {
    if (!items.length) return [[]];
    return items.flatMap(item => permutations(items.filter(other => other !== item)).map(rest => [item, ...rest]));
  }
  const t = table();
  for (const [watch, expected] of rotas.entries()) {
    t.open();
    const forSeat = playerId => engine.project(t.state, { role: 'player', playerId }).game.material.book;
    const packets = engine.project(t.state, { role: 'host' }).game.material.dispatches;
    const gate = forSeat('p1').slip;
    const wax = forSeat('p2').slip;
    const arrived = packets.filter(p => p.gate === gate.gate && p.hour === gate.hour + ' (Night)' && p.weight === gate.weight);
    const stamped = packets.filter(p => p.wax === wax.wax && p.glyph === wax.glyph);
    assert.deepEqual(arrived.filter(p => stamped.includes(p)).map(p => p.id), [expected.genuine]);
    for (const [slip, matches] of [['gate', arrived], ['wax', stamped]]) {
      assert.equal(matches.length, 2);
      assert.ok(t.send(slip === 'gate' ? 'p1' : 'p2', { type: 'SUBMIT_ACT1', slip, dispatchIds: matches.map(p => p.id) }).ok);
    }

    dismissLedgers(t);
    const { rate, survey, census, gates, chests } = forSeat('p1');
    const { A, B, C, D } = expected.ledgers;
    const families = census.filter(c => c.origin === 'Nazareth' && c.trade === 'Carpenter');
    const debt = families.filter(c => c.arrears === 24 / rate + ' Tyrian Shekels');
    assert.ok(debt.length >= 2, 'the tariff alone should still leave a plausible decoy');
    assert.deepEqual(debt.filter(c => c.zone.startsWith('Zone S')).map(c => c.folio), [A[0]]);
    assert.equal(survey - 90, B[1]);
    const stalls = gates.filter(g => g.lamp === 'Olive-Oil Lantern' && g.bedding === 'Barley Straw' &&
      g.animal === 'Grey Donkey (Unbranded)');
    assert.ok(stalls.length >= 2, 'the witness description should still require a time');
    const arrival = ['Hora VIII', 'Hora VII', 'Hora VI'][watch];
    assert.deepEqual(stalls.filter(row => row.hour === arrival).map(g => g.id), [C[0]]);
    const overweight = chests.filter(c => c.gross - c.net > (c.category === 'Gold' ? 6 : 4));
    assert.deepEqual(overweight.map(c => [c.seal, c.gross]), [D]);

    const roster = permutations(['P', 'J', 'R', 'D']).filter(order => {
      const [p, j, r, d] = ['P', 'J', 'R', 'D'].map(name => order.indexOf(name));
      if (watch === 0) return j === p + 2 && (d === 0 || d === 3) && r < d;
      if (watch === 1) return d < p && p < j && Math.abs(j - r) === 1 && Math.abs(p - r) === 2;
      return j === 3 - p && d >= 2 && r === j + 1;
    });
    assert.equal(roster.length, 1);
    assert.deepEqual(gates.filter(g => g.lamp === 'Tallow Lamp').map(g => g.hour), ['Hora VI']);
    const key = roster[0][1 + [1, -1, 2][watch]]; // Middle Watch starts at V.
    assert.equal(roster[0].join('') + key, expected.archive.shelter);
    const stores = permutations(chests).filter(([a, b, c, d, e, f]) =>
      a.id < b.id && c.id < d.id && e.id < f.id &&
      (a.gift === 'Myrrh Oil' || b.gift === 'Myrrh Oil') && c.category !== 'Gold' && d.category !== 'Gold' &&
      a.net + b.net === c.net + d.net && c.net + d.net === e.net + f.net);
    assert.deepEqual(stores.map(all => all.map(c => c.id.slice(-1)).join('')), [expected.archive.cache]);
    t.host('RESET_ROOM', { matchId: 'printed-' + watch });
  }
});
