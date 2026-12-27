/** Local, dependency-free host. The same authoritative room API runs on the Mac. */
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import { DatabaseSync } from 'node:sqlite';
import { networkInterfaces } from 'node:os';
import { performance } from 'node:perf_hooks';
import { readFile, readdir, mkdir, realpath, chmod, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MAX_BODY_BYTES } from './rooms.mjs';
import { getGame } from '../games/catalog.mjs';
import { createGravityOrchardHost } from './gravity-orchard-host.mjs';
import { GRAVITY_BROWSER_FILES, GRAVITY_ASSET_FILES } from './gravity-orchard-delivery.mjs';
import { createRequestPolicy } from './runtime/gravity-orchard-dependencies.mjs';
import { PARTY_BROWSER_FILES } from './party-delivery.mjs';
import { PARTY_ROOMS_PATH, handlePartyRequest } from './party/http.mjs';
import { PARTY_ROOM_LIMITS } from './party/rooms.mjs';
import { createPartyRealtime } from './realtime/party/index.mjs';
import { PARTY_ENDPOINT, PARTY_LIMITS } from './realtime/party/protocol.mjs';

const PROJECT_ROOT = fileURLToPath(new URL('../', import.meta.url));
// A shared home host only needs a few simultaneous rooms and occasional retries.
const ACTIVE_ROOM_LIMIT = 64;
const ROOM_CREATE_BUDGET = 6;
// Allow six attempts per peer per minute before another budget is available.
const ROOM_CREATE_WINDOW_MS = 60_000;
// Bound memory even if many distinct addresses reach the host within a window.
const ROOM_CREATE_PEER_LIMIT = 1024;
// Allow parallel asset loads and controller reconnects, with TV capacity held back.
const HTTP_SOCKET_LIMIT = 64;
const LOOPBACK_SOCKET_RESERVE = 8;
// A seat may briefly have two connections while a phone or TV reloads.
const SEAT_STREAM_LIMIT = 2;
// Leave HTTP sockets available for assets and commands even with many live rooms.
const TOTAL_STREAM_LIMIT = 24;
// Let final responses drain briefly, then release stalled or upgraded sockets.
const SHUTDOWN_GRACE_MS = 250;

function peerAddress(socket) {
  return socket.remoteAddress?.replace(/^::ffff:/, '');
}

function isLoopback(address) {
  return address === '::1' || address?.startsWith('127.');
}

function socketAdmission(limit, loopbackReserve, perPeerLimit) {
  const sockets = new Set();
  const counts = perPeerLimit ? new Map() : null;
  let remoteCount = 0;
  return {
    sockets,
    admit(socket, reclaimIdle) {
      const address = peerAddress(socket);
      const local = isLoopback(address);
      if (sockets.size >= limit || (!local && remoteCount >= limit - loopbackReserve)) {
        const idle = reclaimIdle?.(local);
        if (!idle || !sockets.delete(idle)) return false;
        if (!isLoopback(peerAddress(idle))) remoteCount--;
        idle.destroy();
      }
      const used = counts && !local ? counts.get(address) ?? 0 : null;
      if (used !== null && used >= perPeerLimit) return false;
      if (used !== null) counts.set(address, used + 1);
      sockets.add(socket);
      if (!local) remoteCount++;
      socket.once('close', () => {
        if (!sockets.delete(socket)) return;
        if (!local) remoteCount--;
        if (used !== null) {
          const remaining = counts.get(address) - 1;
          if (remaining) counts.set(address, remaining);
          else counts.delete(address);
        }
      });
      return true;
    },
  };
}

function createPeerBudget(budget, windowMs) {
  const peers = new Map();
  let windowEnds = 0;
  return (socket, now) => {
    const address = peerAddress(socket);
    if (isLoopback(address)) return true;
    if (now >= windowEnds) {
      peers.clear();
      windowEnds = now + windowMs;
    }
    const used = peers.get(address) || 0;
    if (used >= budget || (!used && peers.size >= ROOM_CREATE_PEER_LIMIT)) return false;
    peers.set(address, used + 1);
    return true;
  };
}

