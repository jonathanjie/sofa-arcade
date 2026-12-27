import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { getPartyGame } from '../../games/party/registry.mjs';
import { CREDENTIAL, MAX_PLAYERS, PARTY_LIMITS, exactFields, takeBudget, validSequence } from '../realtime/party/protocol.mjs';
import { deserialize, serialize } from 'node:v8';
import { admitLatecomers, canResume, isActive, remainingMs, shiftRound, startRound, tickRound } from '../realtime/party/round.mjs';

export const PARTY_ROOM_LIMITS = Object.freeze({
  rooms: 8,
  joinsPerRoom: 256,
  seatHoldMs: 30_000,
  // Closing the TV or the app for the evening keeps the room.
  idleRoomMs: 12 * 60 * 60_000,
  saveMs: 2_000,
  restoredSeatHoldMs: 10 * 60_000,
  regroupMs: 15_000,
  nameLength: 12,
  bodyBytes: 1024,
  roomsPerPeer: 2,
  seatsPerPeer: 2,
  joinsPerPeer: 16,
});

const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const generateCode = () => Array.from({ length: 6 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join('');
const digest = value => createHash('sha256').update(value).digest();
const retryKey = value => typeof value === 'string' && CREDENTIAL.test(value);
const isLook = value => Number.isInteger(value) && value >= 0 && value < MAX_PLAYERS;
// Only games with a wardrobe carry a style, so other games' small phone packets stay small.
const publicSeat = (seat, game) => ({
  id: seat.id, name: seat.name, look: seat.look, ready: seat.ready, ...(game.isStyle?.(seat.style) ? { style: seat.style } : {}),
});
const fail = (status, code, message) => { throw new PartyError(status, code, message); };

export class PartyError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function cleanName(value) {
  if (typeof value !== 'string') return '';
  return value.normalize('NFC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').trim();
}

function newSeat(id, token, time, extra = {}) {
  return {
    id, tokenHash: digest(token), connection: null, expiresAt: time + PARTY_ROOM_LIMITS.seatHoldMs,
    ready: false, nextError: time, inputBudget: { at: time, tokens: PARTY_LIMITS.inputBurst },
    messageBudget: { at: time, tokens: PARTY_LIMITS.messageBurst }, ...extra,
    clockBudget: { at: time, tokens: PARTY_LIMITS.clockBurst },
  };
}

/** Saved rooms use this shape. A room saved by a different version is left behind. */
const SAVE_VERSION = 1;

/**
 * Party authority. Rooms run in memory. With a `store`, each room is also saved so it outlives a restart.
 * Saved rooms hold digests of the credentials, never the credentials.
 */
export function createPartyRooms({ now, wallClock = Date.now, store = null, resolveGame = getPartyGame, seed = () => randomBytes(16).toString('hex'), onRoomCountChange = () => {} }) {
  const rooms = new Map();
  const createReceipts = new Map();
  const secret = randomBytes(32);
  let closed = false;
  // Derive retry tokens so the store only keeps digests and cannot broadcast a bearer.
  const tokenFor = (purpose, room, key) => createHmac('sha256', secret)
    .update(`${purpose}:${room.nonce}:${key}`).digest('base64url');

  function saveRoom(room, time) {
    if (!store) return;
    const resumable = canResume(room) && room.activeRound;
    const { code, nonce, initialGameId, createKey, creatorPeer, nextPlayer, round, gameRound, previousResults, mode } = room;
    const seat = ({ id, tokenHash, name, look, style, joinLook, ready, retryKey, peer }) => (
      { id, tokenHash, name, look, style, joinLook, ready, retryKey, peer });
    let active = null;
    if (resumable) {
      const { roster, players, state, startsAt, endsAt, results, departures } = room.activeRound;
      active = { resumeVersion: room.game.resumeVersion, roster, players, state, results, departures, startsIn: startsAt - time, endsIn: endsAt - time };
    }
    const record = serialize({
      version: SAVE_VERSION, code, nonce, initialGameId, createKey, creatorPeer, nextPlayer, round, gameRound, previousResults, mode,
      gameId: room.game.id, phase: resumable ? room.phase : 'lobby', active,
      host: seat(room.host), seats: [...room.seats.values()].map(seat), revoked: room.revoked,
    });
    room.savedAt = time;
    // An idle lobby has nothing new to write.
    if (room.saved?.equals(record)) return;
    room.saved = record;
    store.save(code, record, wallClock());
  }

  function restoreRoom(record, time) {
    const saved = deserialize(record);
    const game = saved.version === SAVE_VERSION && resolveGame(saved.gameId);
    if (!game) return null;
    const { host, seats, active, phase, ...rest } = saved;
    const seat = value => ({ ...newSeat(value.id, '', time), ...value, tokenHash: Buffer.from(value.tokenHash) });
    const room = {
      ...rest, game, host: seat(host), seats: new Map(seats.map(value => [value.id, seat(value)])),
      peerJoins: new Map(), notice: null, touchedAt: time, phase: 'lobby', activeRound: null,
    };
    for (const player of room.seats.values()) player.expiresAt = time + PARTY_ROOM_LIMITS.restoredSeatHoldMs;
    if (active && active.resumeVersion === game.resumeVersion) {
      room.activeRound = {
        roster: active.roster, players: active.players, state: active.state, results: active.results,
        inputs: [], departures: active.departures ?? [], previousAt: time, remainder: 0, startsAt: time + active.startsIn, endsAt: time + active.endsIn,
      };
      room.phase = phase;
      // Wait for the TV, then give the phones a moment to find their way back.
      if (isActive(phase)) room.regroupBy = Infinity;
    }
    // A saved game this build can no longer draw must not take the host down.
    for (const viewer of [room.host, ...room.seats.values()]) project(room, viewer);
    return room;
  }

  /** Long games wait while the TV or every phone is away. */
  function isPaused(room, time) {
    if (!isActive(room.phase) || !canResume(room)) return false;
    if (!room.host.connection) return true;
    const seats = [...room.activeRound.players].map(id => room.seats.get(id));
    // Phones go dark while everyone watches the TV. A press on the TV still counts, and the game moves just far enough to hear it.
    if (!seats.some(seat => seat?.connection)) return !room.activeRound.inputs.some(({ host }) => host);
    if (room.regroupBy === Infinity) room.regroupBy = time + PARTY_ROOM_LIMITS.regroupMs;
    if (room.regroupBy > time && !seats.every(seat => seat?.connection)) return true;
    room.regroupBy = null;
    return false;
  }

  function updatePause(room, time) {
    const paused = isPaused(room, time);
    if (paused) {
      shiftRound(room.activeRound, time - room.activeRound.previousAt);
      room.activeRound.inputs.length = 0;
    } else if (room.paused) {
      for (const seat of room.seats.values()) seat.expiresAt = Math.max(seat.expiresAt, time + PARTY_ROOM_LIMITS.seatHoldMs);
    }
    room.paused = paused;
  }

  function sweepRoom(room, time) {
    if (room.paused) return;
    for (const seat of room.seats.values()) {
      if (!seat.connection && time >= seat.expiresAt) forgetSeat(room, seat, 'expired');
    }
  }

  function endRoom(room) {
    rooms.delete(room.code);
    store?.remove(room.code);
    createReceipts.delete(room.createKey);
    for (const seat of [room.host, ...room.seats.values()]) {
      const connection = seat.connection;
      seat.connection = null;
      connection?.terminate?.(4403);
    }
    room.seats.clear();
    room.revoked.clear();
    room.peerJoins.clear();
    room.activeRound = null;
    onRoomCountChange(rooms.size);
  }

  const isOccupied = room => Boolean(room.host.connection) || [...room.seats.values()].some(seat => seat.connection);

  function sweep(time) {
    for (const room of rooms.values()) {
      sweepRoom(room, time);
      if (!isOccupied(room) && time - room.touchedAt >= PARTY_ROOM_LIMITS.idleRoomMs) {
        endRoom(room);
      }
    }
  }

  function create(body, peer) {
    if (closed) fail(503, 'party_closed', 'The local host is closing.');
    const game = resolveGame(body?.gameId);
    if (!exactFields(body, 'gameId', 'requestId') || !game || !retryKey(body.requestId)) {
      fail(400, 'invalid_create', 'Choose an available party game.');
    }
    const time = now();
    sweep(time);
    const key = digest(body.requestId).toString('hex');
    const previous = createReceipts.get(key);
    if (previous) {
      if (previous.initialGameId !== game.id) fail(409, 'retry_mismatch', 'This request has already been used.');
      return { code: previous.code, token: tokenFor('host', previous, key) };
    }
    if (peer && [...rooms.values()].filter(room => room.creatorPeer === peer).length >= PARTY_ROOM_LIMITS.roomsPerPeer) {
      fail(429, 'party_peer_capacity', 'This device has too many open parties.');
    }
    if (rooms.size >= PARTY_ROOM_LIMITS.rooms) {
      // Make space by closing the room that has been empty the longest.
      const [empty] = [...rooms.values()].filter(room => !isOccupied(room)).sort((a, b) => a.touchedAt - b.touchedAt);
      if (empty && time - empty.touchedAt >= PARTY_ROOM_LIMITS.seatHoldMs) endRoom(empty);
    }
    if (rooms.size >= PARTY_ROOM_LIMITS.rooms) fail(503, 'party_capacity', 'The host has too many open parties.');
    let code;
    do { code = generateCode(); } while (rooms.has(code));
    const room = {
      code, game, nonce: randomBytes(16).toString('hex'), initialGameId: game.id, createKey: key, creatorPeer: peer,
      seats: new Map(), revoked: new Set(), peerJoins: new Map(),
      nextPlayer: 1, phase: 'lobby', round: 0, activeRound: null, notice: null, touchedAt: time,
      gameRound: 0, previousResults: [], mode: game.defaultMode ?? null,
    };
    const token = tokenFor('host', room, key);
    room.host = newSeat('host', token, time);
    createReceipts.set(key, room);
    rooms.set(code, room);
    onRoomCountChange(rooms.size);
    saveRoom(room, time);
    return { code, token };
  }

  function find(code) {
    const time = now();
    sweep(time);
    return rooms.get(code);
  }

  function authorize(room, token) {
    if (!room || rooms.get(room.code) !== room || typeof token !== 'string' || !CREDENTIAL.test(token)) return null;
    sweepRoom(room, now());
    const hash = digest(token);
    for (const seat of [room.host, ...room.seats.values()]) {
      if (timingSafeEqual(hash, seat.tokenHash)) return seat;
    }
    return null;
  }

  function join(room, body, peer) {
    if (rooms.get(room.code) !== room) fail(404, 'party_not_found', 'That party is not available.');
    const name = cleanName(body?.name);
    if (!exactFields(body, 'name', 'look', 'requestId') || !name || [...name].length > PARTY_ROOM_LIMITS.nameLength
      || !isLook(body.look) || !retryKey(body.requestId)) {
      fail(400, 'invalid_join', 'Enter a name up to 12 characters and choose a look.');
    }
    const time = now();
    sweepRoom(room, time);
    const key = digest(body.requestId).toString('hex');
    const token = tokenFor('player', room, key);
    const previous = authorize(room, token);
    if (previous) {
      if (previous.name !== name || previous.joinLook !== body.look) fail(409, 'retry_mismatch', 'This request has already been used.');
      return { code: room.code, token, playerId: previous.id };
    }
    // Keep bounded tombstones so a kicked or expired join cannot revive by replay.
    if (room.revoked.has(key)) fail(410, 'seat_lost', 'That seat has expired. Join again.');
    const previousJoins = room.peerJoins.get(peer) ?? 0;
    if (peer && (previousJoins >= PARTY_ROOM_LIMITS.joinsPerPeer
      || [...room.seats.values()].filter(seat => seat.peer === peer).length >= PARTY_ROOM_LIMITS.seatsPerPeer)) {
      fail(429, 'party_peer_capacity', 'This device has reached its seat limit for this party.');
    }
    if (room.nextPlayer > PARTY_ROOM_LIMITS.joinsPerRoom) fail(409, 'party_retired', 'Start a new party for more guests.');
    if (room.seats.size >= MAX_PLAYERS) fail(409, 'party_full', 'This party is full.');
    // Some wardrobes hide the badge picker. Resolve simultaneous requests
    // here, retaining the requested badge for an identical HTTP retry.
    const taken = new Set([...room.seats.values()].map(seat => seat.look));
    let look = body.look;
    if (taken.has(look)) {
      if (!room.game.autoLook) fail(409, 'look_taken', 'That look is taken. Choose another.');
      look = 0;
      while (taken.has(look)) look++;
    }
    const id = `p${room.nextPlayer++}`;
    room.seats.set(id, newSeat(id, token, time, { name, look, joinLook: body.look, retryKey: key, peer }));
    if (peer) room.peerJoins.set(peer, previousJoins + 1);
    room.touchedAt = time;
    saveRoom(room, time);
    return { code: room.code, token, playerId: id };
  }

  function forgetSeat(room, seat, reason) {
    room.revoked.add(seat.retryKey);
    room.seats.delete(seat.id);
    const round = room.activeRound;
    if (isActive(room.phase) && round.players.delete(seat.id)) {
      round.inputs = round.inputs.filter(input => input.playerId !== seat.id);
      round.departures.push({ playerId: seat.id, reason });
    }
    seat.connection?.terminate?.(4403);
  }

  function attach(seat, connection) {
    const old = seat.connection;
    seat.connection = connection;
    old?.terminate?.(4409);
  }

  function detach(seat, connection, room) {
    if (seat.connection !== connection) return;
    seat.connection = null;
    seat.expiresAt = now() + PARTY_ROOM_LIMITS.seatHoldMs;
    if (room) room.touchedAt = now();
  }

  function command(room, seat, message) {
    const time = now();
    room.touchedAt = time;
    if (seat !== room.host) {
      if (exactFields(message, 'type', 'look', 'style') && message.type === 'dress') {
        if (!room.game.isStyle?.(message.style) || !isLook(message.look)) fail(400, 'invalid_style', 'Choose from the wardrobe.');
        if (isActive(room.phase) && room.activeRound.players.has(seat.id)) fail(409, 'round_changed', 'Change clothes between rounds.');
        if ([...room.seats.values()].some(other => other !== seat && other.look === message.look)) {
          fail(409, 'look_taken', 'Someone just took that colour. Choose another.');
        }
        seat.look = message.look;
        seat.style = message.style;
        return;
      }
      if (!exactFields(message, 'type', 'value') || message.type !== 'ready' || typeof message.value !== 'boolean') {
        fail(403, 'forbidden', 'Only the TV can control the party.');
      }
      seat.ready = message.value;
      return;
    }
    if (message?.type === 'end' && exactFields(message, 'type')) {
      endRoom(room);
      return;
    }
    if (message?.type === 'kick' && exactFields(message, 'type', 'playerId')
      && typeof message.playerId === 'string' && /^p[1-9][0-9]{0,2}$/.test(message.playerId)) {
      const player = room.seats.get(message.playerId);
      if (player) forgetSeat(room, player, 'kicked');
      return;
    }
    const starting = message?.type === 'start' && exactFields(message, 'type', 'round');
    const selecting = message?.type === 'select' && exactFields(message, 'type', 'round', 'gameId');
    const settingMode = message?.type === 'mode' && exactFields(message, 'type', 'round', 'mode') && typeof message.mode === 'string';
    if ((!starting && !selecting && !settingMode) || !validSequence(message.round)) fail(400, 'invalid_command', 'That party command is invalid.');
    if (message.round !== room.round || isActive(room.phase)) fail(409, 'round_changed', 'Wait for the current round to finish.');
    if (starting) {
      if (!startRound(room, time, seed())) fail(409, 'not_enough_ready', 'Wait for more players to get ready.');
    } else if (settingMode) {
      if (!Array.isArray(room.game.modes) || !room.game.modes.some(entry => entry.id === message.mode)) {
        fail(400, 'invalid_mode', 'Choose an available mode.');
      }
      room.mode = message.mode;
      room.notice = null;
    } else {
      const game = resolveGame(message.gameId);
      if (!game) fail(400, 'invalid_game', 'Choose an available party game.');
      // Wardrobes use different style codes. Keep compatible outfits
      // across games that share one (and through games without a wardrobe).
      if (game.isStyle) {
        for (const seat of room.seats.values()) {
          if (!game.isStyle(seat.style)) delete seat.style;
        }
      }
      room.game = game;
      room.mode = game.defaultMode ?? null;
      room.gameRound = 0;
      room.previousResults = [];
      room.activeRound = null;
      room.phase = 'lobby';
      room.notice = null;
    }
  }

  function acceptInput(room, seat, message, connection) {
    const time = now();
    if (seat.connection !== connection) return false;
    // Phones play. The TV only has a say in games that give it something to do, and through a reader of its own.
    const fromTv = seat === room.host;
    if (fromTv && !room.game.normalizeHostInput) return false;
    if (!takeBudget(seat.inputBudget, time, PARTY_LIMITS.inputsPerSecond, PARTY_LIMITS.inputBurst)) return false;
    if (!exactFields(message, 'type', 'round', 'seq', 'input') || message.type !== 'input' || !validSequence(message.seq)
      || message.seq <= connection.lastSeq || room.phase !== 'playing'
      || message.round !== room.round || time >= room.activeRound.endsAt
      || (!fromTv && (!room.activeRound.players.has(seat.id) || !room.seats.has(seat.id)))) return false;
    const input = fromTv ? room.game.normalizeHostInput(message.input) : room.game.normalizeInput(message.input);
    if (input == null) return false;
    if (room.activeRound.inputs.length >= PARTY_LIMITS.queuedInputs) return false;
    connection.lastSeq = message.seq;
    room.activeRound.inputs.push({ ...(fromTv ? { host: true, playerId: null } : { playerId: seat.id }), input, receivedMs: time - room.activeRound.startsAt });
    return true;
  }

  function project(room, seat) {
    const round = room.activeRound;
    const time = now();
    const common = {
      phase: room.phase, round: room.round, ms: Math.ceil(remainingMs(room, time)), notice: room.notice, gameId: room.game.id,
      ...(room.paused ? { paused: true } : {}),
    };
    if (seat === room.host) {
      const players = [...room.seats.values()].map(player => ({ ...publicSeat(player, room.game), connected: Boolean(player.connection) }));
      return {
        ...common, players, minPlayers: room.game.minPlayers,
        mode: room.mode ?? null,
        modes: room.game.modes?.map(({ id, label, hint }) => ({ id, label, ...(hint ? { hint } : {}) })) ?? [],
        roster: round?.roster ?? [],
        scene: round ? room.game.projectForTv(round.state) : null,
        results: round?.results ?? [],
      };
    }
    const waiting = isActive(room.phase) && !round.players.has(seat.id);
    const inRound = round?.players.has(seat.id);
    return {
      ...common, self: publicSeat(seat, room.game), waiting,
      state: inRound ? room.game.projectForPhone(round.state, seat.id, {
        now: time,
        // Use the wall-clock position of the last applied tick, including after catch-up drops ticks.
        tickAt: room.phase === 'countdown' ? round.startsAt : round.previousAt - round.remainder,
      }) : null,
      place: round?.results.find(entry => entry.playerId === seat.id)?.place ?? null,
    };
  }

  function restore() {
    const time = now();
    for (const { code, record, savedAt } of store?.load() ?? []) {
      let room = null;
      try {
        if (rooms.size < PARTY_ROOM_LIMITS.rooms && wallClock() - savedAt < PARTY_ROOM_LIMITS.idleRoomMs) room = restoreRoom(record, time);
      } catch (error) { console.warn('A saved party could not be reopened.', error?.message); }
      if (room) rooms.set(code, room);
      else store.remove(code);
    }
    onRoomCountChange(rooms.size);
  }

  return {
    restore,
    /** Rooms with their TV on, so a phone can offer them without anyone typing a code. */
    list() {
      sweep(now());
      return [...rooms.values()].map(room => ({ code: room.code, gameId: room.game.id, tv: Boolean(room.host.connection), players: room.seats.size }));
    },
    create, find, join, authorize, attach, detach, command, acceptInput, project,
    lookup: room => ({ code: room.code, gameId: room.game.id, occupiedLooks: [...room.seats.values()].map(seat => seat.look) }),
    tick(time) {
      sweep(time);
      for (const room of rooms.values()) {
        admitLatecomers(room);
        updatePause(room, time);
        if (!room.paused) tickRound(room, time);
        if (time - (room.savedAt ?? -Infinity) >= PARTY_ROOM_LIMITS.saveMs) saveRoom(room, time);
      }
    },
    close() {
      closed = true;
      // Without a store the rooms end here. With one, the TV and phones reconnect to them after the restart.
      for (const room of rooms.values()) {
        if (store) saveRoom(room, now());
        else endRoom(room);
      }
      rooms.clear();
      onRoomCountChange(0);
    },
  };
}
