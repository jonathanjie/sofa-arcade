import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { startLanServer } from './lan.mjs';
import { createRoomApi } from './rooms.mjs';

const gameId = 'lease-fixture';
const grants = [{ id: 'clue', gen: 1 }, { id: 'tool', gen: 1 }];
const identity = ({ state }) => ({ matchId: state.matchId, phaseId: state.phaseId });

// Use a tiny group game to exercise the actual room API, SQLite and SSE.
// Both items have saved work, even while they are unclaimed.
function fixtureEngine(limit) {
  return {
    group: true,
    playerIds: Array.from({ length: 16 }, (_, i) => 'p' + (i + 1)),
    seatLimit: state => state.limit,
    create: ({ matchId }) => ({ matchId, phase: 'playing', phaseId: 'd1', limit, players: [], items: [] }),
    join(state, playerId) {
      state.players.push(playerId);
      if (playerId === 'p1') state.items = grants.map(ref => ({ ...ref, playerId, bearing: 73 }));
      return state;
    },
    hasPlayer: (state, id) => state.players.includes(id),
    project: (state, viewer) => viewer.role === 'public' ? {} : state,
    normalizeAction: action => action,
    actionKey: JSON.stringify,
    canRebaseAction: () => false,
    isHostAction: action => action.type === 'PAUSE',
    resetsMatch: () => false,
    apply(state, actor, action) {
      if (action.type === 'PAUSE') {
        state.suspended = !state.suspended;
        state.phaseId = state.suspended ? 'd2' : 'd3';
      } else if (action.type === 'PASS' && state.items[0].playerId === actor) {
        state.items[0].playerId = 'p2';
        state.items[0].gen++;
      } else throw new Error('unexpected action');
      return { state };
    },
    leases: state => state.limit === 6 ? null : {
      suspended: !!state.suspended, grants: state.items.filter(item => item.playerId),
    },
    expireLeases(state, due) {
      for (const { id, gen, playerId } of due) {
        const item = state.items.find(item => item.id === id);
        assert.equal(item.playerId, playerId);
        assert.equal(item.gen, gen);
        item.playerId = null;
        item.gen++;
      }
      return state;
    },
  };
}

async function table(t, { limit = 16, databasePath = ':memory:' } = {}) {
  let host, time = 0, writes = 0;
  const engine = fixtureEngine(limit);
  async function restart() {
    await host?.close();
    const roomApi = createRoomApi({
      local: true, leaseNow: () => time,
      resolveGame: id => id === gameId ? { status: 'local-only' } : null,
      resolveEngine: id => id === gameId ? engine : null,
    });
    host = await startLanServer({ host: '127.0.0.1', port: 0, roomApi, databasePath, heartbeatMs: 120_000,
      onRuntimeTiming({ operation }) { if (operation === 'sqlite.run') writes++; } });
  }
  await restart();
  t.after(() => host.close());
  let route = '/api/rooms';
  async function call(path, token, body, expected = 200) {
    const res = await fetch(host.origin + route + path, {
      method: body ? 'POST' : 'GET',
      headers: { ...(token && { Authorization: 'Bearer ' + token }),
        ...(body && { Origin: host.origin, 'Content-Type': 'application/json' }) },
      ...(body && { body: JSON.stringify(body) }),
    });
    assert.equal(res.status, expected);
    if (res.status === 204) return assert.equal(await res.text(), '');
    return res.json();
  }
  const initial = await call('', null, { gameId }, 201);
  route += '/' + initial.code;
  const tv = initial.hostToken;
  return {
    tv, restart, call, writes: () => writes, at(value) { time = value; },
    read: () => call('', tv),
    seat: (clientId = crypto.randomUUID(), status) => call('/join', null, { name: 'Analyst', clientId }, status),
    renew: (token, room, status = 204, partial = {}) =>
      call('/renew', token, { ...identity(room), grants, ...partial }, status),
    act: (token, room, type, status) => call('/action', token, {
      revision: room.revision, actionId: crypto.randomUUID(), action: { type, ...identity(room) },
    }, status),
    async subscribe() {
      const res = await fetch(host.origin + route + '/events', {
        headers: { Authorization: 'Bearer ' + tv }, signal: AbortSignal.timeout(8000),
      });
      assert.equal(res.status, 200);
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      t.after(() => reader.cancel().catch(() => {}));
      let buffer = '';
      return async function nextRoom() {
        while (!buffer.includes('\n\n')) {
          const { done, value } = await reader.read();
          assert.equal(done, false);
          buffer += value;
        }
        const next = buffer.indexOf('\n\n');
        const event = buffer.slice(0, next);
        buffer = buffer.slice(next + 2);
        if (event.startsWith(':') && !event.includes('\n')) return nextRoom();
        assert.match(event, /^event: room\ndata: /);
        return JSON.parse(event.split('\ndata: ')[1]);
      };
    },
  };
}