const ROOM_CODE = '[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}';
const SOURCES = new Map([
  ...[...GRAVITY_BROWSER_FILES, ...PARTY_BROWSER_FILES].map(({ url, source }) => [url, source]),
  ['/app.js', 'ui/app.js'], ['/styles.css', 'ui/styles.css'],
  ['/shelf.mjs', 'ui/shelf.mjs'],
  ['/shelf.css', 'ui/shelf.css'],
  ['/media/shelf/fraunces-LICENSE.txt', 'ui/media/shelf/fraunces-LICENSE.txt'],
  ['/media/shelf/fraunces.woff2', 'ui/media/shelf/fraunces.woff2'],
  ['/media/shelf/borrowed-minutes.webp', 'ui/media/shelf/borrowed-minutes.webp'],
  ['/media/shelf/afterglow-market.webp', 'ui/media/shelf/afterglow-market.webp'],
  ['/media/shelf/last-ninety-seconds.webp', 'ui/media/shelf/last-ninety-seconds.webp'],
  ['/media/shelf/footprints-at-midnight.webp', 'ui/media/shelf/footprints-at-midnight.webp'],
  ['/media/shelf/nunito-sans-LICENSE.txt', 'ui/media/shelf/nunito-sans-LICENSE.txt'],
  ['/media/shelf/nunito-sans.woff2', 'ui/media/shelf/nunito-sans.woff2'],
  ['/ensemble.mjs', 'ui/ensemble.mjs'],
  ...['reed','felt','pluck','low','porch'].map(name => [`/media/ensemble/${name}.mp3`, `ui/media/ensemble/${name}.mp3`]),
  ['/audio.js', 'ui/audio.js'], ['/score.mjs', 'ui/score.mjs'],
  ['/motion.js', 'ui/motion.js'], ['/motion.css', 'ui/motion.css'],
  ['/board-view.mjs', 'ui/board-view.mjs'], ['/board-view.css', 'ui/board-view.css'],
  ['/action-queue.mjs', 'ui/action-queue.mjs'],
  ['/room-client.mjs', 'ui/room-client.mjs'],
  ['/collection-game.mjs', 'ui/collection-game.mjs'],
  ['/collection-load.mjs', 'ui/collection-load.mjs'],
  ['/collection-tutorial.mjs', 'ui/collection-tutorial.mjs'],
  ['/transport.mjs', 'ui/transport.mjs'], ['/engine.mjs', 'game/engine.mjs'],
  ['/games/catalog.mjs', 'games/catalog.mjs'],
  ['/games/odd-laws-society/catalog.mjs', 'games/odd-laws-society/catalog.mjs'],
  ['/games/odd-laws-society/preview.mjs', 'games/odd-laws-society/preview.mjs'],
  ['/games/odd-laws-society/rules.mjs', 'games/odd-laws-society/rules.mjs'],
  ['/games/odd-laws-society/errors.mjs', 'games/odd-laws-society/errors.mjs'],
  ...['score.mjs', 'effects.mjs'].map(file => [`/media/sofa-menu/${file}`, `ui/media/sofa-menu/${file}`]),
  ...['score.mjs', 'effects.mjs'].map(file => [`/media/odd-laws-society/${file}`, `ui/media/odd-laws-society/${file}`]),
  ...[
    'index.mjs', 'shared.mjs', 'graphics.mjs', 'motion.mjs', 'drawers.mjs',
    'tv.mjs', 'phone.mjs', 'tutorial.mjs', 'view.css', 'tv.css', 'phone.css', 'tutorial.css',
  ].map(file => [`/games/odd-laws-society/${file}`, `ui/games/odd-laws-society/${file}`]),
]);
// Only declared delivery assets are public; authoring sources remain in the checkout.
const ASSETS = new Set([
  ...GRAVITY_ASSET_FILES.map(file => file.replace(/^public/, '')),
  '/assets/odd-laws-cover.webp',
  '/assets/qrcode.js',
  '/assets/qrcode-LICENSE.txt',
  '/assets/characters-1536.webp',
  '/assets/characters.webp',
  '/assets/odd-laws-cover-560.webp',
  '/assets/sofa-room-1200.webp',
  '/assets/sofa-room-1536.webp',
  '/assets/sofa-room-640.webp',
  '/favicon.svg',
  '/manifest.webmanifest',
  '/assets/odd-laws-society/buildings/button-workshop.webp',
  '/assets/odd-laws-society/buildings/clockwork-studio.webp',
  '/assets/odd-laws-society/buildings/community-garden.webp',
  '/assets/odd-laws-society/buildings/concert-pavilion.webp',
  '/assets/odd-laws-society/buildings/corner-shop.webp',
  '/assets/odd-laws-society/buildings/debate-hall.webp',
  '/assets/odd-laws-society/buildings/grand-bazaar.webp',
  '/assets/odd-laws-society/buildings/grand-clock.webp',
  '/assets/odd-laws-society/buildings/high-court.webp',
  '/assets/odd-laws-society/buildings/lala-monument.webp',
  '/assets/odd-laws-society/buildings/night-market.webp',
  '/assets/odd-laws-society/buildings/observatory.webp',
  '/assets/odd-laws-society/buildings/opera-house.webp',
  '/assets/odd-laws-society/buildings/petition-kiosk.webp',
  '/assets/odd-laws-society/buildings/pocket-theatre.webp',
  '/assets/odd-laws-society/buildings/public-library.webp',
  '/assets/odd-laws-society/buildings/quilt-bridge.webp',
  '/assets/odd-laws-society/buildings/tea-stall.webp',
  '/assets/odd-laws-society/buildings/button-workshop-256.webp',
  '/assets/odd-laws-society/buildings/clockwork-studio-256.webp',
  '/assets/odd-laws-society/buildings/community-garden-256.webp',
  '/assets/odd-laws-society/buildings/concert-pavilion-256.webp',
  '/assets/odd-laws-society/buildings/corner-shop-256.webp',
  '/assets/odd-laws-society/buildings/debate-hall-256.webp',
  '/assets/odd-laws-society/buildings/grand-bazaar-256.webp',
  '/assets/odd-laws-society/buildings/grand-clock-256.webp',
  '/assets/odd-laws-society/buildings/high-court-256.webp',
  '/assets/odd-laws-society/buildings/lala-monument-256.webp',
  '/assets/odd-laws-society/buildings/night-market-256.webp',
  '/assets/odd-laws-society/buildings/observatory-256.webp',
  '/assets/odd-laws-society/buildings/opera-house-256.webp',
  '/assets/odd-laws-society/buildings/petition-kiosk-256.webp',
  '/assets/odd-laws-society/buildings/pocket-theatre-256.webp',
  '/assets/odd-laws-society/buildings/public-library-256.webp',
  '/assets/odd-laws-society/buildings/quilt-bridge-256.webp',
  '/assets/odd-laws-society/buildings/tea-stall-256.webp',
  '/assets/odd-laws-society/characters/jon-acting.webp',
  '/assets/odd-laws-society/characters/jon-celebrate.webp',
  '/assets/odd-laws-society/characters/jon-disappointed.webp',
  '/assets/odd-laws-society/characters/jon-idle.webp',
  '/assets/odd-laws-society/characters/jon-thinking.webp',
  '/assets/odd-laws-society/characters/lala-celebrate.webp',
  '/assets/odd-laws-society/characters/lala-idle.webp',
  '/assets/odd-laws-society/characters/lala-stamp.webp',
  '/assets/odd-laws-society/characters/lala-thinking.webp',
  '/assets/odd-laws-society/characters/lydia-acting.webp',
  '/assets/odd-laws-society/characters/lydia-celebrate.webp',
  '/assets/odd-laws-society/characters/lydia-disappointed.webp',
  '/assets/odd-laws-society/characters/lydia-idle.webp',
  '/assets/odd-laws-society/characters/lydia-thinking.webp',
  '/assets/odd-laws-society/characters/jon-acting-256.webp',
  '/assets/odd-laws-society/characters/jon-celebrate-256.webp',
  '/assets/odd-laws-society/characters/jon-disappointed-256.webp',
  '/assets/odd-laws-society/characters/jon-idle-256.webp',
  '/assets/odd-laws-society/characters/jon-thinking-256.webp',
  '/assets/odd-laws-society/characters/lala-celebrate-256.webp',
  '/assets/odd-laws-society/characters/lala-idle-256.webp',
  '/assets/odd-laws-society/characters/lala-stamp-256.webp',
  '/assets/odd-laws-society/characters/lala-thinking-256.webp',
  '/assets/odd-laws-society/characters/lydia-acting-256.webp',
  '/assets/odd-laws-society/characters/lydia-celebrate-256.webp',
  '/assets/odd-laws-society/characters/lydia-disappointed-256.webp',
  '/assets/odd-laws-society/characters/lydia-idle-256.webp',
  '/assets/odd-laws-society/characters/lydia-thinking-256.webp',
  '/assets/odd-laws-society/guilds/civic.svg',
  '/assets/odd-laws-society/guilds/commerce.svg',
  '/assets/odd-laws-society/guilds/craft.svg',
  '/assets/odd-laws-society/guilds/culture.svg',
  '/assets/odd-laws-society/laws/diversity-parade.svg',
  '/assets/odd-laws-society/laws/everything-is-art.svg',
  '/assets/odd-laws-society/laws/fashionable-streets.svg',
  '/assets/odd-laws-society/laws/honest-wages.svg',
  '/assets/odd-laws-society/laws/industrial-pride.svg',
  '/assets/odd-laws-society/laws/mandatory-applause.svg',
  '/assets/odd-laws-society/laws/open-tender.svg',
  '/assets/odd-laws-society/laws/public-grants.svg',
  '/assets/odd-laws-society/laws/public-service-day.svg',
  '/assets/odd-laws-society/laws/shop-local.svg',
  '/assets/odd-laws-society/laws/small-shop-supremacy.svg',
  '/assets/odd-laws-society/laws/workshop-week.svg',
  '/assets/odd-laws-society/manifest.json',
  '/assets/odd-laws-society/props/coin.svg',
  '/assets/odd-laws-society/props/envelope-open.svg',
  '/assets/odd-laws-society/props/envelope-sealed.svg',
  '/assets/odd-laws-society/props/influence.svg',
  '/assets/odd-laws-society/props/stamp.svg',
  '/assets/odd-laws-society/props/street-glow.svg',
  '/assets/odd-laws-society/LICENSE-NOTES.md',
]);
const TYPES = {
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.mp3': 'audio/mpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8', '.woff2': 'font/woff2',
};

