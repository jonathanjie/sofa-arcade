import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter, on } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { handleApi } from '../../server/rooms.mjs';
import { subscribeRoom } from '../../ui/transport.mjs';
import { assertNoCredentials, command, request, startFixtureServer, submit } from './protocol/harness.mjs';

const gameId = 'bethlehem-dossier';
const hostCommand = action => ({ type: 'HOST_COMMAND', action });
const packet = ({ revision, state: { matchId, phaseId } }, message) =>
  command({ revision }, { matchId, phaseId, ...message });

async function openDesk(t, databasePath = ':memory:', leaseNow) {
  const host = await startFixtureServer({ databasePath, leaseNow });
  const stops = [];
  async function close() {
    for (const stop of stops.splice(0)) stop();
    await host.close();
  }
  t.after(close);
  const created = await request(host, '/api/rooms', { body: { gameId } });
  assert.equal(created.status, 201, created.value.error);
  const { code, hostToken } = created.value;
  assert.match(code, /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$/);
  assert.equal(created.value.state.game.roomCode, code);
  const route = `/api/rooms/${code}`;
  const live = { code, tokens: { host: hostToken }, clients: {} };

  async function seat(name, clientId = crypto.randomUUID()) {
    const result = await request(host, route + '/join', { body: { clientId, name } });
    assert.equal(result.status, 200, result.value.error);
    const { playerId, playerToken } = result.value;
    assert.match(playerId, result.value.state.game.table ? /^p(?:[1-9]|1[0-6])$/ : /^p[1-6]$/);
    assert.equal(result.value.state.game.players[playerId].name, name);
    live.tokens[playerId] = playerToken;
    live.clients[playerId] = clientId;
    return result.value;
  }
  async function act(actor, room, message) {
    const response = await submit(host, live, actor, packet(room, message));
    assert.equal(response.status, 200, response.value.error);
    return response.value;
  }
  // Use the same authenticated stream as the shipped game. The test deadline
  // is shorter than the server heartbeat, so mutations must actively push.
  function watch(actor) {
    const events = new EventEmitter();
    const stream = on(events, 'snapshot', { signal: AbortSignal.timeout(15_000) });
    const stop = subscribeRoom({
      code, token: live.tokens[actor],
      fetcher: (path, init) => fetch(host.origin + path, init),
      onRoom: room => events.emit('snapshot', room),
    });
    stops.push(() => { stop(); void stream.return(); });
    return async revision => {
      let room;
      do { [room] = (await stream.next()).value; } while (room.revision < revision);
      assert.equal(room.revision, revision);
      assertNoCredentials(JSON.stringify(room), live);
      return room.state.game;
    };
  }
  return { host, route, live, seat, act, watch, close, initial: created.value };
}

test('Dossier requires a local host and cannot be started as a short party round', async t => {
  const host = await startFixtureServer({ roomApi: handleApi });
  t.after(() => host.close());
  const hosted = await request(host, '/api/rooms', { body: { gameId } });
  assert.equal(hosted.status, 409);
  assert.equal(hosted.value.code, 'local_host_required');
  const otherApi = await request(host, '/api/party/rooms', { body: { gameId, requestId: crypto.randomUUID() } });
  assert.equal(otherApi.status, 400);
  assert.equal((await request(host, '/games/bethlehem-dossier/engine.mjs')).status, 404);
});

test('A Dossier QR scan loads only its phone entry and retains the LAN policy', async t => {
  const host = await startFixtureServer();
  t.after(() => host.close());
  const page = await fetch(host.origin + '/?dossier=join&code=TEST23');
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  const html = await page.text();
  assert.match(html, /name="sofa-transport" content="lan"/);
  assert.match(html, /src="\/games\/bethlehem-dossier\/phone\.mjs"/);
  assert.doesNotMatch(html, /TEST23|qrcode\.js|app\.js|board-view/);
  const tv = await fetch(host.origin + '/?dossier=host');
  assert.match(await tv.text(), /qrcode\.js/);
});

