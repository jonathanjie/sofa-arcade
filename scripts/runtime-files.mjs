/** Explicit delivery inputs. Authority modules never belong in BROWSER_FILES. */
import { lstat, realpath } from 'node:fs/promises';
import path from 'node:path';
import { GRAVITY_BROWSER_FILES, GRAVITY_ASSET_FILES, GRAVITY_HOST_FILES } from '../server/gravity-orchard-delivery.mjs';
import { PARTY_BROWSER_FILES, PARTY_HOST_FILES } from '../server/party-delivery.mjs';

export const BROWSER_FILES = Object.freeze([
  ...GRAVITY_BROWSER_FILES,
  ...PARTY_BROWSER_FILES,
  { url: '/app.js', source: 'ui/app.js' },
  { url: '/shelf.mjs', source: 'ui/shelf.mjs' },
  { url: '/shelf.css', source: 'ui/shelf.css' },
  { url: '/media/shelf/fraunces-LICENSE.txt', source: 'ui/media/shelf/fraunces-LICENSE.txt' },
  { url: '/media/shelf/fraunces.woff2', source: 'ui/media/shelf/fraunces.woff2' },
  { url: '/media/shelf/borrowed-minutes.webp', source: 'ui/media/shelf/borrowed-minutes.webp' },
  { url: '/media/shelf/afterglow-market.webp', source: 'ui/media/shelf/afterglow-market.webp' },
  { url: '/media/shelf/last-ninety-seconds.webp', source: 'ui/media/shelf/last-ninety-seconds.webp' },
  { url: '/media/shelf/footprints-at-midnight.webp', source: 'ui/media/shelf/footprints-at-midnight.webp' },
  { url: '/media/shelf/nunito-sans-LICENSE.txt', source: 'ui/media/shelf/nunito-sans-LICENSE.txt' },
  { url: '/media/shelf/nunito-sans.woff2', source: 'ui/media/shelf/nunito-sans.woff2' },
  { url: '/styles.css', source: 'ui/styles.css' },
  { url: '/ensemble.mjs', source: 'ui/ensemble.mjs' },
  ...['reed','felt','pluck','low','porch'].map(name => ({ url: `/media/ensemble/${name}.mp3`, source: `ui/media/ensemble/${name}.mp3` })),
  { url: '/audio.js', source: 'ui/audio.js' },
  { url: '/score.mjs', source: 'ui/score.mjs' },
  { url: '/motion.js', source: 'ui/motion.js' },
  { url: '/motion.css', source: 'ui/motion.css' },
  { url: '/board-view.mjs', source: 'ui/board-view.mjs' },
  { url: '/board-view.css', source: 'ui/board-view.css' },
  { url: '/action-queue.mjs', source: 'ui/action-queue.mjs' },
  { url: '/transport.mjs', source: 'ui/transport.mjs' },
  { url: '/room-client.mjs', source: 'ui/room-client.mjs' },
  { url: '/collection-game.mjs', source: 'ui/collection-game.mjs' },
  { url: '/collection-load.mjs', source: 'ui/collection-load.mjs' },
  { url: '/collection-tutorial.mjs', source: 'ui/collection-tutorial.mjs' },
  { url: '/engine.mjs', source: 'game/engine.mjs' },
  { url: '/games/catalog.mjs', source: 'games/catalog.mjs' },
  { url: '/games/odd-laws-society/catalog.mjs', source: 'games/odd-laws-society/catalog.mjs' },
  { url: '/games/odd-laws-society/preview.mjs', source: 'games/odd-laws-society/preview.mjs' },
  { url: '/games/odd-laws-society/rules.mjs', source: 'games/odd-laws-society/rules.mjs' },
  { url: '/games/odd-laws-society/errors.mjs', source: 'games/odd-laws-society/errors.mjs' },
  ...['score.mjs', 'effects.mjs'].map(file => ({
    url: `/media/sofa-menu/${file}`, source: `ui/media/sofa-menu/${file}`,
  })),
  ...['score.mjs', 'effects.mjs'].map(file => ({
    url: `/media/odd-laws-society/${file}`, source: `ui/media/odd-laws-society/${file}`,
  })),
  ...[
    'index.mjs', 'shared.mjs', 'graphics.mjs', 'motion.mjs', 'drawers.mjs',
    'tv.mjs', 'phone.mjs', 'tutorial.mjs', 'view.css', 'tv.css', 'phone.css', 'tutorial.css',
  ].map(file => ({ url: `/games/odd-laws-society/${file}`, source: `ui/games/odd-laws-society/${file}` })),
].map(Object.freeze));