test('seat limit follows the saved game, 16 concurrent scans and a credential rotation keep their own seats', async t => {
  const legacy = await table(t, { limit: 6 });
  await Promise.all(Array.from({ length: 6 }, () => legacy.seat()));
  assert.equal((await legacy.seat(undefined, 409)).code, 'room_full');

  const game = await table(t);
  const ids = Array.from({ length: 16 }, () => crypto.randomUUID());
  const seats = await Promise.all(ids.map(id => game.seat(id)));
  assert.equal(new Set(seats.map(s => s.playerId)).size, 16);
  const p16 = seats.findIndex(s => s.playerId === 'p16');
  assert.equal((await game.seat(ids[p16])).playerId, 'p16');
  assert.equal((await game.seat(undefined, 409)).code, 'room_full');
  const first = seats.findIndex(s => s.playerId === 'p1');
  const rotated = await game.seat(ids[first]);
  await game.renew(seats[first].playerToken, rotated, 403);
  await game.renew(rotated.playerToken, rotated);
});

test('foreground renewal is private, quiet and atomic; expiry pushes one real revision to an idle TV', async t => {
  const game = await table(t);
  const { playerToken: p1 } = await game.seat();
  const room = await game.seat();
  const next = await game.subscribe();
  // Initial subscription and immediate catch-up. Normal heartbeat is two minutes away.
  assert.equal((await next()).revision, room.revision);
  assert.equal((await next()).revision, room.revision);
  const before = game.writes();
  game.at(10_000);
  await game.renew(p1, room);
  game.at(29_999);
  await game.renew(null, room, 401);
  await game.renew(game.tv, room, 403);
  await game.renew(room.playerToken, room, 409);
  await game.renew(p1, room, 409, { matchId: 'different' });
  await game.renew(p1, room, 409, { phaseId: 'd0' });
  await game.renew(p1, room, 400, { playerId: 'p1' });
  await game.renew(p1, room, 400, { grants: [] });
  await game.renew(p1, room, 400, { grants: [grants[0], grants[0]] });
  await game.renew(p1, room, 409, { grants: [grants[0], { id: 'tool', gen: 2 }] });
  game.at(39_999);
  assert.equal((await game.read()).revision, room.revision);
  assert.equal(game.writes(), before);
  game.at(40_000);
  const returned = await next();
  assert.equal(returned.revision, room.revision + 1);
  assert.equal(game.writes(), before + 1);
  assert.deepEqual(returned.state.items, grants.map(({ id }) => ({ id, gen: 2, playerId: null, bearing: 73 })));
  await game.renew(p1, room, 409);
});

test('a transfer gives a fresh lease to its recipient only and a racing stale command cannot revive an expired item', async t => {
  const game = await table(t);
  const { playerToken: p1 } = await game.seat();
  const room = await game.seat();
  game.at(20_000);
  const passed = await game.act(p1, room, 'PASS');
  await game.renew(p1, room, 409);
  const clue = { grants: [{ id: 'clue', gen: 2 }] };
  await game.renew(p1, passed, 409, clue);
  await game.renew(room.playerToken, passed, 204, clue);
  game.at(30_000);
  const changed = await game.read();
  assert.deepEqual(changed.state.items.map(i => i.playerId), ['p2', null]);
  const before = game.writes();
  game.at(50_000);
  await Promise.all([
    game.act(room.playerToken, changed, 'PASS', 409),
    game.renew(room.playerToken, changed, 409, clue),
    game.read(),
  ]);
  const after = await game.read();
  assert.equal(after.revision, changed.revision + 1);
  assert.equal(game.writes(), before + 1);
  assert.equal(after.state.items[0].playerId, null);
});

test('suspension and reopening the same SQLite store give the current holder fresh grace', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'sofa-lease-'));
  const game = await table(t, { databasePath: join(dir, 'rooms.sqlite') });
  t.after(() => rm(dir, { recursive: true, force: true }));
  const room = await game.seat();
  game.at(29_999);
  const paused = await game.act(game.tv, room, 'PAUSE');
  game.at(90_000);
  await game.renew(room.playerToken, paused, 409);
  assert.equal((await game.read()).revision, paused.revision);
  const resumed = await game.act(game.tv, paused, 'PAUSE');
  game.at(119_999);
  assert.equal((await game.read()).revision, resumed.revision);
  await game.restart();
  game.at(180_000);
  assert.equal((await game.read()).revision, resumed.revision);
  game.at(209_999);
  assert.equal((await game.read()).revision, resumed.revision);
  game.at(210_000);
  assert.equal((await game.read()).revision, resumed.revision + 1);
});