test('Dossier assigns six private seats through the shared room API and frees a kicked seat', async t => {
  const { host, route, live, seat, act } = await openDesk(t);
  const first = await seat('Aspen');
  const alone = await submit(host, live, 'host', packet(first, hostCommand('START_GAME')));
  assert.equal(alone.status, 400);
  await Promise.all(['Birch', 'Cedar', 'Elm', 'Fir', 'Pine'].map(name => seat(name)));
  assert.equal(Object.keys(live.clients).length, 6);
  const seventh = await request(host, route + '/join', { body: { clientId: crypto.randomUUID(), name: 'Willow' } });
  assert.equal(seventh.status, 409);
  assert.equal(seventh.value.code, 'room_full');

  const lookup = await request(host, route + '?lookup=1');
  assert.equal(lookup.value.gameId, gameId);
  assert.ok(!lookup.value.state?.game);
  assert.doesNotMatch(lookup.text, /Aspen|Birch|pinnedFindings/);
  assertNoCredentials(lookup.text, live);

  const rejoined = await seat('Aspen', live.clients[first.playerId]);
  assert.equal(rejoined.playerId, first.playerId);
  assert.notEqual(rejoined.playerToken, first.playerToken);
  assert.equal((await request(host, route, { token: first.playerToken })).status, 403);
  const kick = { type: 'HOST_KICK_PLAYER', targetPlayerId: 'p3' };
  const unauthorized = await submit(host, live, 'p2', packet(rejoined, kick));
  assert.equal(unauthorized.status, 403);
  const kicked = await act('host', rejoined, kick);
  assert.equal(kicked.state.game.players.p3, undefined);
  assert.equal((await request(host, route, { token: live.tokens.p3 })).status, 403);
  const replacement = await seat('Willow');
  assert.equal(replacement.playerId, 'p3');
  assert.equal(new Set(Object.values(replacement.state.game.players).map(p => p.seatIndex)).size, 6);
});

test('Dossier shared table keeps seat 16 through renewal, pause and restart, then rejects an expired grant', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'sofa-table-'));
  const databasePath = join(dir, 'rooms.sqlite');
  let elapsed = 0;
  const leaseNow = () => elapsed;
  const { host, route, live, seat, act, watch, close, initial } = await openDesk(t, databasePath, leaseNow);
  let restarted;
  t.after(async () => {
    await restarted?.close();
    await rm(dir, { recursive: true, force: true });
  });
  await act('host', initial, hostCommand('TOGGLE_TABLE'));
  await Promise.all(Array.from({ length: 16 }, (_, i) => seat('Clerk ' + (i + 1))));
  assert.equal(Object.keys(live.tokens).length, 17);
  const extra = await request(host, route + '/join', { body: { clientId: crypto.randomUUID(), name: 'Extra' } });
  assert.equal(extra.value.code, 'room_full');

  const token = live.tokens.p16;
  const read = async server => {
    const result = await request(server, route, { token });
    assert.equal(result.status, 200);
    assertNoCredentials(result.text, live);
    return result.value;
  };
  const takeGate = ({ state: { game: { table } } }) => ({
    type: 'TABLE_TAKE', ref: { id: 'gate', gen: table.items.gate.gen }, destSlotRev: table.slots.p16.clue,
  });
  const lobby = await read(host);
  const tv = watch('host');
  await tv(lobby.revision);
  const intro = await act('host', lobby, hostCommand('START_GAME'));
  const desk = await act('host', intro, hostCommand('STORY_DISMISS'));
  const held = await act('p16', desk, takeGate(desk));
  assert.equal((await tv(held.revision)).table.items.gate.owner, 'p16');
  const gen = held.state.game.table.items.gate.gen;
  const renew = (server, { state: { matchId, phaseId } }) => request(server, route + '/renew', {
    token, body: { matchId, phaseId, grants: [{ id: 'gate', gen }] },
  });
  elapsed = 27_000;
  assert.equal((await renew(host, held)).status, 204);
  elapsed = 56_999;
  assert.equal((await read(host)).revision, held.revision);
  const paused = await act('host', held, hostCommand('TOGGLE_PAUSE'));
  elapsed = 120_000;
  assert.equal((await renew(host, paused)).status, 409);
  const resumed = await act('host', paused, hostCommand('TOGGLE_PAUSE'));
  elapsed = 149_999;
  assert.equal((await read(host)).state.game.table.items.gate.owner, 'p16');

  await close();
  elapsed = 240_000;
  restarted = await startFixtureServer({ databasePath, leaseNow });
  assert.equal((await read(restarted)).revision, resumed.revision);
  elapsed = 269_999;
  assert.equal((await read(restarted)).state.game.table.items.gate.owner, 'p16');
  elapsed = 270_000;
  const expired = await read(restarted);
  assert.equal(expired.revision, resumed.revision + 1);
  assert.equal(expired.state.game.table.items.gate.owner, null);

  // Even the same authenticated holder must present the new generation.
  const taken = await submit(restarted, live, 'p16', packet(expired, takeGate(expired)));
  assert.equal(taken.status, 200);
  assert.ok(taken.value.state.game.table.items.gate.gen > gen);
  elapsed = 299_999;
  const stale = await renew(restarted, taken.value);
  assert.equal(stale.status, 409);
  assert.equal(stale.value.code, 'stale_grant');
  elapsed = 300_000;
  assert.equal((await read(restarted)).state.game.table.items.gate.owner, null);
});