const compress = promisify(gzip);
const compressible = new Set(['.js', '.mjs', '.css', '.txt', '.json', '.svg', '.webmanifest']);

// Only negotiate gzip when the browser offers it. Some embedded browsers
// send identity or explicitly opt out with q=0.
function acceptsGzip(header = '') {
  return header.split(',').some(part => {
    const match = /^\s*gzip\s*(?:;\s*q\s*=\s*(1(?:\.0{0,3})?|0(?:\.\d{0,3})?)\s*)?$/i.exec(part);
    return match && Number(match[1] ?? 1) > 0;
  });
}

/** Explicit, trusted startup entries only; never supplied through an HTTP API. */
async function browserSources(root, entries) {
  if (!Array.isArray(entries) || entries.length > 128) throw new TypeError('browserModules must be an explicit file list.');
  const sources = new Map(SOURCES);
  const safeSegments = value => typeof value === 'string' && /^[A-Za-z0-9_./-]+$/.test(value)
    && value.split('/').every(part => part && !part.startsWith('.')
      && !/(?:^|[._-])(?:tests?|spec|fixtures?|private)(?:[._-]|$)/i.test(part));
  for (const entry of entries) {
    const source = entry?.source;
    const url = entry?.url;
    const publicHelper = typeof source === 'string' && /^games\/[a-z0-9-]+\/(?:catalog|preview)\.mjs$/.test(source);
    const publicUi = typeof source === 'string' && /^ui\/(?:games|media)\/[a-z0-9-]+\/.+\.(?:m?js|css)$/.test(source);
    const publicUrl = typeof url === 'string' && /^\/(?:games|media|ui\/games|ui\/media)\/.+\.(?:m?js|css)$/.test(url);
    if (!safeSegments(source) || (!publicHelper && !publicUi) || !publicUrl
      || !safeSegments(url.slice(1)) || sources.has(url)) throw new TypeError('Unsafe or duplicate browser module entry.');
    const expected = path.join(root, source);
    let canonical;
    try { canonical = await realpath(expected); } catch { throw new TypeError('Browser module entry must name an existing file.'); }
    // A harmless-looking UI alias must not expose private code via a symlink,
    // even when the target happens to be elsewhere inside the same checkout.
    if (canonical !== expected || !(await stat(canonical)).isFile()) throw new TypeError('Browser module entries must be regular source files.');
    sources.set(url, source);
  }
  return sources;
}

function localAddresses() {
  let interfaces;
  try { interfaces = networkInterfaces(); } catch { return []; }
  const values = Object.values(interfaces).flat().filter(Boolean);
  const addresses = values.filter(item => item.family === 'IPv4' && !item.internal)
    .map(item => item.address);
  const privateAddress = ip => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);
  return [...new Set(addresses)].sort((a, b) => Number(privateAddress(b)) - Number(privateAddress(a)));
}

function escapeAttribute(value) {
  return String(value).replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
}

/** Optional host-only observations: never include SQL, bindings, results or paths. */
function observeSqlite(database, onRuntimeTiming) {
  if (!onRuntimeTiming) return database;
  const measure = (operation, action) => {
    const atMs = performance.now();
    try { return action(); }
    finally {
      try { onRuntimeTiming({ operation, atMs, durationMs: performance.now() - atMs }); }
      catch { /* Diagnostics cannot alter the database result or exception. */ }
    }
  };
  const statement = value => new Proxy(value, { get(target, key) {
    const method = Reflect.get(target, key, target);
    if (typeof method !== 'function') return method;
    if (['get', 'all', 'run'].includes(key)) return (...args) => measure(`sqlite.${key}`, () => Reflect.apply(method, target, args));
    return method.bind(target);
  } });
  return new Proxy(database, { get(target, key) {
    const method = Reflect.get(target, key, target);
    if (typeof method !== 'function') return method;
    if (key === 'prepare') return (...args) => statement(measure('sqlite.prepare', () => Reflect.apply(method, target, args)));
    if (key === 'exec') return (...args) => {
      const command = typeof args[0] === 'string' ? args[0].trim().toUpperCase() : '';
      const operation = command === 'BEGIN' || command === 'BEGIN IMMEDIATE' ? 'sqlite.begin'
        : command === 'COMMIT' ? 'sqlite.commit' : command === 'ROLLBACK' ? 'sqlite.rollback' : 'sqlite.exec';
      return measure(operation, () => Reflect.apply(method, target, args));
    };
    return method.bind(target);
  } });
}

