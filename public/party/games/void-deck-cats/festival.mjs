import { home, garden } from './night-garden.mjs';
import { market, school } from './night-court.mjs';
import { canal } from './night-canal.mjs';

export const stalls = [home, market, school, garden, null, canal];
// The album belongs to the browser. Only the host can award a stamp,
// and the album never unlocks a puzzle or crosses the wire.
export const albumStreets = stalls.flatMap((stall, i) => (stall ? [i] : []));
const albumKey = 'sofa-angsana-stamps';
const eligible = albumStreets.reduce((mask, i) => mask | (1 << i), 0);
let pocket = 0;
export function collectStamps(night) {
  let saved = 0;
  try {
    saved = Number(localStorage.getItem(albumKey)) & eligible;
  } catch {
    // Offline files and private tabs can keep playing from memory.
  }
  pocket |= saved;
  for (const i of night?.stamps ?? []) if (stalls[i]) pocket |= 1 << i;
  if (saved !== pocket) {
    try {
      localStorage.setItem(albumKey, String(pocket));
    } catch {
      // Keep the collection for this visit.
    }
  }
  return pocket;
}
export const keepsakes = (mask) => albumStreets.map((i) => 'seal-' + i + '-' + (mask & (1 << i) ? 3 : 'blank'));

export const festival = (s) => !!s.night?.at && !s.parade && s.night.stamps.length < s.night.order.length;
export const openStall = (s, i) => festival(s) && s.night.games[i]?.score < 3;

// On TV, follow the occupied stalls. When the cats set off again, show
// the remaining choices so that an unvisited street is easy to find.
export function festivalSpotlight(s, world) {
  const open = s.night.order.filter((i) => openStall(s, i));
  const occupied = open.filter((i) => s.cats.some((cat) => world.district(cat).index === i));
  const choices = occupied.length ? occupied : open;
  return choices[Math.floor((s.t - s.night.at) / 6500) % choices.length];
}

export function stallTarget(s, i, me) {
  return openStall(s, i) ? stalls[i].target(s, s.night.games[i], me) : null;
}

// Lazily build only this afternoon's stalls. Reuse them for a rematch on
// the same layout and retire each one as soon as the procession starts.
export function fairground(kit, scene, world) {
  const rigs = new Map();
  return (s, t, still, visible) => {
    const night = s.night?.at && !s.parade ? s.night : null;
    if (night) for (const i of night.order) {
      if (!rigs.has(i)) rigs.set(i, stalls[i].build(kit, scene, world));
    }
    for (const [i, draw] of rigs) draw(s, night?.games[i], t, still, visible);
  };
}

export function drawStalls(c, s, t, still, place) {
  if (!s.night?.at || s.parade) return;
  for (const i of s.night.order) stalls[i].paper(c, s, s.night.games[i], t, still, place);
}