test('Dossier preserves a half-read log and only one concurrent appeal across a LAN restart', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'sofa-appeal-'));
  const databasePath = join(dir, 'rooms.sqlite');
  const { host, route, live, seat, act, watch, close, initial } = await openDesk(t, databasePath);
  let resumed;
  t.after(async () => {
    await resumed?.close();
    await rm(dir, { recursive: true, force: true });
  });
  await act('host', initial, hostCommand('TOGGLE_TABLE'));
  await seat('Ada');
  await seat('Grace');
  let room = await seat('Noor');
  for (const action of ['START_GAME', 'STORY_DISMISS', 'ADVANCE_PHASE', 'STORY_DISMISS']) {
    room = await act('host', room, hostCommand(action));
  }
  const tv = watch('host'), observer = watch('p3');
  const ref = id => ({ id, gen: room.state.game.table.items[id].gen });
  for (const [actor, id, slot] of [
    ['p1', 'log', 'clue'], ['p1', 'lamp', 'tool'], ['p2', 'manifest', 'clue'], ['p2', 'scales', 'tool']
  ]) {
    room = await act(actor, room, {
      type: 'TABLE_TAKE', ref: ref(id), destSlotRev: room.state.game.table.slots[actor][slot]
    });
  }
  room = await act('p1', room, { type: 'TABLE_LIGHT', mark: 'customs', hands: [ref('log'), ref('lamp')] });
  const { marks } = room.state.game.tableWork;
  assert.deepEqual(Object.keys(marks), ['customs']);
  for (const [chest, weight] of [['CHEST-1', 24], ['CHEST-5', 19]]) {
    room = await act('p2', room, { type: 'TABLE_WEIGH', chest, weight, hands: [ref('manifest'), ref('scales')] });
  }
  for (const read of [tv, observer]) {
    const { tableWork } = await read(room.revision);
    assert.equal(tableWork.marks, undefined);
    assert.deepEqual(tableWork.measured, {});
    assert.equal(tableWork.weighings, undefined);
  }
  room = await act('p1', room, { type: 'TABLE_NOTE', note: 'customs', hands: [ref('log')] });
  for (const chest of ['CHEST-1', 'CHEST-5']) {
    room = await act('p2', room, { type: 'TABLE_SHARE_WEIGHT', chest, hands: [ref('manifest')] });
  }
  const verdict = { type: 'TABLE_APPEAL', release: 'CHEST-1', detain: 'CHEST-5' };
  room = await act('p3', room, { type: verdict.type, release: verdict.detain, detain: verdict.release });
  assert.equal(room.feedback.ok, false);
  assert.equal(room.feedback.playerId, 'p3');
  const actors = ['p2', 'p3'];
  const orders = actors.map(() => packet(room, verdict));
  const race = await Promise.all(orders.map((order, i) => submit(host, live, actors[i], order)));
  assert.deepEqual(race.map(r => r.status).sort(), [200, 409]);
  const i = race.findIndex(r => r.status === 200);
  assert.equal(race[1 - i].value.code, 'stale_revision');
  const won = race[i].value;
  assert.equal(won.revision, room.revision + 1);
  const expected = { release: verdict.release, detain: verdict.detain, by: room.state.game.players[actors[i]].name };
  for (const read of [tv, observer]) {
    const { tableWork } = await read(won.revision);
    assert.equal(tableWork.notes.customs.text, marks.customs);
    assert.deepEqual(tableWork.weighings, room.state.game.tableWork.weighings);
    assert.deepEqual(tableWork.appeal, expected);
  }

  await close();
  resumed = await startFixtureServer({ databasePath });
  const log = await request(resumed, route, { token: live.tokens.p1 });
  assert.deepEqual(log.value.state.game.tableWork.marks, marks);
  const retry = await submit(resumed, live, actors[i], orders[i]);
  assert.equal(retry.status, 200);
  assert.equal(retry.value.revision, won.revision);
  assert.equal(retry.value.state.game.tableWork.marks, undefined);
  assert.deepEqual(retry.value.state.game.tableWork.appeal, expected);
  const changed = { ...orders[i], action: { ...orders[i].action, release: 'CHEST-4' } };
  assert.equal((await submit(resumed, live, actors[i], changed)).value.code, 'action_id_reused');
});

