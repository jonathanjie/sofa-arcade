import { PLAYER_IDS } from '../game/engine.mjs';
import { SOFA_GAME_ID, getGame } from '../games/catalog.mjs';
import { getGameEngine } from '../games/registry.mjs';

export const ROOM_TTL_MS = 24 * 60 * 60 * 1000;
// Expired rooms stay readable for this long, so an old phone or TV tab still sees
// "This room has expired" (410) instead of "not found" (404). After that, room
// creation deletes them so the database does not grow without limit.
export const EXPIRED_ROOM_RETENTION_MS = 24 * 60 * 60 * 1000;
export const MAX_BODY_BYTES = 12 * 1024;
const HEARTBEAT_INTERVAL_MS = 10_000;
const CONNECTED_WINDOW_MS = 30_000;
const LEASE_MS = 30_000;
const CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
const CODE_PATTERN = /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$/;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{24,128}$/;
const ACTION_ID_PATTERN = /^[A-Za-z0-9_-]{8,128}$/;
const MAX_ACTION_ATTEMPTS = 4;
const encoder = new TextEncoder();

class ApiError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function json(value, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(value), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, private',
      'X-Content-Type-Options': 'nosniff',
      ...extraHeaders,
    },
  });
}

function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

function randomCode() {
  let code = '';
  const ceiling = 256 - (256 % CODE_ALPHABET.length);
  while (code.length < 6) {
    const bytes = crypto.getRandomValues(new Uint8Array(12));
    for (const byte of bytes) {
      if (byte < ceiling) code += CODE_ALPHABET[byte % CODE_ALPHABET.length];
      if (code.length === 6) break;
    }
  }
  return code;
}

async function sha256(value) {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value));
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

function sameHash(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string' || left.length !== right.length) return false;
  let difference = 0;
  for (let i = 0; i < left.length; i++) difference |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return difference === 0;
}

async function readBody(request) {
  const declaredLength = Number(request.headers.get('content-length'));
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    throw new ApiError(413, 'That request is too large. Please try a single action.', 'body_too_large');
  }
  if (!request.body) return {};
  const reader = request.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0;
  let text = '';
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY_BYTES) {
        await reader.cancel();
        throw new ApiError(413, 'That request is too large. Please try a single action.', 'body_too_large');
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw new ApiError(400, 'The request could not be read. Please try again.', 'invalid_json');
  }
  if (!text.trim()) return {};
  let parsed;
  try { parsed = JSON.parse(text); } catch {
    throw new ApiError(400, 'The request must contain valid JSON.', 'invalid_json');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new ApiError(400, 'The request must be a JSON object.', 'invalid_json');
  }
  return parsed;
}

function checkOrigin(request) {
  const origin = request.headers.get('origin');
  if (origin !== null && origin !== new URL(request.url).origin) {
    throw new ApiError(403, 'Open your controller from the Sofa Arcade game page.', 'origin_rejected');
  }
}

async function loadRoom(db, code, { optional = false } = {}) {
  const row = await db.prepare(
    'SELECT code, revision, data, created_at, updated_at, expires_at, jon_seen, lydia_seen FROM sofa_rooms WHERE code = ?',
  ).bind(code).first();
  if (!row && optional) return null;
  if (!row) throw new ApiError(404, 'That room could not be found. Check the six-character code.', 'room_not_found');
  if (row.expires_at <= Date.now()) throw new ApiError(410, 'This room has expired. Start a new game on the TV.', 'room_expired');
  return { ...row, data: JSON.parse(row.data) };
}

/**
 * Creates an isolated authority for a registered engine set. The same handler must
 * serve HTTP and each authenticated SSE subscriber; never cache a shared view.
 * Resolvers are server configuration, never fields supplied by a request.
 */