export const SERVER_FILES = Object.freeze([
  ...GRAVITY_HOST_FILES,
  ...PARTY_HOST_FILES,
  'server/lan.mjs',
  'server/rooms.mjs',
  'game/engine.mjs',
  'games/catalog.mjs',
  'games/registry.mjs',
  'games/odd-laws-society/engine.mjs',
  'games/odd-laws-society/projection.mjs',
  'drizzle/0000_green_thunderbolts.sql',
]);

export const ASSET_FILES = Object.freeze([
  ...GRAVITY_ASSET_FILES,
  'public/assets/odd-laws-cover.webp',
  'public/assets/qrcode.js',
  'public/assets/qrcode-LICENSE.txt',
  // The full-size PNGs are retained as art references in the checkout.
  'public/assets/characters-1536.webp',
  'public/assets/characters.webp',
  'public/assets/odd-laws-cover-560.webp',
  'public/assets/sofa-room-1200.webp',
  'public/assets/sofa-room-1536.webp',
  'public/assets/sofa-room-640.webp',
  'public/favicon.svg',
  'public/manifest.webmanifest',
  // Exact WS4 runtime image closure, plus its retained distribution notice.
  'public/assets/odd-laws-society/buildings/button-workshop.webp',
  'public/assets/odd-laws-society/buildings/clockwork-studio.webp',
  'public/assets/odd-laws-society/buildings/community-garden.webp',
  'public/assets/odd-laws-society/buildings/concert-pavilion.webp',
  'public/assets/odd-laws-society/buildings/corner-shop.webp',
  'public/assets/odd-laws-society/buildings/debate-hall.webp',
  'public/assets/odd-laws-society/buildings/grand-bazaar.webp',
  'public/assets/odd-laws-society/buildings/grand-clock.webp',
  'public/assets/odd-laws-society/buildings/high-court.webp',
  'public/assets/odd-laws-society/buildings/lala-monument.webp',
  'public/assets/odd-laws-society/buildings/night-market.webp',
  'public/assets/odd-laws-society/buildings/observatory.webp',
  'public/assets/odd-laws-society/buildings/opera-house.webp',
  'public/assets/odd-laws-society/buildings/petition-kiosk.webp',
  'public/assets/odd-laws-society/buildings/pocket-theatre.webp',
  'public/assets/odd-laws-society/buildings/public-library.webp',
  'public/assets/odd-laws-society/buildings/quilt-bridge.webp',
  'public/assets/odd-laws-society/buildings/tea-stall.webp',
  'public/assets/odd-laws-society/buildings/button-workshop-256.webp',
  'public/assets/odd-laws-society/buildings/clockwork-studio-256.webp',
  'public/assets/odd-laws-society/buildings/community-garden-256.webp',
  'public/assets/odd-laws-society/buildings/concert-pavilion-256.webp',
  'public/assets/odd-laws-society/buildings/corner-shop-256.webp',
  'public/assets/odd-laws-society/buildings/debate-hall-256.webp',
  'public/assets/odd-laws-society/buildings/grand-bazaar-256.webp',
  'public/assets/odd-laws-society/buildings/grand-clock-256.webp',
  'public/assets/odd-laws-society/buildings/high-court-256.webp',
  'public/assets/odd-laws-society/buildings/lala-monument-256.webp',
  'public/assets/odd-laws-society/buildings/night-market-256.webp',
  'public/assets/odd-laws-society/buildings/observatory-256.webp',
  'public/assets/odd-laws-society/buildings/opera-house-256.webp',
  'public/assets/odd-laws-society/buildings/petition-kiosk-256.webp',
  'public/assets/odd-laws-society/buildings/pocket-theatre-256.webp',
  'public/assets/odd-laws-society/buildings/public-library-256.webp',
  'public/assets/odd-laws-society/buildings/quilt-bridge-256.webp',
  'public/assets/odd-laws-society/buildings/tea-stall-256.webp',
  'public/assets/odd-laws-society/characters/jon-acting.webp',
  'public/assets/odd-laws-society/characters/jon-celebrate.webp',
  'public/assets/odd-laws-society/characters/jon-disappointed.webp',
  'public/assets/odd-laws-society/characters/jon-idle.webp',
  'public/assets/odd-laws-society/characters/jon-thinking.webp',
  'public/assets/odd-laws-society/characters/lala-celebrate.webp',
  'public/assets/odd-laws-society/characters/lala-idle.webp',
  'public/assets/odd-laws-society/characters/lala-stamp.webp',
  'public/assets/odd-laws-society/characters/lala-thinking.webp',
  'public/assets/odd-laws-society/characters/lydia-acting.webp',
  'public/assets/odd-laws-society/characters/lydia-celebrate.webp',
  'public/assets/odd-laws-society/characters/lydia-disappointed.webp',
  'public/assets/odd-laws-society/characters/lydia-idle.webp',
  'public/assets/odd-laws-society/characters/lydia-thinking.webp',
  'public/assets/odd-laws-society/characters/jon-acting-256.webp',
  'public/assets/odd-laws-society/characters/jon-celebrate-256.webp',
  'public/assets/odd-laws-society/characters/jon-disappointed-256.webp',
  'public/assets/odd-laws-society/characters/jon-idle-256.webp',
  'public/assets/odd-laws-society/characters/jon-thinking-256.webp',
  'public/assets/odd-laws-society/characters/lala-celebrate-256.webp',
  'public/assets/odd-laws-society/characters/lala-idle-256.webp',
  'public/assets/odd-laws-society/characters/lala-stamp-256.webp',
  'public/assets/odd-laws-society/characters/lala-thinking-256.webp',
  'public/assets/odd-laws-society/characters/lydia-acting-256.webp',
  'public/assets/odd-laws-society/characters/lydia-celebrate-256.webp',
  'public/assets/odd-laws-society/characters/lydia-disappointed-256.webp',
  'public/assets/odd-laws-society/characters/lydia-idle-256.webp',
  'public/assets/odd-laws-society/characters/lydia-thinking-256.webp',
  'public/assets/odd-laws-society/guilds/civic.svg',
  'public/assets/odd-laws-society/guilds/commerce.svg',
  'public/assets/odd-laws-society/guilds/craft.svg',
  'public/assets/odd-laws-society/guilds/culture.svg',
  'public/assets/odd-laws-society/laws/diversity-parade.svg',
  'public/assets/odd-laws-society/laws/everything-is-art.svg',
  'public/assets/odd-laws-society/laws/fashionable-streets.svg',
  'public/assets/odd-laws-society/laws/honest-wages.svg',
  'public/assets/odd-laws-society/laws/industrial-pride.svg',
  'public/assets/odd-laws-society/laws/mandatory-applause.svg',
  'public/assets/odd-laws-society/laws/open-tender.svg',
  'public/assets/odd-laws-society/laws/public-grants.svg',
  'public/assets/odd-laws-society/laws/public-service-day.svg',
  'public/assets/odd-laws-society/laws/shop-local.svg',
  'public/assets/odd-laws-society/laws/small-shop-supremacy.svg',
  'public/assets/odd-laws-society/laws/workshop-week.svg',
  'public/assets/odd-laws-society/manifest.json',
  'public/assets/odd-laws-society/props/coin.svg',
  'public/assets/odd-laws-society/props/envelope-open.svg',
  'public/assets/odd-laws-society/props/envelope-sealed.svg',
  'public/assets/odd-laws-society/props/influence.svg',
  'public/assets/odd-laws-society/props/stamp.svg',
  'public/assets/odd-laws-society/props/street-glow.svg',
  'public/assets/odd-laws-society/LICENSE-NOTES.md',
]);