test('Dossier pushes shared progress and keeps retry feedback private across a restart and reset', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'sofa-dossier-'));
  const databasePath = join(dir, 'rooms.sqlite');
  const { host, route, live, seat, act, watch, close } = await openDesk(t, databasePath);
  let resumed;
  t.after(async () => {
    await resumed?.close();
    await rm(dir, { recursive: true, force: true });
  });
  await seat('Ada');
  const lobby = await seat('Grace');
  const phone = watch('p2');
  assert.equal((await phone(lobby.revision)).phase, 'LOBBY');
  const intro = await act('host', lobby, hostCommand('START_GAME'));
  assert.equal((await phone(intro.revision)).storySlide.deckId, 'INTRO');
  const desk = await act('host', intro, hostCommand('STORY_DISMISS'));
  const gate = packet(desk, { type: 'SUBMIT_ACT1', slip: 'gate', dispatchIds: ['DISP-68', 'DISP-53'] });
  const solve = packet(desk, { type: 'SUBMIT_ACT1', slip: 'wax', dispatchIds: ['DISP-41', 'DISP-53'] });
  assert.equal((await submit(host, live, 'host', solve)).status, 403);
  const forged = { ...solve, action: { ...solve.action, playerId: 'p2' } };
  assert.equal((await submit(host, live, 'p1', forged)).status, 400);
  assert.equal((await submit(host, live, 'p1', solve)).status, 400, 'A Gate clerk cannot file Wax');
  const filed = await submit(host, live, 'p1', gate);
  assert.equal(filed.value.state.game.reports.gate, 'p1');
  assert.equal(filed.value.state.game.phase, 'ACT_1_ONBOARDING');
  assert.doesNotMatch(JSON.stringify(filed.value.state.game), /DISP-53/);
  const answer = await submit(host, live, 'p2', solve); // same starting revision as Gate
  assert.equal(answer.status, 200);
  assert.equal(answer.value.feedback.ok, true);
  const pushed = await phone(answer.value.revision);
  assert.equal(pushed.phase, 'ACT_2_DOSSIER');
  assert.equal(pushed.act1PinnedBy, 'Ada & Grace');
  assert.equal(pushed.storySlide.deckId, 'LEDGERS');
  const duringStory = await submit(host, live, 'p2', solve);
  assert.equal(duringStory.status, 200);
  assert.equal(duringStory.value.revision, answer.value.revision);
  assert.deepEqual(duringStory.value.feedback, answer.value.feedback);
  const pages = await act('host', answer.value, hostCommand('STORY_DISMISS'));
  assert.equal(pages.revision, answer.value.revision + 1);
  assert.equal((await phone(pages.revision)).storySlide, null);
  const claim = await act('p2', pages, { type: 'CLAIM_TRAY', tray: 'B' });
  const delayed = packet(claim, { type: 'RELEASE_TRAY', tray: 'B' });

  await close();
  resumed = await startFixtureServer({ databasePath });
  const oldReport = await submit(resumed, live, 'p1', gate);
  assert.equal(oldReport.status, 200);
  assert.equal(oldReport.value.revision, claim.revision);
  assert.equal(oldReport.value.feedback, undefined, 'A late Gate retry cannot announce a dispatch over the ledgers');
  const replay = await submit(resumed, live, 'p2', solve);
  assert.equal(replay.status, 200);
  assert.equal(replay.value.revision, claim.revision);
  assert.equal(replay.value.state.game.trayOwners.B, 'p2');
  assert.equal(replay.value.feedback, undefined, 'A report retry cannot repeat its feedback after the host closes the ledger story');
  const changed = await submit(resumed, live, 'p2', { ...solve, action: { ...solve.action, dispatchIds: ['DISP-14', 'DISP-41'] } });
  assert.equal(changed.value.code, 'action_id_reused');
  const reset = await submit(resumed, live, 'host', packet(replay.value, hostCommand('RESET_ROOM')));
  assert.equal(reset.status, 200);
  assert.notEqual(reset.value.state.matchId, claim.state.matchId);
  const oldWatch = await submit(resumed, live, 'p2', solve);
  assert.equal(oldWatch.status, 200);
  assert.equal(oldWatch.value.revision, reset.value.revision);
  assert.equal(oldWatch.value.feedback, undefined, 'A retry from the last watch cannot play a result in the lobby');
  const restored = await request(resumed, route, { token: live.tokens.p2 });
  assert.equal(restored.value.state.game.phase, 'LOBBY');
  assert.equal(restored.value.state.game.players.p2.name, 'Grace');
  assert.equal(restored.value.state.game.trayOwners.B, null);
  assert.equal((await submit(resumed, live, 'p2', delayed)).value.code, 'stale_match');
});

