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

async function openDesk(t, databasePath = ':memory:') {
  const host = await startFixtureServer({ databasePath });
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
    assert.match(playerId, /^p[1-6]$/);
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
  return { host, route, live, seat, act, watch, close };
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
  const solve = packet(desk, { type: 'SUBMIT_ACT1', dispatchId: 'DISP-53' });
  assert.equal((await submit(host, live, 'host', solve)).status, 403);
  const forged = { ...solve, action: { ...solve.action, playerId: 'p2' } };
  assert.equal((await submit(host, live, 'p1', forged)).status, 400);
  const answer = await submit(host, live, 'p1', solve);
  assert.equal(answer.status, 200);
  assert.equal(answer.value.feedback.ok, true);
  const pushed = await phone(answer.value.revision);
  assert.equal(pushed.phase, 'ACT_2_DOSSIER');
  assert.equal(pushed.act1PinnedBy, 'Ada');
  const claim = await act('p2', answer.value, { type: 'CLAIM_TRAY', tray: 'B' });
  const delayed = packet(claim, { type: 'RELEASE_TRAY', tray: 'B' });

  await close();
  resumed = await startFixtureServer({ databasePath });
  const replay = await submit(resumed, live, 'p1', solve);
  assert.equal(replay.status, 200);
  assert.equal(replay.value.revision, claim.revision);
  assert.equal(replay.value.state.game.trayOwners.B, 'p2');
  assert.deepEqual(replay.value.feedback, answer.value.feedback);
  const changed = await submit(resumed, live, 'p1', { ...solve, action: { ...solve.action, dispatchId: 'DISP-14' } });
  assert.equal(changed.value.code, 'action_id_reused');
  const reset = await submit(resumed, live, 'host', packet(replay.value, hostCommand('RESET_ROOM')));
  assert.equal(reset.status, 200);
  assert.notEqual(reset.value.state.matchId, claim.state.matchId);
  const restored = await request(resumed, route, { token: live.tokens.p2 });
  assert.equal(restored.value.state.game.phase, 'LOBBY');
  assert.equal(restored.value.state.game.players.p2.name, 'Grace');
  assert.equal(restored.value.state.game.trayOwners.B, null);
  assert.equal((await submit(resumed, live, 'p2', delayed)).value.code, 'stale_match');
});