/** No directory walk: adding a source/test beside a runtime file never ships it. */
export async function runtimeFiles(root) {
  const files = [...new Set([
    'start-sofa.command', 'scripts/lan-server.mjs', 'ui/index.html', 'ui/party/join.html', 'docs/LAN.md', 'docs/PARTY_CONTRACT.md', 'docs/third-party/goofyfish-LICENSE.txt', 'docs/third-party/three-LICENSE.txt',
    ...SERVER_FILES, ...BROWSER_FILES.map(entry => entry.source), ...ASSET_FILES,
  ])].sort();
  for (const file of files) await checkedRuntimePath(root, file);
  return files;
}

/** Reject escaped/symlinked inputs as well as accidental private-path additions. */
export async function checkedRuntimePath(root, relative) {
  if (typeof relative !== 'string' || !relative || relative.includes('\\') ||
      path.posix.isAbsolute(relative) || relative.split('/').some(part => !part || part === '.' || part === '..') ||
      /(^|\/)(?:\.git|\.env[^/]*|\.sofa-lan|node_modules|fixtures|tests?|evidence|sources|fragments|audio-evidence)(?:\/|$)/i.test(relative) ||
      /(?:\.test\.[cm]?js|\.(?:sqlite|sqlite3|db)(?:-wal|-shm)?|\.pem)$/i.test(relative)) {
    throw new Error(`Unsafe runtime entry: ${relative}`);
  }
  const base = await realpath(root);
  const candidate = path.resolve(base, relative);
  const info = await lstat(candidate);
  const actual = await realpath(candidate);
  if (!info.isFile() || actual !== candidate || !actual.startsWith(base + path.sep)) {
    throw new Error(`Runtime entry must be a regular file inside the checkout: ${relative}`);
  }
  return candidate;
}