async function openLedgers(t, databasePath) {
  const desk = await openDesk(t, databasePath);
  await desk.seat('Ada');
  const lobby = await desk.seat('Grace');
  const intro = await desk.act('host', lobby, hostCommand('START_GAME'));
  const packets = await desk.act('host', intro, hostCommand('STORY_DISMISS'));
  const reports = await Promise.all([
    desk.act('p1', packets, { type: 'SUBMIT_ACT1', slip: 'gate', dispatchIds: ['DISP-53', 'DISP-68'] }),
    desk.act('p2', packets, { type: 'SUBMIT_ACT1', slip: 'wax', dispatchIds: ['DISP-41', 'DISP-53'] }),
  ]);
  const story = reports.find(room => room.revision === packets.revision + 2);
  assert.equal(story.state.game.storySlide.deckId, 'LEDGERS');
  const ledgers = await desk.act('host', story, hostCommand('STORY_DISMISS'));
  assert.equal(ledgers.revision, packets.revision + 3);
  assert.equal(ledgers.state.game.phase, 'ACT_2_DOSSIER');
  assert.deepEqual(ledgers.state.game.reports, { gate: 'p1', wax: 'p2' });
  return { ...desk, ledgers };
}

test('Dossier simultaneous ring turns survive LAN retries exactly once on the TV and both phones', async t => {
  const { host, live, act, watch, ledgers } = await openLedgers(t);
  const story = await act('host', ledgers, hostCommand('COURIER_BURST_IN'));
  let room = await act('host', story, hostCommand('STORY_DISMISS'));
  const viewers = ['host', 'p1', 'p2'].map(watch);
  const expectDials = async (revision, expected) => {
    for (const read of viewers) assert.deepEqual((await read(revision)).cipherDials, expected);
  };
  await expectDials(room.revision, [0, 0, 0, 0]);

  // Both phones turn from the same snapshot. Even matching IDs on different
  // seats are distinct, while an exact retry on the original seat is a no-op.
  for (const [a, b, expected] of [
    [[0, -1], [3, 1], [9, 0, 0, 1]],
    [[0, 1], [0, 1], [1, 0, 0, 1]],
  ]) {
    const [left, right] = [a, b].map(([ring, step]) => packet(room, { type: 'TURN_RING', ring, step }));
    right.actionId = left.actionId;
    const turn = () => Promise.all([submit(host, live, 'p1', left), submit(host, live, 'p2', right)]);
    const responses = await turn();
    assert.deepEqual(responses.map(r => r.status), [200, 200]);
    const revision = room.revision + 2;
    assert.deepEqual(responses.map(r => r.value.revision).sort((x, y) => x - y), [revision - 1, revision]);
    await expectDials(revision, expected);
    for (const retry of await turn()) {
      assert.equal(retry.status, 200);
      assert.equal(retry.value.revision, revision);
      assert.deepEqual(retry.value.state.game.cipherDials, expected);
    }
    const changed = { ...left, action: { ...left.action, step: -left.action.step } };
    assert.equal((await submit(host, live, 'p1', changed)).value.code, 'action_id_reused');
    room = responses.find(r => r.value.revision === revision).value;
  }
  const paused = await act('host', room, hostCommand('TOGGLE_PAUSE'));
  const delayed = packet(room, { type: 'TURN_RING', ring: 2, step: 1 });
  assert.equal((await submit(host, live, 'p1', delayed)).value.code, 'stale_phase');
  await expectDials(paused.revision, [1, 0, 0, 1]);
});

