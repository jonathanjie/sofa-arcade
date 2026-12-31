/** When things happen in the moments nobody can hurry. The host, the TV and the phones all count from the same start, in milliseconds. */

/** The quake: the screen everyone waited for, then bells, shaking, silence and a look inside. */
export const QUAKE_AT = Object.freeze({ shut: 0, bells: 3_000, shake: 4_000, still: 7_000, look: 9_000, end: 16_500 });
/** As the camera settles, morning light passes from the linen to the cloth lying apart (John 20:6–7). */
export function firstLight(t, still) {
  const progress = still ? 1 : Math.min(1, Math.max(0, (t - QUAKE_AT.look - 2_500) / 4_000));
  return progress * progress * (3 - 2 * progress);
}
/** The ending. `locks` are the five looks at a lock that did not break. */
export const ENDING_AT = Object.freeze({
  shut: 0, people: 1_000, screen: 2_500, locks: Object.freeze([4_500, 6_000, 7_500, 9_000, 10_500]), count: 12_000, here: 14_500, light: 16_500, peace: 18_000, end: 26_000,
});
/** One by one the friends recoil, then at “Peace” they lower their hands. */
export function recoil(t, seat) {
  const start = ENDING_AT.light + 250 + seat * 60;
  const release = ENDING_AT.peace + 240 + seat * 80;
  return Math.max(0, Math.min(1, (t - start) / 500, (release + 800 - t) / 800));
}
/** Over the empty lane. */
export const PAST_AT = Object.freeze({ who: 1_500, jesus: 5_500, end: 14_000 });
/** The last watch goes quiet one sound at a time, once every hand is on a lock. */
export const HUSH_AT = Object.freeze({ music: 0, crickets: 2_000, birds: 4_000, end: 6_000 });

/** Phones go dark and say "Look up" at two moments only. */
export const isDark = ({ stage, t }) => (stage === 'quake' && t >= QUAKE_AT.shake) || stage === 'ending';

/** Pictures of a story page drawn before the next place is built behind it, so the page is up first. */
export const READY_FRAMES = 4;

/** A knock repeats this often until somebody answers it. */
export const KNOCK_MS = 6_000;
const TAP_MS = 260;
const REST_MS = 620;
/** When each tap falls. `[2, 1, 3]` is two taps, one tap and three taps. */
export function tapTimes(groups) {
  let at = 300;
  return groups.map(count => { const times = Array.from({ length: count }, (_, n) => at + n * TAP_MS); at += count * TAP_MS + REST_MS; return times; });
}
/** How many taps of each group have been heard, `t` milliseconds into a knock. */
export const heard = (groups, t) => tapTimes(groups).map(times => times.filter(at => at <= t).length);