export function createRoomApi({ resolveGame = getGame, resolveEngine = getGameEngine, realtime = null, local = false,
  leaseNow = () => performance.now() } = {}) {
  if (typeof resolveGame !== 'function' || typeof resolveEngine !== 'function') {
    throw new TypeError('Room engine resolvers must be functions.');
  }

  // Group rooms use the same durable seats and credentials as the original
  // pair. Presence is transient and scoped to this LAN host, never to a URL.
  const groupPresence = new Map();
  function markPresent(seat) {
    const now = Date.now();
    for (const [hash, seen] of groupPresence) {
      if (now - seen >= CONNECTED_WINDOW_MS) groupPresence.delete(hash);
    }
    groupPresence.set(seat.tokenHash, now);
  }

  function adapter(gameId) {
    const engine = resolveEngine(gameId);
    if (!engine) throw new ApiError(409, 'This game is not available yet.', 'game_not_available');
    if (!local && resolveGame(gameId)?.status === 'local-only') {
      throw new ApiError(409, 'Open this game on the local Sofa Arcade host.', 'local_host_required');
    }
    if (engine.realtime === true) {
      if (gameId !== 'gravity-orchard' || !realtime
        || ['startRoom', 'ensureRoom', 'getPublicView'].some(method => typeof realtime[method] !== 'function')) {
        throw new ApiError(409, 'Open this game on the local Sofa Arcade host.', 'local_host_required');
      }
      return { engine, legacy: false, realtime: true };
    }
    // This exact, already-public adapter is the sole compatibility exception. New
    // games cannot silently fall back to returning their complete authority state.
    const legacy = gameId === SOFA_GAME_ID && engine === getGameEngine(SOFA_GAME_ID)
      && typeof engine.project !== 'function';
    const methods = legacy ? ['create', 'apply'] : ['create', 'apply', 'normalizeAction', 'actionKey', 'project', 'canRebaseAction'];
    const group = engine.group === true;
    if (group) methods.push('join', 'hasPlayer', 'isHostAction', 'resetsMatch');
    if (group && engine.leases) methods.push('leases', 'expireLeases');
    const ids = engine.playerIds;
    const validSeats = Array.isArray(ids) && (group
      ? local && ids.length >= 2 && ids.length <= 16 && new Set(ids).size === ids.length
        && ids.every(id => /^p[1-9][0-9]?$/.test(id))
      : ids.length === PLAYER_IDS.length && PLAYER_IDS.every(id => ids.includes(id)));
    if (!validSeats || methods.some(method => typeof engine[method] !== 'function')) {
      throw new ApiError(503, 'This game is not ready for private room play.', 'invalid_engine');
    }
    return { engine, legacy, group };
  }

  function envelope(room, viewer, now = Date.now()) {
    const gameId = room.data.gameId || SOFA_GAME_ID;
    const players = Object.fromEntries(Object.entries(room.data.seats).map(([id, seat]) => {
      const lastSeen = PLAYER_IDS.includes(id) ? Number(room[`${id}_seen`]) || 0
        : groupPresence.get(seat?.tokenHash) || 0;
      return [id, { joined: !!seat, connected: !!seat && lastSeen > 0 && now - lastSeen < CONNECTED_WINDOW_MS, lastSeen }];
    }));
    let state = null;
    if (room.data.state !== null) {
      const { engine, legacy, realtime: isRealtime } = adapter(gameId);
      const fullState = structuredClone(room.data.state);
      const projected = isRealtime ? realtime.getPublicView(room.code, { role: viewer.role, playerId: viewer.playerId || null })
        : legacy ? fullState : engine.project(fullState, Object.freeze({ ...viewer }), players);
      if (!projected || typeof projected !== 'object' || Array.isArray(projected)) {
        if (isRealtime) throw new ApiError(503, 'The local harvest is recovering. Reconnect to the host.', 'realtime_unavailable');
        throw new Error('Invalid game projection.');
      }
      // Return JSON data only, with no aliases to authority or another viewer.
      state = JSON.parse(JSON.stringify(projected));
    }
    return {
      code: room.code,
      gameId,
      revision: room.revision,
      phase: gameId === 'gravity-orchard' && state ? (state.phase === 'finished' ? 'finished' : 'playing') : room.data.phase,
      state,
      players,
      expiresAt: room.expires_at,
    };
  }

  async function authenticate(request, room) {
    const header = request.headers.get('authorization');
    if (!header) return { role: 'public' };
    const match = /^Bearer ([A-Za-z0-9_-]{24,128})$/.exec(header);
    if (!match) throw new ApiError(403, 'That controller session is no longer valid. Rejoin the room.', 'invalid_token');
    const hash = await sha256(match[1]);
    const hostMatches = sameHash(hash, room.data.hostHash);
    let playerId;
    for (const [id, seat] of Object.entries(room.data.seats)) {
      if (sameHash(hash, seat?.tokenHash)) playerId = id;
    }
    if (hostMatches) return { role: 'host' };
    if (playerId) return { role: 'player', playerId };
    throw new ApiError(403, 'That controller session is no longer valid. Rejoin the room.', 'invalid_token');
  }

  function requireHost(auth) {
    if (auth.role === 'public') throw new ApiError(401, 'Open the TV host screen to do that.', 'host_required');
    if (auth.role !== 'host') throw new ApiError(403, 'Only the TV host can start or restart the game.', 'host_required');
  }

  function requirePlayer(auth) {
    if (auth.role === 'public') throw new ApiError(401, 'Join the room on your phone first.', 'player_required');
    if (auth.role !== 'player') throw new ApiError(403, 'Use your phone controller to take a turn.', 'player_required');
  }

  // Ownership is durable game state. Only the short foreground deadlines live
  // on this LAN host. SSE pushes and ordinary presence never renew a grant.
  const leaseRooms = new Map();
  const leaseWrites = new Map();
  function leaseEngine(room) {
    const engine = local && resolveEngine(room.data.gameId || SOFA_GAME_ID);
    return engine?.group && engine.leases ? engine : null;
  }

  // Keep quiet writes, ordinary commands and expiry in order for a leased
  // room. SQLite's revision check remains the authority for game changes.
  async function inLeaseOrder(code, task) {
    const prior = leaseWrites.get(code);
    const pending = (prior ?? Promise.resolve()).then(() => task(!!prior));
    const tail = pending.catch(() => {});
    leaseWrites.set(code, tail);
    try { return await pending; }
    finally { if (leaseWrites.get(code) === tail) leaseWrites.delete(code); }
  }

  function leaseRecord(room, engine) {
    const state = room.data.state;
    const active = engine.leases(state);
    const previous = leaseRooms.get(room.code);
    const deadlines = new Map();
    // After restart or a suspended interval, every holder gets fresh grace.
    // Ordinary unrelated revisions preserve the existing deadlines.
    if (active && !active.suspended) {
      const fresh = leaseNow() + LEASE_MS;
      for (const { id, gen, playerId } of active.grants) {
        const old = previous?.matchId === state.matchId ? previous.deadlines.get(id) : null;
        const until = old?.gen === gen && old.playerId === playerId ? old.until : fresh;
        deadlines.set(id, { gen, playerId, until });
      }
    }
    return { enabled: !!active, deadlines, matchId: state.matchId, revision: room.revision, expiresAt: room.expires_at };
  }

  function dueGrants(record, now) {
    const due = [];
    for (const [id, { gen, playerId, until }] of record.deadlines) {
      if (until <= now) due.push({ id, gen, playerId });
    }
    return due;
  }

  async function releaseDue(room, engine, env) {
    let record = leaseRooms.get(room.code);
    if (record?.revision !== room.revision) {
      record = leaseRecord(room, engine);
      leaseRooms.set(room.code, record);
    }
    const grants = dueGrants(record, leaseNow());
    if (!grants.length) return room;
    const next = structuredClone(room.data);
    const state = engine.expireLeases(next.state, grants, Date.now());
    if (state?.matchId !== record.matchId || state.phaseId !== room.data.state.phaseId || state.phase !== room.data.state.phase) {
      throw new Error('An item return cannot change the match or phase.');
    }
    next.state = state;
    envelope({ ...room, data: next }, { role: 'host' });
    const committed = await commit(env.DB, room, next);
    if (!committed) throw staleRevision();
    env.onRoomChange?.(room.code);
    return committed;
  }

  function renew(room, auth, body) {
    const record = leaseRooms.get(room.code);
    if (!record?.enabled) throw new ApiError(404, 'That game endpoint does not exist.', 'not_found');
    requirePlayer(auth);
    const validId = value => typeof value === 'string' && value.length > 0 && value.length <= 128;
    const { matchId, phaseId, grants } = body;
    if (Object.keys(body).length !== 3 || !validId(matchId) || !validId(phaseId)
        || !Array.isArray(grants) || grants.length < 1 || grants.length > 2
        || grants.some(g => !g || Object.keys(g).length !== 2 || !validId(g.id) || g.id.length > 96
          || !Number.isSafeInteger(g.gen) || g.gen < 0)
        || new Set(grants.map(g => g.id)).size !== grants.length) {
      throw new ApiError(400, 'Choose the items currently in your hand.', 'invalid_grants');
    }
    fenceAction(room, body, false);
    const now = leaseNow();
    // Validate all requested grants before extending either item.
    for (const { id, gen } of grants) {
      const held = record.deadlines.get(id);
      if (!held || held.playerId !== auth.playerId || held.gen !== gen || held.until <= now) {
        throw new ApiError(409, 'Check your hand and the shared table.', 'stale_grant');
      }
    }
    for (const { id } of grants) record.deadlines.get(id).until = now + LEASE_MS;
    return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store, private' } });
  }

  /** Every gameplay mutation is a compare-and-swap. Heartbeats deliberately are not. */
  async function commit(db, room, nextData, seenPlayer = null) {
    const now = Date.now();
    const revision = room.revision + 1;
    const seenColumn = seenPlayer && PLAYER_IDS.includes(seenPlayer) ? `${seenPlayer}_seen` : null;
    const fields = seenColumn ? `revision = ?, data = ?, updated_at = ?, ${seenColumn} = ?` : 'revision = ?, data = ?, updated_at = ?';
    const args = [revision, JSON.stringify(nextData), now];
    if (seenColumn) args.push(now);
    args.push(room.code, room.revision, now);
    // Prepare the adapter's deadlines before writing. Publish them only if
    // the same revision successfully commits.
    const committed = { ...room, data: nextData, revision, updated_at: now, ...(seenColumn ? { [seenColumn]: now } : {}) };
    const engine = leaseEngine(committed);
    const record = engine && leaseRecord(committed, engine);
    const result = await db.prepare(
      `UPDATE sofa_rooms SET ${fields} WHERE code = ? AND revision = ? AND expires_at > ?`,
    ).bind(...args).run();
    if (Number(result.meta?.changes) !== 1) return null;
    if (record) leaseRooms.set(room.code, record);
    return committed;
  }

  async function heartbeat(db, room, playerId) {
    const now = Date.now();
    if (!PLAYER_IDS.includes(playerId)) {
      markPresent(room.data.seats[playerId]);
      return room;
    }
    const column = `${playerId}_seen`; // Only the fixed pair has dedicated SQL columns.
    if (now - (Number(room[column]) || 0) < HEARTBEAT_INTERVAL_MS) return room;
    const result = await db.prepare(
      `UPDATE sofa_rooms SET ${column} = ? WHERE code = ? AND ${column} < ? AND expires_at > ?`,
    ).bind(now, room.code, now - HEARTBEAT_INTERVAL_MS, now).run();
    return Number(result.meta?.changes) === 1 ? { ...room, [column]: now } : room;
  }

  /**
   * Removes rooms whose retention window has ended. Room creation is rare and
   * already writes, so it is a cheap place to clean up without a scheduled job.
   * Cleanup is best effort: a failure must never block a new game.
   */
  async function deleteLongExpiredRooms(db) {
    const cutoff = Date.now() - EXPIRED_ROOM_RETENTION_MS;
    try {
      await db.prepare('DELETE FROM sofa_rooms WHERE expires_at <= ?').bind(cutoff).run();
    } catch {
      // The next room creation tries again.
    }
  }

  async function createRoom(db, body) {
    const gameId = body.gameId === undefined ? SOFA_GAME_ID : body.gameId;
    if (typeof gameId !== 'string' || !resolveGame(gameId)) {
      throw new ApiError(400, 'Choose a game from the collection.', 'invalid_game');
    }
    const selected = adapter(gameId);
    let options;
    if (selected.realtime) {
      options = body.options === undefined ? { mode: 'campaign' } : body.options;
      if (!options || typeof options !== 'object' || Array.isArray(options)
        || Object.keys(options).some(key => key !== 'mode') || !['campaign', 'practice'].includes(options.mode)) {
        throw new ApiError(400, 'Choose a harvest run or practice.', 'invalid_options');
      }
      options = { mode: options.mode };
    }
    await deleteLongExpiredRooms(db);
    const hostToken = randomToken();
    const data = {
      gameId,
      hostHash: await sha256(hostToken),
      seats: Object.fromEntries((selected.group ? selected.engine.playerIds : PLAYER_IDS).map(id => [id, null])),
      phase: 'lobby', state: null, recentActions: [],
      ...(options ? { options } : {}),
    };
    for (let attempt = 0; attempt < 8; attempt++) {
      const code = randomCode();
      if (selected.group) data.state = selected.engine.create({ roomCode: code, matchId: randomToken() });
      const now = Date.now();
      const room = { code, revision: 0, data, created_at: now, updated_at: now, expires_at: now + ROOM_TTL_MS, jon_seen: 0, lydia_seen: 0 };
      try {
        await db.prepare(
          'INSERT INTO sofa_rooms (code, revision, data, created_at, updated_at, expires_at, jon_seen, lydia_seen) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        ).bind(code, 0, JSON.stringify(data), now, now, room.expires_at, 0, 0).run();
        return json({ ...envelope(room, { role: 'host' }), hostToken }, 201);
      } catch (error) {
        if (!/UNIQUE constraint failed.*sofa_rooms\.code/i.test(String(error?.message || error))) throw error;
      }
    }
    throw new ApiError(503, 'The room could not be created. Please try again.', 'room_busy');
  }

  async function joinRoom(db, request, body, initial, initialAuth) {
    const clientHash = await sha256(body.clientId);
    const playerToken = randomToken();
    const tokenHash = await sha256(playerToken);
    // All phones may scan the QR at once. Let each earlier join win
    // one compare-and-swap before reporting contention to the last guest.
    const attempts = Math.max(8, leaseEngine(initial)?.playerIds.length ?? 0);
    for (let attempt = 0; attempt < attempts; attempt++) {
      const room = attempt === 0 ? initial : await loadRoom(db, initial.code);
      const auth = attempt === 0 ? initialAuth : await authenticate(request, room);
      const { group, engine } = adapter(room.data.gameId || SOFA_GAME_ID);
      let playerId = body.playerId;
      if (group) {
        // A retry from the same tab rotates its credential, never consuming a second seat.
        if (playerId !== undefined || typeof body.name !== 'string' || !body.name.trim()
          || body.name.length > 24 || /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(body.name)) {
          throw new ApiError(400, 'Enter a name of up to 24 characters.', 'invalid_player');
        }
        const limit = engine.seatLimit?.(room.data.state) ?? engine.playerIds.length;
        if (!Number.isInteger(limit) || limit < 1 || limit > engine.playerIds.length) {
          throw new ApiError(503, 'This game is not ready for private room play.', 'invalid_engine');
        }
        playerId = engine.playerIds.find(id => sameHash(room.data.seats[id]?.clientHash, clientHash))
          ?? engine.playerIds.slice(0, limit).find(id => !room.data.seats[id]);
        if (!playerId) throw new ApiError(409, 'All seats are taken. Ask the host to free a seat.', 'room_full');
      } else if (!PLAYER_IDS.includes(playerId)) {
        throw new ApiError(400, 'Choose Jon or Lydia.', 'invalid_player');
      }
      const seat = room.data.seats[playerId];
      const ownsSeat = seat && (sameHash(seat.clientHash, clientHash)
        || (auth.role === 'player' && auth.playerId === playerId));
      if (seat && !ownsSeat) {
        throw new ApiError(409, `${playerId === 'jon' ? 'Jon' : 'Lydia'} already has a controller. Use that phone or choose the other player.`, 'seat_taken');
      }
      if (!group && !seat && room.data.phase !== 'lobby') throw new ApiError(409, 'This game has already started.', 'game_started');
      const nextData = structuredClone(room.data);
      nextData.seats[playerId] = { tokenHash, clientHash };
      if (group && !seat) {
        try { nextData.state = engine.join(nextData.state, playerId, body.name.trim(), Date.now()); }
        catch (error) { throw ruleError(error); }
      }
      const viewer = { role: 'player', playerId };
      // Reject a broken projection before rotating a live controller credential.
      envelope({ ...room, data: nextData }, viewer);
      const committed = await commit(db, room, nextData, playerId);
      if (committed) {
        if (group) markPresent(nextData.seats[playerId]);
        return json({ ...envelope(committed, viewer), playerToken, ...(group && { playerId }) });
      }
    }
    throw new ApiError(409, 'Another controller just joined. Please try joining again.', 'room_changed');
  }

  async function startRoom(db, request, code, rematch) {
    for (let attempt = 0; attempt < 4; attempt++) {
      const room = await loadRoom(db, code);
      const auth = await authenticate(request, room);
      requireHost(auth);
      const { engine, legacy, group, realtime: isRealtime } = adapter(room.data.gameId || SOFA_GAME_ID);
      if (group) {
        throw new ApiError(409, 'Use the controls on the TV to start this game.', 'host_control_required');
      }
      if (isRealtime) {
        if (rematch) throw new ApiError(409, 'Use the connected TV to choose a new harvest.', 'realtime_required');
        if (!PLAYER_IDS.every(id => room.data.seats[id])) throw new ApiError(409, 'Both phones need to join before the game can start.', 'players_required');
        try { await realtime.startRoom({ roomCode: code, matchId: randomToken(), seed: `${code}-${randomToken().slice(0, 10)}`, options: room.data.options }); }
        catch { throw new ApiError(503, 'The local harvest could not start. Reconnect to the host.', 'realtime_unavailable'); }
        return json(envelope(await loadRoom(db, code), auth));
      }
      if (!rematch && room.data.phase === 'playing') return json(envelope(room, auth));
      if (rematch && room.data.phase !== 'finished') throw new ApiError(409, 'Finish this game before starting a rematch.', 'game_not_finished');
      if (!rematch && room.data.phase === 'finished') throw new ApiError(409, 'Choose rematch to play another game.', 'game_finished');
      if (!PLAYER_IDS.every(id => room.data.seats[id])) throw new ApiError(409, 'Both phones need to join before the game can start.', 'players_required');
      const nextData = structuredClone(room.data);
      const matchId = randomToken();
      nextData.state = engine.create({ seed: `${code}-${randomToken().slice(0, 10)}`, matchId });
      if (!legacy && (nextData.state?.matchId !== matchId || nextData.state.phase !== 'playing'
          || typeof nextData.state?.phaseId !== 'string' || !nextData.state.phaseId)) {
        throw new Error('The engine did not establish match and phase boundaries.');
      }
      nextData.phase = 'playing';
      // Keep the bounded history across rematches. Older receipts without a
      // request revision cannot prove an exact retry across a match boundary.
      nextData.recentActions = (nextData.recentActions || [])
        .filter(receipt => Number.isSafeInteger(receipt.revision))
        .map(receipt => ({ ...receipt, previousMatch: true }));
      envelope({ ...room, data: nextData }, auth);
      const committed = await commit(db, room, nextData);
      if (committed) return json(envelope(committed, auth));
    }
    throw new ApiError(409, 'The room changed while starting. Please try again.', 'room_changed');
  }

  function validateActionBody(body) {
    if (!Number.isSafeInteger(body.revision) || body.revision < 0) throw new ApiError(400, 'Refresh the board before taking a turn.', 'invalid_revision');
    if (typeof body.actionId !== 'string' || !ACTION_ID_PATTERN.test(body.actionId)) throw new ApiError(400, 'This action needs a fresh controller request. Please try again.', 'invalid_action_id');
    if (!body.action || typeof body.action !== 'object' || Array.isArray(body.action) || typeof body.action.type !== 'string') {
      throw new ApiError(400, 'Choose a valid game action.', 'invalid_action');
    }
  }

  function legacyActionKey(action) {
    if (action.type === 'move') return JSON.stringify({ type: action.type, direction: action.direction });
    if (action.type === 'lure') return JSON.stringify({
      type: action.type, index: action.index,
      ...(Object.hasOwn(action, 'axis') ? { axis: action.axis } : {}),
      ...(Object.hasOwn(action, 'direction') ? { direction: action.direction } : {}),
      // Rules v4 toys can move a pounce to a square instead of choosing a line.
      ...(Object.hasOwn(action, 'row') ? { row: action.row } : {}),
      ...(Object.hasOwn(action, 'col') ? { col: action.col } : {}),
    });
    return JSON.stringify({ type: action.type });
  }

  const RULE_ERRORS = Object.freeze({
    invalid_action: 'Choose a valid action for this game.',
    invalid_choice: 'Choose one of the offered council options.',
    invalid_bid: 'Choose a whole-number bid within your available influence.',
    insufficient_influence: 'That bid exceeds your available influence.',
    already_committed: 'Your vote is already sealed for this council.',
    already_submitted: 'Your vote is already sealed for this council.',
    vote_locked: 'Your vote is already sealed for this council.',
    not_your_turn: 'Wait for your city action.',
    insufficient_coins: 'You do not have enough coins for that action.',
    no_stock: 'That building is no longer available.',
    plot_occupied: 'Choose an empty city plot.',
    festival_used: 'You have already held a Festival this session.',
    stale_match: 'This command belongs to a different match. Refresh the board.',
    stale_phase: 'This command belongs to an earlier phase. Refresh the board.',
    game_finished: 'This match has finished. Wait for a rematch.',
    reserve_full: 'Your reserve is full. Build from it first.',
    insufficient_influence: 'You do not have enough influence for that action.',
    duplicate_design: 'You already have this building in your city.',
    scout_used: 'You have already scouted this session.',
  });

  function ruleError(error) {
    // Even code-bearing engine errors can accidentally contain private details.
    // Only fixed platform text and known codes cross the boundary.
    const code = Object.hasOwn(RULE_ERRORS, error?.code) ? error.code : 'invalid_action';
    return new ApiError(400, RULE_ERRORS[code], code);
  }

  function stableJson(value) {
    if (value === null || typeof value === 'string' || typeof value === 'boolean') return JSON.stringify(value);
    if (typeof value === 'number' && Number.isFinite(value)) return JSON.stringify(value);
    if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`;
    if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
      return `{${Object.keys(value).sort().map(key => `${JSON.stringify(key)}:${stableJson(value[key])}`).join(',')}}`;
    }
    throw new Error('Actions must contain JSON data.');
  }

  function normalizeAction({ engine, legacy }, rawAction) {
    if (legacy) return { action: rawAction, actionKey: legacyActionKey(rawAction) };
    try {
      const action = engine.normalizeAction(structuredClone(rawAction));
      if (!action || typeof action !== 'object' || Array.isArray(action) || typeof action.type !== 'string'
          || typeof action.matchId !== 'string' || !action.matchId
          || typeof action.phaseId !== 'string' || !action.phaseId) throw new Error('Invalid normalized action.');
      const key = engine.actionKey(action);
      if (typeof key !== 'string' || !key || key.length > MAX_BODY_BYTES) throw new Error('Invalid action identity.');
      // Bind the adapter's key to all normalized content, so an omitted key field
      // cannot let changed private choices reuse an already committed action ID.
      const actionKey = JSON.stringify([key, stableJson(action)]);
      return { action: structuredClone(action), actionKey };
    } catch (error) { throw ruleError(error); }
  }

  function fenceAction(room, action, legacy) {
    if (legacy) return;
    if (action.matchId !== room.data.state?.matchId) {
      throw new ApiError(409, RULE_ERRORS.stale_match, 'stale_match');
    }
    if (action.phaseId !== room.data.state?.phaseId) {
      throw new ApiError(409, RULE_ERRORS.stale_phase, 'stale_phase');
    }
  }

  function staleRevision() {
    return new ApiError(409, 'The board has changed. Your controller is catching up; please try your move again.', 'stale_revision');
  }

  function alreadyApplied(room, playerId, body, actionKey) {
    const previous = (room.data.recentActions || []).find(item => item.playerId === playerId && item.actionId === body.actionId);
    if (!previous) return false;
    if (previous.actionKey !== actionKey) throw new ApiError(409, 'That request was already used for a different move. Choose the move again.', 'action_id_reused');
    if (previous.previousMatch && previous.revision !== body.revision) {
      if (body.action.matchId && body.action.matchId !== room.data.state?.matchId) {
        throw new ApiError(409, RULE_ERRORS.stale_match, 'stale_match');
      }
      throw staleRevision();
    }
    return previous;
  }

  function retainRecentActions(actions, actors = PLAYER_IDS) {
    const counts = Object.fromEntries(actors.map(id => [id, 0]));
    return actions.slice().reverse().filter(item => {
      if (!Object.hasOwn(counts, item.playerId)) return false;
      counts[item.playerId]++;
      return counts[item.playerId] <= 64;
    }).reverse();
  }

  async function act(db, request, body, room, initialAuth) {
    // A group host can run the table, but can never submit a player's answer.
    const selected = adapter(room.data.gameId || SOFA_GAME_ID);
    const hostAction = selected.group && initialAuth.role !== 'public' && selected.engine.isHostAction(body.action);
    const requireActor = hostAction ? requireHost : requirePlayer;
    requireActor(initialAuth);
    if (selected.realtime) throw new ApiError(409, 'Use the connected controller for this game.', 'realtime_required');
    const { engine, legacy, group } = selected;
    const { action, actionKey } = normalizeAction(selected, body.action);
    for (let attempt = 0; attempt <= MAX_ACTION_ATTEMPTS; attempt++) {
      const auth = attempt === 0 ? initialAuth : await authenticate(request, room);
      requireActor(auth);
      const actor = hostAction ? 'host' : auth.playerId;
      // A known ID never authorizes a fabricated future revision.
      if (body.revision > room.revision) throw staleRevision();
      // Lost responses, including the match-winning response, acknowledge current
      // projected authority without reapplying or requiring the old phase to exist.
      const receipt = alreadyApplied(room, actor, body, actionKey);
      if (receipt) return json({ ...envelope(room, auth), ...(!receipt.previousMatch && receipt.feedback && { feedback: receipt.feedback }) });
      if (attempt === MAX_ACTION_ATTEMPTS) throw staleRevision();
      if ((!group && room.data.phase !== 'playing') || !room.data.state) {
        throw new ApiError(409, 'Wait for the TV host to start the game.', 'game_not_playing');
      }
      fenceAction(room, action, legacy);
      if (body.revision !== room.revision || attempt > 0) {
        // City turns are never rebased, even if an adapter accidentally opts in.
        let canRebase = false;
        if (group || (!legacy && action.type === 'commitCouncil')) {
          try { canRebase = engine.canRebaseAction(structuredClone(room.data.state), actor, structuredClone(action)) === true; }
          catch (error) { throw ruleError(error); }
        }
        if (!canRebase) throw staleRevision();
      }
      const reset = hostAction && engine.resetsMatch(action);
      const matchId = reset ? randomToken() : room.data.state.matchId;
      let nextState, feedback;
      try {
        const result = engine.apply(structuredClone(room.data.state), actor, structuredClone(action),
          ...(group ? [{ now: Date.now(), matchId }] : []));
        nextState = group ? result.state : result;
        if (group && result.feedback?.playerId === actor) feedback = result.feedback;
      } catch (error) {
        if (legacy) throw new ApiError(400, error instanceof Error ? error.message : 'That move is not available.', 'invalid_action');
        throw ruleError(error);
      }
      if (!nextState || !(['playing', 'finished'].includes(nextState.phase) || (group && nextState.phase === 'lobby'))
          || (!legacy && (nextState.matchId !== matchId || typeof nextState.phaseId !== 'string' || !nextState.phaseId))) {
        throw new Error('The engine returned an invalid transition.');
      }
      const nextData = structuredClone(room.data);
      nextData.state = nextState;
      nextData.phase = nextState.phase;
      let actions = nextData.recentActions ?? [];
      if (group) {
        // Revoke removed seats in the same commit. A replacement player must
        // never inherit an earlier player's submission receipts or feedback.
        for (const id of engine.playerIds) {
          if (nextData.seats[id] && !engine.hasPlayer(nextState, id)) {
            nextData.seats[id] = null;
            actions = actions.filter(item => item.playerId !== id);
          }
        }
        // Keep retry identities across phases. Only feedback from the current
        // phase belongs on the phone, including the action that opened it.
        if (reset || nextState.phaseId !== room.data.state.phaseId) {
          for (const item of actions) {
            delete item.feedback;
            if (reset) item.previousMatch = true;
          }
        }
      }
      // A departing controller gets a receipt without a private snapshot.
      // Never retain its action ID or presence for the next occupant.
      const departed = group && auth.playerId && !nextData.seats[auth.playerId];
      if (!departed) actions.push({ playerId: actor, actionId: body.actionId, revision: body.revision, actionKey, ...(feedback && { feedback }) });
      nextData.recentActions = retainRecentActions(actions, group ? ['host', ...engine.playerIds] : PLAYER_IDS);
      // A deterministic projector failure must not commit an otherwise invisible
      // move. Transport loss after a successful commit is recovered by its ID.
      envelope({ ...room, data: nextData }, auth);
      // State, ownership, phase, and retry identity commit in one CAS.
      const committed = await commit(db, room, nextData, auth.playerId);
      if (committed) {
        if (departed) return json({ ...envelope(committed, auth), state: { matchId, phaseId: nextState.phaseId, departed: true } });
        if (group && auth.playerId) markPresent(nextData.seats[auth.playerId]);
        return json({ ...envelope(committed, auth), ...(feedback && { feedback }) });
      }
      room = await loadRoom(db, room.code);
    }
    throw staleRevision();
  }

  /** Handles /api/rooms and its room routes. The caller supplies an existing D1 binding. */
  async function handleApi(request, env) {
    try {
      const url = new URL(request.url);
      const path = url.pathname.replace(/\/$/, '');
      const parts = /^\/api\/rooms(?:\/([^/]+)(?:\/(join|start|rematch|action|renew))?)?$/.exec(path);
      if (!parts) return json({ error: 'That game endpoint does not exist.', code: 'not_found' }, 404);
      const code = parts[1]?.toUpperCase();
      const operation = parts[2] || null;
      if (!local && operation === 'renew') return json({ error: 'That game endpoint does not exist.', code: 'not_found' }, 404);
      if (code && !CODE_PATTERN.test(code)) throw new ApiError(400, 'Enter a valid six-character room code.', 'invalid_room_code');
      const allowedMethods = !code || operation ? ['POST'] : ['GET'];
      if (!allowedMethods.includes(request.method)) {
        return json({ error: 'That action uses a different request method.', code: 'method_not_allowed' }, 405, { Allow: allowedMethods.join(', ') });
      }
      if (!env?.DB) throw new ApiError(503, 'The room service is not ready. Please try again shortly.', 'service_unavailable');
      const db = env.DB;
      let body;
      checkOrigin(request);
      if (request.method === 'POST') {
        body = await readBody(request);
      }
      if (!code) return await createRoom(db, body);
      if (operation === 'start' || operation === 'rematch') return await startRoom(db, request, code, operation === 'rematch');
      if (operation === 'action') validateActionBody(body);
      if (operation === 'join' && (typeof body.clientId !== 'string' || !TOKEN_PATTERN.test(body.clientId))) {
        throw new ApiError(400, 'This phone needs a new controller session. Reload the controller page.', 'invalid_client_id');
      }
      const initial = await loadRoom(db, code, { optional: !operation && url.searchParams.get('lookup') === '1' });
      if (initial === null) return json(null);
      const engine = leaseEngine(initial);
      async function dispatch(room, auth) {
        if (operation === 'join') return joinRoom(db, request, body, room, auth);
        if (operation === 'action') return act(db, request, body, room, auth);
        if (operation === 'renew') return renew(room, auth, body);
        if (room.data.gameId === 'gravity-orchard' && room.data.state !== null) {
          adapter('gravity-orchard');
          try { await realtime.ensureRoom(code); }
          catch { throw new ApiError(503, 'The local harvest is recovering. Reconnect to the host.', 'realtime_unavailable'); }
          room = await loadRoom(db, code);
        }
        if (auth.role === 'player') room = await heartbeat(db, room, auth.playerId);
        const view = envelope(room, auth);
        // Internal callback for local stream admission. The viewer stays out of the response.
        env.onRoomRead?.(auth);
        return json(view);
      }
      const tracked = leaseRooms.get(code);
      // Most SSE reads can use their snapshot directly. A reloaded room or
      // a deadline crossed between timer ticks needs the same path as writes.
      const passive = !operation && (!request.headers.has('authorization')
        || (tracked?.revision === initial.revision && !dueGrants(tracked, leaseNow()).length));
      if (!engine || passive) return await dispatch(initial, await authenticate(request, initial));
      return await inLeaseOrder(code, async queued => {
        const room = queued || leaseRooms.get(code)?.revision > initial.revision ? await loadRoom(db, code) : initial;
        const auth = await authenticate(request, room);
        return dispatch(await releaseDue(room, engine, env), auth);
      });
    } catch (error) {
      if (error instanceof ApiError) return json({ error: error.message, code: error.code }, error.status);
      return json({ error: 'The room could not be updated. Please try again.', code: 'server_error' }, 500);
    }
  }

  // Invoked only by this LAN host. No database read is needed until at
  // least one deadline is due. Recheck ownership inside the room queue.
  if (local) Object.defineProperty(handleApi, 'sweepLeases', { value: async env => {
    const pending = [];
    const now = leaseNow();
    for (const [code, record] of leaseRooms) {
      if (record.expiresAt <= Date.now()) leaseRooms.delete(code);
      else if (dueGrants(record, now).length) {
        pending.push(inLeaseOrder(code, async () => {
          const room = await loadRoom(env.DB, code);
          const engine = leaseEngine(room);
          if (engine) await releaseDue(room, engine, env);
          else leaseRooms.delete(code);
        }));
      }
    }
    await Promise.allSettled(pending);
  } });

  // Server-only capability: a projected GET is never proof of a socket seat.
  // Reuse the exact expiry and bearer-hash checks, then return no stored data.
  Object.defineProperty(handleApi, 'authorizeRealtime', { value: async ({ roomCode, bearer }, env) => {
    try {
      if (!env?.DB || !CODE_PATTERN.test(roomCode) || !TOKEN_PATTERN.test(bearer)) return null;
      const room = await loadRoom(env.DB, roomCode);
      if (room.data.gameId !== 'gravity-orchard' || room.data.state === null) return null;
      adapter('gravity-orchard');
      const viewer = await authenticate(new Request('http://localhost/', { headers: { Authorization: `Bearer ${bearer}` } }), room);
      if (viewer.role === 'public') return null;
      if (viewer.role === 'player') await heartbeat(env.DB, room, viewer.playerId);
      return Object.freeze({ role: viewer.role, playerId: viewer.playerId || null });
    } catch { return null; }
  } });
  return handleApi;
}

/** Production entry point retained for existing Worker, LAN, and Tauri callers. */
export const handleApi = createRoomApi();