test('Dossier simultaneous claims have one winner and an old owner cannot pin after a takeover', async t => {
  const { host, live, act, ledgers } = await openLedgers(t);
  const phones = ['p1', 'p2'];
  const claim = { type: 'CLAIM_TRAY', tray: 'A' };
  const claims = await Promise.all(phones.map(id => submit(host, live, id, packet(ledgers, claim))));
  assert.deepEqual(claims.map(r => r.status).sort(), [200, 409]);
  const won = claims.findIndex(r => r.status === 200);
  const owner = phones[won], other = phones[1 - won];
  assert.equal(claims[1 - won].value.code, 'stale_revision');
  const claimed = claims[won].value;
  assert.equal(claimed.state.game.trayOwners.A, owner);
  const pin = { type: 'PIN_FINDING', tray: 'A', code: 'F-47', evidence: 4 };
  const takeover = await act(other, claimed, claim);
  const delayed = await submit(host, live, owner, packet(claimed, pin));
  assert.equal(delayed.value.code, 'invalid_action');
  const filed = await act(other, takeover, pin);
  assert.equal(filed.revision, takeover.revision + 1);
  assert.equal(filed.state.game.pinnedFindings.A.pinnedBy, filed.state.game.players[other].name);
});

const clearRoad = ['N0', 'N3', 'N5', 'N8', 'N9'];
const coastRoad = ['N0', 'N3', 'N5', 'N7', 'N9'];
const wellRoad = ['N0', 'N3', 'N6', 'N8', 'N9'];

async function openEscapeMap(t, databasePath) {
  const desk = await openLedgers(t, databasePath);
  let map = desk.ledgers;
  for (const action of ['COURIER_BURST_IN', 'STORY_DISMISS', 'ADVANCE_PHASE', 'STORY_DISMISS']) {
    map = await desk.act('host', map, hostCommand(action));
  }
  assert.equal(map.state.game.phase, 'ACT_3_ESCAPE_MAP');
  return { ...desk, map };
}