/** Preserve handles, cancellation, receiver and clock values while observing callbacks. */
function observeRealtimeClock(clock, onRuntimeTiming) {
  if (!onRuntimeTiming) return clock;
  const source = clock === undefined ? {
    now: () => performance.now(), setTimeout: (fn, ms) => setTimeout(fn, ms), clearTimeout: handle => clearTimeout(handle),
  } : clock;
  // Let the coordinator retain its existing validation/error for an invalid clock.
  if (['now', 'setTimeout', 'clearTimeout'].some(key => typeof source?.[key] !== 'function')) return clock;
  return {
    now: () => source.now(),
    setTimeout(fn, delayMs) {
      const dueAt = source.now() + delayMs;
      return source.setTimeout(function (...args) {
        const atMs = performance.now(), lateByMs = Math.max(0, source.now() - dueAt);
        try { return Reflect.apply(fn, this, args); }
        finally {
          try { onRuntimeTiming({ operation: 'realtime.timer', atMs, durationMs: performance.now() - atMs, delayMs, lateByMs }); }
          catch { /* Diagnostics cannot alter scheduling or callback failures. */ }
        }
      }, delayMs);
    },
    clearTimeout: handle => source.clearTimeout(handle),
  };
}

/** Saved party rooms, so a restart or an update does not end the night. */
function partyStore(sqlite) {
  sqlite.exec('CREATE TABLE IF NOT EXISTS sofa_party_rooms (code TEXT PRIMARY KEY NOT NULL, record BLOB NOT NULL, saved_at INTEGER NOT NULL)');
  const load = sqlite.prepare('SELECT code, record, saved_at AS savedAt FROM sofa_party_rooms ORDER BY saved_at DESC');
  const save = sqlite.prepare('INSERT INTO sofa_party_rooms (code, record, saved_at) VALUES (?, ?, ?) ON CONFLICT (code) DO UPDATE SET record = excluded.record, saved_at = excluded.saved_at');
  const remove = sqlite.prepare('DELETE FROM sofa_party_rooms WHERE code = ?');
  return {
    load: () => load.all(),
    save: (code, record, savedAt) => { save.run(code, record, savedAt); },
    remove: code => { remove.run(code); },
  };
}

async function openDatabase(filename, root, onRuntimeTiming) {
  if (filename !== ':memory:') await mkdir(path.dirname(filename), { recursive: true, mode: 0o700 });
  const sqlite = observeSqlite(new DatabaseSync(filename), onRuntimeTiming);
  try {
    sqlite.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
    sqlite.exec('CREATE TABLE IF NOT EXISTS sofa_lan_migrations (name TEXT PRIMARY KEY NOT NULL)');
    const migrations = (await readdir(path.join(root, 'drizzle'))).filter(name => name.endsWith('.sql')).sort();
    for (const name of migrations) {
      if (sqlite.prepare('SELECT name FROM sofa_lan_migrations WHERE name = ?').get(name)) continue;
      const sql = await readFile(path.join(root, 'drizzle', name), 'utf8');
      sqlite.exec('BEGIN');
      try {
        sqlite.exec(sql);
        sqlite.prepare('INSERT INTO sofa_lan_migrations (name) VALUES (?)').run(name);
        sqlite.exec('COMMIT');
      } catch (error) { sqlite.exec('ROLLBACK'); throw error; }
    }
    if (filename !== ':memory:') await chmod(filename, 0o600);
    const DB = { prepare(sql) {
      const statement = sqlite.prepare(sql);
      const bound = args => ({
        bind(...values) { return bound(values); },
        async first() { return statement.get(...args) || null; },
        async run() { return { success: true, meta: { changes: Number(statement.run(...args).changes) } }; },
      });
      return bound([]);
    } };
    return { sqlite, DB };
  } catch (error) { sqlite.close(); throw error; }
}

function respondJson(response, status, body) {
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  response.end(JSON.stringify(body));
}

async function respondWeb(response, result) {
  response.writeHead(result.status, Object.fromEntries(result.headers));
  response.end(Buffer.from(await result.arrayBuffer()));
}

async function bodyBytes(request, limit = MAX_BODY_BYTES) {
  const declared = Number(request.headers['content-length']);
  if (Number.isFinite(declared) && declared > limit) {
    request.resume();
    throw Object.assign(new Error('That request is too large.'), { status: 413 });
  }
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    const clean = () => { request.off('data', data); request.off('end', end); request.off('error', error); };
    const error = value => { clean(); reject(value); };
    const end = () => { clean(); resolve(Buffer.concat(chunks)); };
    const data = chunk => {
      size += chunk.length;
      if (size > limit) {
        clean(); request.resume();
        reject(Object.assign(new Error('That request is too large.'), { status: 413 }));
      } else chunks.push(chunk);
    };
    request.on('data', data); request.once('end', end); request.once('error', error);
  });
}

