import { distance } from '../../../ui/party/games/void-deck-cats/block.mjs';
import { moonReel } from '../../../ui/party/games/void-deck-cats/night-canal.mjs';
import { noise } from './reactions.mjs';

function pull(s, g, c, reel) {
  const { i, ring, caught, aligned, perfect } = reel;
  // Give a press seen on the last lit frame time to reach the host.
  // A hurried tug winds back for its own cat only. Friends can still help.
  if (caught || c.reelUntil > s.t || g.at[i] === s.t) return;
  const prior = moonReel({ ...s, t: s.t - 150 }, g, i);
  g.at[i] = s.t;
  if (!aligned && !prior.aligned) {
    c.reelUntil = s.t + 650;
    g.miss[i] = Math.min(3, g.miss[i] + 1);
    noise(s, ring, 'splash', '', 520, c.id);
    return;
  }
  g.hit |= 1 << i;
  g.score++;
  c.help++;
  if (perfect || prior.perfect) {
    g.star |= 1 << i;
    noise(s, ring, 'bell', '', 1150, c.id);
  } else noise(s, ring, 'ding', '', 940, c.id);
}

export const canal = {
  start: () => ({ score: 0, hit: 0, star: 0, miss: [0, 0, 0], at: [0, 0, 0] }),
  view: (s, g) => ({ ...g, miss: [...g.miss], at: g.at.map((t) => (s.t - t < 1300 ? t : 0)) }),
  prompt(s, g, c) {
    for (let i = 0; i < 3; i++) {
      if (g.hit & (1 << i)) continue;
      const { bank, post } = moonReel(s, g, i);
      if (distance(c, post) <= 123 || distance(c, bank) <= 80)
        return { act: 'festival', label: c.reelUntil > s.t ? 'Reel…' : 'Tug', key: 'moon' + i, spot: post };
    }
    return null;
  },
  paw(s, g, c, key) {
    pull(s, g, c, moonReel(s, g, +key.at(-1)));
  },
  call(s, g, c, splash) {
    if (!splash || c.on !== 'boat') return;
    // The lines stay far enough apart that a wake can never hit two.
    for (let i = 0; i < 3; i++) {
      const reel = moonReel(s, g, i);
      if (!reel.caught && distance(c, reel.ring) <= 205) {
        pull(s, g, c, reel);
        return;
      }
    }
  },
};