for (const [escort, answer, pathNodes] of [
  ['shelter', 'PRJDJ', coastRoad],
  ['cache', '132645', wellRoad],
]) {
  test('Dossier restores the ' + escort + ' route and its receipt after a LAN restart', async t => {
    const dir = await mkdtemp(join(tmpdir(), 'sofa-dossier-route-'));
    const databasePath = join(dir, 'rooms.sqlite');
    const { host, route, live, act, map, close } = await openEscapeMap(t, databasePath);
    let resumed;
    t.after(async () => {
      await resumed?.close();
      await rm(dir, { recursive: true, force: true });
    });
    const assisted = { type: 'SUBMIT_ESCAPE_PATH', pathNodes, escort };
    const missing = await submit(host, live, 'p2', packet(map, assisted));
    assert.equal(missing.status, 400);
    assert.equal(missing.value.code, 'invalid_action');

    const restored = await act('p1', map, { type: 'RESTORE_RECORD', record: escort, answer });
    assert.equal(restored.state.game.archive[escort], 'Ada');
    const unaided = await act('p2', restored, { type: 'SUBMIT_ESCAPE_PATH', pathNodes });
    assert.equal(unaided.feedback.ok, false, 'Restoring the archive alone does not bypass a patrol');
    const wrongRoad = await act('p2', unaided, { ...assisted, pathNodes: clearRoad });
    assert.equal(wrongRoad.feedback.ok, false);
    assert.equal(wrongRoad.state.game.escapeState.pathLocked, false);

    const plotted = await act('p2', wrongRoad, { type: 'PREVIEW_ESCAPE_PATH', pathNodes });
    const direct = { type: 'SUBMIT_ESCAPE_PATH', pathNodes: clearRoad };
    const delayed = await submit(host, live, 'p1', packet(wrongRoad, direct));
    assert.equal(delayed.value.code, 'stale_revision');
    const conflicting = await submit(host, live, 'p1', packet(plotted, direct));
    assert.equal(conflicting.value.code, 'invalid_action', 'Refreshing the revision cannot replace a plotted leg');

    // An unrelated action can advance the revision while the same road is still plotted.
    const order = packet(plotted, assisted);
    const seal = await act('p1', plotted, { type: 'SUBMIT_GIFT_SEAL', gold: 34, frankincense: 13, myrrh: 26 });
    const locked = await submit(host, live, 'p2', order);
    assert.equal(locked.status, 200);
    assert.equal(locked.value.revision, seal.revision + 1);
    assert.equal(locked.value.feedback.ok, true);
    const escape = locked.value.state.game.escapeState;
    assert.equal(escape.giftSealLocked, true);
    assert.equal(escape.pathLocked, true);
    assert.deepEqual(escape.pathNodes, pathNodes);
    assert.equal(escape.escort, escort);
    assert.equal(escape.navigator, 'Grace');

    await close();
    resumed = await startFixtureServer({ databasePath });
    const recovered = await request(resumed, route, { token: live.tokens.host });
    assert.deepEqual(recovered.value.state.game.escapeState, escape);
    assert.equal(recovered.value.feedback, undefined);
    const retry = await submit(resumed, live, 'p2', order);
    assert.equal(retry.status, 200);
    assert.equal(retry.value.revision, locked.value.revision);
    assert.deepEqual(retry.value.feedback, locked.value.feedback);
    // Same ID and same road. Dropping the escort still changes the order.
    const changed = { ...order, action: { ...order.action } };
    delete changed.action.escort;
    assert.equal((await submit(resumed, live, 'p2', changed)).value.code, 'action_id_reused');
  });
}

test('Dossier accepts only one simultaneous direct or escorted route and broadcasts that choice', async t => {
  const { host, live, act, watch, map } = await openEscapeMap(t);
  const ready = await act('p2', map, { type: 'RESTORE_RECORD', record: 'shelter', answer: 'PRJDJ' });
  const viewers = ['host', 'p1', 'p2'].map(watch);
  for (const read of viewers) assert.equal((await read(ready.revision)).escapeState.pathLocked, false);
  const orders = [
    packet(ready, { type: 'SUBMIT_ESCAPE_PATH', pathNodes: clearRoad }),
    packet(ready, { type: 'SUBMIT_ESCAPE_PATH', pathNodes: coastRoad, escort: 'shelter' }),
  ];
  const race = () => Promise.all(orders.map((order, i) => submit(host, live, 'p' + (i + 1), order)));
  const responses = await race();
  assert.deepEqual(responses.map(r => r.status).sort(), [200, 409]);
  const winner = responses.findIndex(r => r.status === 200);
  const { action } = orders[winner];
  const locked = responses[winner].value;
  assert.equal(locked.revision, ready.revision + 1);
  assert.equal(locked.feedback.ok, true);
  assert.equal(responses[1 - winner].value.code, 'stale_revision');
  for (const read of viewers) {
    const { escapeState } = await read(locked.revision);
    assert.equal(escapeState.pathLocked, true);
    assert.deepEqual(escapeState.pathNodes, action.pathNodes);
    assert.deepEqual(escapeState.previewPathNodes, action.pathNodes);
    assert.equal(escapeState.escort, action.escort);
    assert.equal(escapeState.navigator, winner === 0 ? 'Ada' : 'Grace');
  }
  const retries = await race();
  assert.equal(retries[winner].value.revision, locked.revision);
  assert.deepEqual(retries[winner].value.feedback, locked.feedback);
  assert.equal(retries[1 - winner].value.code, 'stale_revision');
});