/** Starts one LAN host; returned close() shuts down streams and its database. */
export async function startLanServer({
  root = PROJECT_ROOT,
  databasePath = path.join(root, '.sofa-lan', 'rooms.sqlite'),
  host = '0.0.0.0',
  port = 4177,
  heartbeatMs = 10_000,
  leaseNow,
  activeRoomLimit = ACTIVE_ROOM_LIMIT,
  roomCreateBudget = ROOM_CREATE_BUDGET,
  roomCreateWindowMs = ROOM_CREATE_WINDOW_MS,
  orchardRoomLimit,
  httpSocketLimit = HTTP_SOCKET_LIMIT,
  loopbackSocketReserve = LOOPBACK_SOCKET_RESERVE,
  seatStreamLimit = SEAT_STREAM_LIMIT,
  totalStreamLimit = TOTAL_STREAM_LIMIT,
  shutdownGraceMs = SHUTDOWN_GRACE_MS,
  roomApi,
  browserModules = [],
  enableGravityOrchard = getGame('gravity-orchard')?.status === 'playable',
  realtimeClock,
  realtimeSeed,
  partyClock,
  partySeed,
  onRuntimeTiming,
} = {}) {
  if (roomApi !== undefined && typeof roomApi !== 'function') throw new TypeError('roomApi must be an authoritative request handler.');
  if (realtimeSeed !== undefined && (typeof realtimeSeed !== 'string' || !/^[A-Za-z0-9._:-]{1,128}$/.test(realtimeSeed))) throw new TypeError('Invalid realtime seed.');
  if (typeof enableGravityOrchard !== 'boolean') throw new TypeError('enableGravityOrchard must be boolean.');
  if (!Number.isFinite(heartbeatMs) || heartbeatMs < 1) throw new TypeError('heartbeatMs must be positive.');
  if (onRuntimeTiming !== undefined && typeof onRuntimeTiming !== 'function') throw new TypeError('onRuntimeTiming must be a function.');
  root = await realpath(root);
  const sources = await browserSources(root, browserModules);
  const { sqlite, DB } = await openDatabase(databasePath, root, onRuntimeTiming);
  const addresses = localAddresses();
  const allowedHosts = new Set(['localhost', '127.0.0.1', '[::1]', ...addresses]);
  const streams = new Map();
  let streamCount = 0;
  let activeRoomCount;
  const takeCreateBudget = createPeerBudget(roomCreateBudget, roomCreateWindowMs);
  const takePartyCreateBudget = createPeerBudget(roomCreateBudget, roomCreateWindowMs);
  const takePartyJoinBudget = createPeerBudget(24, roomCreateWindowMs);
  let pendingCreates = 0;

  function admitCreate(socket) {
    const now = Date.now();
    if (!takeCreateBudget(socket, now)) return { status: 429, code: 'room_create_rate', error: 'Too many new rooms. Try again in a minute.' };
    // Reserve before yielding to the async room authority and release on every result.
    activeRoomCount ??= sqlite.prepare('SELECT count(*) AS count FROM sofa_rooms WHERE expires_at > ?');
    if (pendingCreates + activeRoomCount.get(now).count >= activeRoomLimit) {
      return { status: 503, code: 'room_capacity', error: 'The local host has too many active rooms.' };
    }
    pendingCreates++;
    return null;
  }

  let actualPort = port;
  let closed = false;
  let closing = null;
  const pendingApi = new Set();
  let requestPolicy;
  let secureStatus = Object.freeze({ enabled: false, status: 'disabled', controllerOrigins: [], requiresPhoneTrust: false });
  function makePolicy(httpsOrigins) {
    const tlsPolicy = createRequestPolicy({ httpsOrigins });
    const partyTlsPolicy = createRequestPolicy({ httpsOrigins, upgradePath: PARTY_ENDPOINT });
    function validateRequest(request) {
      if (request.socket.encrypted === true) return tlsPolicy.validateRequest(request);
      const header = name => {
        const values = [];
        for (let i = 0; i < request.rawHeaders.length; i += 2) if (request.rawHeaders[i].toLowerCase() === name) values.push(request.rawHeaders[i + 1]);
        return values;
      };
      const hosts = header('host');
      let authority;
      try { authority = new URL(`http://${hosts[0]}`); } catch {}
      if (hosts.length !== 1 || hosts[0] !== request.headers.host || !authority || authority.username || authority.password
        || authority.pathname !== '/' || authority.search || authority.hash
        || (hosts[0].toLowerCase() !== authority.host && !(actualPort === 80 && hosts[0].toLowerCase() === `${authority.hostname}:80`))
        || !allowedHosts.has(authority.hostname) || Number(authority.port || 80) !== actualPort) {
        return { ok: false, status: 421, code: 'host_rejected' };
      }
      const origins = header('origin');
      if (origins.length > 1 || (origins.length === 1 && (origins[0] !== authority.origin || request.headers.origin !== origins[0]))) {
        return { ok: false, status: 403, code: 'origin_rejected' };
      }
      if (typeof request.url !== 'string' || request.url.length > 8192 || !request.url.startsWith('/')
        || request.url.startsWith('//') || /[\\#\u0000-\u0020\u007f]/.test(request.url)) return { ok: false, status: 400, code: 'address_rejected' };
      let url;
      try { url = new URL(request.url, authority.origin); } catch { return { ok: false, status: 400, code: 'address_rejected' }; }
      if (url.origin !== authority.origin) return { ok: false, status: 400, code: 'address_rejected' };
      if (url.pathname.startsWith('/api/') && !['GET', 'HEAD'].includes(request.method)) {
        if (origins.length !== 1) return { ok: false, status: 403, code: 'origin_rejected' };
      }
      return { ok: true, origin: authority.origin, scheme: 'http', url };
    }
    return {
      validateRequest,
      validateUpgrade(request, party = false) {
        if (party && request.headers['sec-websocket-protocol'] !== undefined) return false;
        if (request.socket.encrypted === true) return (party ? partyTlsPolicy : tlsPolicy).validateUpgrade(request);
        const result = validateRequest(request);
        const count = name => request.rawHeaders.filter((value, i) => i % 2 === 0 && value.toLowerCase() === name).length;
        return result.ok && request.method === 'GET' && request.url === (party ? PARTY_ENDPOINT : '/api/realtime/gravity-orchard')
          && count('origin') === 1 && request.headers.origin === result.origin
          && count('upgrade') === 1 && request.headers.upgrade?.toLowerCase() === 'websocket'
          && count('connection') === 1 && request.headers.connection?.split(',').some(value => value.trim().toLowerCase() === 'upgrade');
      },
    };
  }
  const refreshPolicy = () => { requestPolicy = makePolicy(secureStatus.controllerOrigins); };
  function setSecureControllerStatus(status) {
    const statuses = ['disabled', 'needs-setup', 'ready', 'certificate-expired', 'address-mismatch', 'failed'];
    if (!status || typeof status.enabled !== 'boolean' || !statuses.includes(status.status)
      || typeof status.requiresPhoneTrust !== 'boolean' || !Array.isArray(status.controllerOrigins)
      || status.controllerOrigins.length > 32 || (status.status !== 'ready' && status.controllerOrigins.length)
      || (status.status === 'ready' && (!status.enabled || !status.requiresPhoneTrust))) throw new TypeError('Invalid secure status.');
    const next = { enabled: status.enabled, status: status.status, requiresPhoneTrust: status.requiresPhoneTrust,
      controllerOrigins: [...status.controllerOrigins] };
    if (status.certificateFingerprint !== undefined) {
      if (!/^(?:[A-Fa-f0-9]{2}:){31}[A-Fa-f0-9]{2}$/.test(status.certificateFingerprint)) throw new TypeError('Invalid secure fingerprint.');
      next.certificateFingerprint = status.certificateFingerprint;
    }
    if (status.validUntil !== undefined) {
      if (typeof status.validUntil !== 'string' || !Number.isFinite(Date.parse(status.validUntil))) throw new TypeError('Invalid secure validity.');
      next.validUntil = status.validUntil;
    }
    // The actual native-owned listener provides origins; the policy validates
    // exact local identity, scheme and port before replacing the previous set.
    const policy = makePolicy(next.controllerOrigins);
    secureStatus = Object.freeze(next);
    requestPolicy = policy;
    return structuredClone(secureStatus);
  }
  const notifyRoom = code => {
    if (!closed) for (const client of streams.get(code) || []) void push(client);
  };
  const orchard = createGravityOrchardHost({ sqlite, DB, enabled: enableGravityOrchard, leaseNow,
    clock: observeRealtimeClock(realtimeClock, onRuntimeTiming), seed: realtimeSeed, onRuntimeTiming, roomLimit: orchardRoomLimit,
    validateUpgrade: request => !closed && requestPolicy?.validateUpgrade(request) === true,
    onLifecycle: ({ roomCode }) => notifyRoom(roomCode),
  });
  const effectiveRoomApi = roomApi || orchard.authority;
  const partySockets = socketAdmission(PARTY_LIMITS.sockets, PARTY_LIMITS.localSocketReserve, PARTY_LIMITS.socketsPerPeer);
  const party = createPartyRealtime({
    clock: partyClock, seed: partySeed, store: partyStore(sqlite), admitSocket: partySockets.admit,
    validateUpgrade: request => !closed && requestPolicy?.validateUpgrade(request, true) === true,
  });

  // The exact same injected authority handles HTTP and every subscriber's GET.
  // Neither this adapter nor a broadcast cache ever sees a full engine state.
  const trackApi = pending => {
    pendingApi.add(pending);
    pending.finally(() => pendingApi.delete(pending)).catch(() => {});
    return pending;
  };
  const callApi = (request, onRoomRead) => trackApi(Promise.resolve().then(() =>
    effectiveRoomApi(request, { DB, onRoomRead, onRoomChange: notifyRoom })));
  const roomRead = (code, authorization, origin, onRoomRead) => callApi(new Request(`${origin}/api/rooms/${code}`, {
    headers: { Authorization: authorization },
  }), onRoomRead);

  function removeClient(client) {
    if (client.closed) return;
    client.closed = true;
    clearInterval(client.keepAlive);
    clearTimeout(client.flushTimer);
    const clients = streams.get(client.code);
    if (clients?.delete(client)) streamCount--;
    if (!clients?.size) streams.delete(client.code);
  }

  function event(client, type, value) {
    if (client.closed || client.response.destroyed) return;
    // A slow/abandoned phone must not accumulate an unbounded private buffer.
    if (client.response.writableLength > 1024 * 1024) {
      removeClient(client);
      client.response.destroy();
      return;
    }
    client.response.write(`event: ${type}\ndata: ${JSON.stringify(value)}\n\n`);
    // WebKit can hold the last fetch chunk until the next heartbeat. Follow
    // each burst with one SSE comment so the snapshot reaches the screen now.
    clearTimeout(client.flushTimer);
    client.flushTimer = setTimeout(() => {
      if (!client.closed && !client.response.destroyed && !client.response.writableNeedDrain) {
        client.response.write(': flush\n\n');
      }
    }, 80);
    client.flushTimer.unref();
  }

  async function push(client) {
    if (closed || client.closed) return;
    if (client.pending) { client.again = true; return; }
    client.pending = true;
    try {
      // Recheck the credential on every pushed snapshot. Never broadcast a join
      // response, which contains the newly issued private controller token.
      const result = await roomRead(client.code, client.authorization, client.origin);
      const value = await result.json();
      if (!result.ok) {
        event(client, 'error', { ...value, status: result.status });
        removeClient(client);
        client.response.end();
      } else event(client, 'room', value);
    } catch {
      removeClient(client);
      client.response.end();
    } finally {
      client.pending = false;
      if (client.again && !client.closed) { client.again = false; void push(client); }
    }
  }

  async function subscribe(request, response, code, origin) {
    const authorization = request.headers.authorization || '';
    if (!/^Bearer [A-Za-z0-9_-]{24,128}$/.test(authorization)) {
      return respondJson(response, 401, { error: 'Join the room before receiving live updates.', code: 'session_required' });
    }
    const rejectCapacity = () => respondJson(response, 429, {
      error: 'Too many live connections. Reconnect in a moment.', code: 'stream_capacity',
    });
    if (streamCount >= totalStreamLimit) return rejectCapacity();
    let seat;
    const initial = await roomRead(code, authorization, origin, viewer => {
      seat = viewer.role === 'host' ? 'host' : viewer.playerId;
    });
    if (closed || response.destroyed) { response.end(); return; }
    if (!initial.ok) return respondWeb(response, initial);
    const value = await initial.json();
    if (closed || response.destroyed) { response.end(); return; }
    if (!seat) return respondJson(response, 403, { error: 'This live connection has no room seat.', code: 'session_required' });
    const clients = streams.get(code) || new Set();
    const seatCount = [...clients].filter(client => client.seat === seat).length;
    if (streamCount >= totalStreamLimit || seatCount >= seatStreamLimit) return rejectCapacity();
    response.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-store, private',
      Connection: 'keep-alive', 'X-Accel-Buffering': 'no', 'X-Content-Type-Options': 'nosniff',
    });
    response.flushHeaders();
    const client = { code, seat, authorization, origin, response, closed: false, pending: false, again: false, keepAlive: null };
    streams.set(code, clients);
    clients.add(client);
    streamCount++;
    response.on('close', () => removeClient(client));
    event(client, 'room', value);
    client.keepAlive = setInterval(() => { void push(client); }, heartbeatMs);
    client.keepAlive.unref();
    // Catch a mutation between the initial authorized read and registration.
    void push(client);
  }

  // A simultaneous QR scan can make 16 browsers open six connections each
  // before the first module finishes. Admit four join pages immediately,
  // then spread further batches over the next second. Other pages, player
  // actions and active streams never wait behind this startup traffic.
  const nextJoinPage = [0, 0, 0, 0];

  // One entry per allowlisted source. Concurrent phones share one async
  // compression job. Read and validate the file again even on a cache hit.
  const compressedFiles = new Map();
  async function staticFile(request, response, url) {
    if (!['GET', 'HEAD'].includes(request.method)) return respondJson(response, 405, { error: 'Use GET to open the game.' });
    let filename;
    if (url.pathname === '/') {
      const phone = url.searchParams.get('party') === 'join';
      if (request.method === 'GET' && phone) {
        const now = performance.now();
        const start = Math.min(now + 1000, Math.max(now, nextJoinPage.shift()));
        nextJoinPage.push(start + 250);
        if (start > now) {
          await new Promise(resolve => {
            const timer = setTimeout(resolve, start - now);
            timer.unref();
            response.once('close', () => { clearTimeout(timer); resolve(); });
          });
          if (response.destroyed || closed) return response.end();
        }
      }
      const currentHost = url.hostname;
      const joinHost = ['localhost', '127.0.0.1', '[::1]'].includes(currentHost) ? (addresses[0] || currentHost) : currentHost;
      const joinOrigin = url.protocol === 'https:' ? url.origin : `http://${joinHost}:${actualPort}`;
      const meta = `<meta name="sofa-transport" content="lan"><meta name="sofa-party" content="enabled"><meta name="sofa-join-origin" content="${escapeAttribute(joinOrigin)}">`
        + (enableGravityOrchard ? '<meta name="sofa-gravity-orchard" content="candidate">' : '');
      const shell = await readFile(path.join(root, phone ? 'ui/party/join.html' : 'ui/index.html'), 'utf8');
      const html = shell.replace('</head>', meta + '</head>');
      const webSocketOrigin = `${url.protocol === 'https:' ? 'wss' : 'ws'}://${url.host}`;
      const csp = [
        "default-src 'self'", "frame-ancestors 'none'", "base-uri 'none'", "object-src 'none'", "form-action 'none'",
        // The game sets inline styles for board positions and animation.
        "style-src 'self' 'unsafe-inline'",
        // The Sofa character atlas decodes a fetched WebP through an object URL.
        "img-src 'self' data: blob:", "media-src 'self'",
        // Some browsers do not include WebSocket origins in 'self'.
        `connect-src 'self' ${webSocketOrigin}`,
      ].join('; ');
      response.writeHead(200, {
        'Content-Type': TYPES['.html'], 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': csp,
      });
      response.end(request.method === 'HEAD' ? undefined : html);
      return;
    }
    if (sources.has(url.pathname)) {
      filename = path.join(root, sources.get(url.pathname));
      // Recheck configured aliases when served, not only at startup.
      try { if (await realpath(filename) !== filename) return respondJson(response, 404, { error: 'File not found.' }); }
      catch { return respondJson(response, 404, { error: 'File not found.' }); }
    }
    else if (ASSETS.has(url.pathname)) {
      let decoded;
      try { decoded = decodeURIComponent(url.pathname); } catch { return respondJson(response, 404, { error: 'File not found.' }); }
      if (decoded.split('/').some(part => part === '..' || part.startsWith('.')) || decoded.includes('\\')) return respondJson(response, 404, { error: 'File not found.' });
      const publicRoot = await realpath(path.join(root, 'public'));
      const candidate = path.resolve(publicRoot, '.' + decoded);
      try { filename = await realpath(candidate); } catch { return respondJson(response, 404, { error: 'File not found.' }); }
      if (!filename.startsWith(publicRoot + path.sep)) return respondJson(response, 404, { error: 'File not found.' });
    } else return respondJson(response, 404, { error: 'File not found.' });
    try {
      const contents = await readFile(filename);
      const ext = path.extname(filename);
      // The weak validator covers the same bytes after decoding. Only static
      // public files reach here. HTML, room data and live frames stay separate.
      const tag = 'W/"' + createHash('sha256').update(contents).digest('base64url') + '"';
      const headers = { 'Cache-Control': 'no-cache', ETag: tag, Vary: 'Accept-Encoding' };
      if (request.headers['if-none-match']?.split(',').some(item => {
        const match = item.trim();
        return match === tag || match === tag.slice(2) || match === '*';
      })) {
        response.writeHead(304, headers);
        return response.end();
      }
      let data = contents;
      if (compressible.has(ext) && contents.length >= 1024 && acceptsGzip(request.headers['accept-encoding'])) {
        let entry = compressedFiles.get(url.pathname);
        if (entry?.tag !== tag) {
          const encoded = compress(contents, { level: 4 }).catch(() => contents);
          entry = { tag, encoded };
          compressedFiles.set(url.pathname, entry);
        }
        const encoded = await entry.encoded;
        if (encoded.length < contents.length) {
          data = encoded;
          headers['Content-Encoding'] = 'gzip';
        }
      }
      response.writeHead(200, {
        ...headers, 'Content-Length': data.length,
        'Content-Type': TYPES[ext] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff',
      });
      response.end(request.method === 'HEAD' ? undefined : data);
    } catch (error) {
      if (['ENOENT', 'EISDIR', 'EACCES'].includes(error.code)) return respondJson(response, 404, { error: 'File not found.' });
      throw error;
    }
  }

  const requestHandler = async (request, response) => {
    try {
      if (closed) return respondJson(response, 503, { error: 'The local host is closing.' });
      const policy = requestPolicy.validateRequest(request);
      if (!policy.ok) return respondJson(response, policy.status, { error: 'Open the controller from this local game host.', code: policy.code });
      const { origin, url } = policy;
      const stream = new RegExp(`^/api/rooms/(${ROOM_CODE})/events$`, 'i').exec(url.pathname);
      if (stream) {
        if (request.method !== 'GET') return respondJson(response, 405, { error: 'Use GET for live updates.' });
        return await subscribe(request, response, stream[1].toUpperCase(), origin);
      }
      if (url.pathname.startsWith('/api/')) {
        const partyRoute = url.pathname.startsWith('/api/party/');
        if (!['GET', 'HEAD'].includes(request.method)) {
          const types = request.headersDistinct['content-type'] || [];
          if (types.length !== 1 || types[0].split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
            return respondJson(response, 415, { error: 'Send the room command as JSON.', code: 'json_required' });
          }
        }
        const body = ['GET', 'HEAD'].includes(request.method) ? undefined
          : await bodyBytes(request, partyRoute ? PARTY_ROOM_LIMITS.bodyBytes : MAX_BODY_BYTES);
        const webRequest = new Request(url, { method: request.method, headers: request.headers, ...(body ? { body } : {}) });
        if (partyRoute) {
          if (request.url.includes('?')) return respondJson(response, 400, { code: 'invalid_address', error: 'Use the party address without a query.' });
          if (request.method === 'POST' && url.pathname === PARTY_ROOMS_PATH && !takePartyCreateBudget(request.socket, Date.now())) {
            return respondJson(response, 429, { code: 'party_create_rate', error: 'Too many new parties. Try again in a minute.' });
          }
          if (request.method === 'POST' && url.pathname.endsWith('/join') && !takePartyJoinBudget(request.socket, Date.now())) {
            return respondJson(response, 429, { code: 'party_join_rate', error: 'Too many join attempts. Try again in a minute.' });
          }
          const address = peerAddress(request.socket);
          const result = await handlePartyRequest(webRequest, url.pathname, party.rooms, isLoopback(address) ? undefined : address);
          return respondJson(response, result.status, result.body);
        }
        const creating = request.method === 'POST' && /^\/api\/rooms\/?$/.test(url.pathname);
        if (creating) {
          const denied = admitCreate(request.socket);
          if (denied) return respondJson(response, denied.status, { error: denied.error, code: denied.code });
        }
        let result;
        try { result = await callApi(webRequest); }
        finally { if (creating) pendingCreates--; }
        const changedRoom = request.method === 'POST' && result.ok
          ? new RegExp(`^/api/rooms/(${ROOM_CODE})/(join|start|rematch|action)$`, 'i').exec(url.pathname)?.[1]?.toUpperCase() : null;
        try { await respondWeb(response, result); }
        finally {
          if (changedRoom) notifyRoom(changedRoom);
        }
        return;
      }
      await staticFile(request, response, url);
    } catch (error) {
      if (!response.headersSent && !response.destroyed) respondJson(response, error.status || 500, { error: error.status === 413 ? error.message : 'The local host could not serve this request.' });
      else if (!response.destroyed) response.end();
    }
  };
  // Up to six parallel asset connections per browser can linger for seconds.
  // At capacity, recycle only the oldest completed HTTP asset keep-alive.
  // Never displace a request, a stream, an upgrade or the loopback reserve.
  const idleAssets = new Map();
  const lastAsset = new WeakMap();
  function forgetAsset(socket) {
    idleAssets.delete(socket);
    lastAsset.delete(socket);
  }
  function reclaimIdle(local) {
    for (const [socket, bytesRead] of idleAssets) {
      if (socket.destroyed || socket.bytesRead !== bytesRead) {
        idleAssets.delete(socket);
        continue;
      }
      if (socket.readableLength || socket.writableLength || (!local && isLoopback(peerAddress(socket)))) continue;
      idleAssets.delete(socket);
      return socket;
    }
  }
  const server = createServer((request, response) => {
    const { socket } = request;
    forgetAsset(socket);
    if (request.method === 'GET' && !request.url.startsWith('/api/')) {
      // The latest response check covers pipelining. The byte count covers
      // partial headers that have not yet emitted a new request.
      const { bytesRead } = socket;
      lastAsset.set(socket, response);
      response.once('finish', () => {
        if (lastAsset.get(socket) !== response) return;
        lastAsset.delete(socket);
        if (response.shouldKeepAlive && request.complete && !socket.destroyed) idleAssets.set(socket, bytesRead);
      });
    }
    return requestHandler(request, response);
  });
  const { sockets, admit } = socketAdmission(httpSocketLimit, loopbackSocketReserve);
  let ready = false;
  server.on('connection', socket => {
    if (!ready || closed || !admit(socket, reclaimIdle)) socket.destroy();
    else socket.once('close', () => forgetAsset(socket));
  });

  async function closeHttp() {
    const deadline = setTimeout(() => {
      for (const socket of sockets) socket.destroy();
    }, shutdownGraceMs);
    deadline.unref();
    try {
      await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    } finally {
      clearTimeout(deadline);
    }
  }
  const handleUpgrade = (request, socket, head) => request.url?.split('?', 1)[0] === PARTY_ENDPOINT
    ? party.handleUpgrade(request, socket, head)
    : orchard.handleUpgrade(request, socket, head);
  server.on('upgrade', (request, socket, head) => {
    forgetAsset(socket);
    handleUpgrade(request, socket, head);
  });
  server.requestTimeout = 15_000;
  server.headersTimeout = 15_000;
  try {
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(port, host, () => { server.off('error', reject); resolve(); });
    });
    actualPort = server.address().port;
    refreshPolicy();
    // Only the process that owns the port may advance saved orchard checkpoints.
    await orchard.restoreExisting();
    party.rooms.restore();
    ready = true;
  } catch (error) {
    party.close();
    await orchard.close();
    if (server.listening) await closeHttp();
    sqlite.close(); throw error;
  }

  // The room authority only reads SQLite for rooms with due foreground
  // leases. Expiry uses the same projected fanout as a controller command.
  let leaseSweep;
  let sweeping = false;
  if (typeof effectiveRoomApi.sweepLeases === 'function') {
    leaseSweep = setInterval(() => {
      if (closed || sweeping) return;
      sweeping = true;
      trackApi(Promise.resolve().then(() => effectiveRoomApi.sweepLeases({ DB, onRoomChange: notifyRoom }))
        .finally(() => { sweeping = false; }));
    }, 1000);
    leaseSweep.unref();
  }
  const api = {
    port: actualPort,
    origin: `http://127.0.0.1:${actualPort}`,
    urls: addresses.map(address => `http://${address}:${actualPort}/`),
    databasePath,
    close() {
      if (closing) return closing;
      closed = true;
      clearInterval(leaseSweep);
      party.close();
      for (const clients of streams.values()) for (const client of [...clients]) { removeClient(client); client.response.end(); }
      closing = (async () => {
        const drain = async () => {
          await Promise.allSettled([...pendingApi]);
          await orchard.close();
        };
        const results = await Promise.allSettled([closeHttp(), drain()]);
        sqlite.close();
        for (const result of results) if (result.status === 'rejected') throw result.reason;
      })();
      return closing;
    },
  };
  // Capabilities are explicit non-serializable host seams, separate from the
  // historical public readiness shape (port/origin/urls/databasePath/close).
  Object.defineProperties(api, Object.fromEntries(Object.entries({
    requestHandler, handleUpgrade, setSecureControllerStatus,
    getSecureControllerStatus: () => structuredClone(secureStatus),
    pauseAllForSystem: reason => orchard.pauseAllForSystem(reason),
    realtimeDiagnostics: code => orchard.diagnostics(code),
  }).map(([name, value]) => [name, { value }])));
  return api;
}