test('A signed sighting survives a LAN restart and both holders leaving, while private pages stay apart', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'sofa-sighting-'));
  const databasePath = join(dir, 'rooms.sqlite');
  let elapsed = 0;
  const leaseNow = () => elapsed;
  const { live, route, seat, act, close, initial } = await openDesk(t, databasePath, leaseNow);
  let resumed;
  t.after(async () => {
    await resumed?.close();
    await rm(dir, { recursive: true, force: true });
  });
  let room = await act('host', initial, hostCommand('TOGGLE_TABLE'));
  for (const name of ['Ada', 'Ruth', 'Jo', 'Mina', 'Eli']) room = await seat(name);
  for (const action of ['START_GAME', 'STORY_DISMISS', 'ADVANCE_PHASE', 'STORY_DISMISS']) {
    room = await act('host', room, hostCommand(action));
  }
  const ref = id => ({ id, gen: room.state.game.table.items[id].gen });
  const take = (actor, id, slot) => ({
    type: 'TABLE_TAKE', ref: ref(id), destSlotRev: room.state.game.table.slots[actor][slot],
  });
  for (const [actor, id, slot] of [
    ['p1', 'chart', 'clue'], ['p2', 'astrolabe', 'tool'], ['p3', 'manifest', 'clue'],
    ['p4', 'scales', 'tool'], ['p5', 'census', 'clue'],
  ]) {
    room = await act(actor, room, take(actor, id, slot));
    const { book, scales } = room.state.game.material;
    if (id === 'manifest') {
      assert.equal(scales, undefined);
      assert.ok(book.chests.length && book.chests.every(row => row.seal && !row.gross));
    } else if (id === 'scales') {
      assert.deepEqual(scales.find(row => row.id === 'CHEST-5'), { id: 'CHEST-5', gross: 19 });
      assert.ok(book.chests.every(row => !row.seal && !row.gross));
    }
  }
  const mason = () => room.state.game.material.book.census.find(row => row.folio === 'F-24');
  assert.equal(mason().trade, '');
  room = await act('p5', room, { type: 'TABLE_CENSUS', folio: 'F-24' });
  assert.equal(mason().trade, 'Stonemason');
  const hands = [ref('astrolabe')];
  room = await act('p2', room, { type: 'SET_ASTROLABE_ROTATION', rotationDeg: 75, hands });
  room = await act('p2', room, { type: 'TABLE_READING', tray: 'B', evidence: 105, hands });
  room = await act('p2', room, { type: 'SET_ASTROLABE_ROTATION', rotationDeg: 60, hands });

  await close();
  resumed = await startFixtureServer({ databasePath, leaseNow });
  const read = async () => (await request(resumed, route, { token: live.tokens.p5 })).value;
  assert.equal((await read()).revision, room.revision);
  elapsed += 31_000;
  room = await read();
  assert.equal(room.state.game.table.items.astrolabe.owner, null);
  assert.deepEqual(room.state.game.tableWork.readings, [{ tray: 'B', evidence: 105, by: 'Ruth' }]);
  const claimed = await submit(resumed, live, 'p5', packet(room, take('p5', 'chart', 'clue')));
  assert.equal(claimed.status, 200, claimed.value.error);
  room = claimed.value;
  const result = await submit(resumed, live, 'p5', packet(room, {
    type: 'PIN_FINDING', tray: 'B', code: 'B-31', evidence: 105, hands: [ref('chart')],
  }));
  assert.equal(result.status, 200, result.value.error);
  const finding = result.value.state.game.pinnedFindings.B;
  assert.equal(finding.readBy, 'Ruth');
  assert.equal(finding.pinnedBy, 'Eli');
});
