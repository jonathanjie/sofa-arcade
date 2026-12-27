import { followPan, screenPan, stereo } from '../../kit/spatial.mjs';
import { BELL, NEST, SEAT, clamp, distance } from './block.mjs';
import { FLAG } from './districts.mjs';
import { karungGuni, callDelay, collectorCry, hornTimes, squeezes } from './karung-guni.mjs';
import { plan } from './plan.mjs';

// One MP3, one decode. The beds were crossfaded at the sample boundary
// before encoding. Leave a guard interval between every cut in the reel.
const cuts = {
  street: [0, 19.68],
  kopi: [19.88, 5.75],
  cups: [25.83, 1.34],
  market: [27.37, 8.68],
  water: [36.25, 11.96],
  tree: [48.41, 5.87],
  rain: [54.48, 6.75],
  wheel: [61.43, 7.54],
  horn: [69.17, 0.185],
  honk: [69.555, 0.213],
  shout: [69.968, 2.34],
  reply: [72.508, 3.1],
  last: [75.808, 3.53],
  school: [79.538, 7.54],
  skin: [87.278, 0.968],
  rim: [88.446, 0.593],
  wood: [89.239, 0.355],
  brass: [89.794, 2.196],
  plop: [92.19, 0.618],
};

export const soundReel = '/assets/party/void-deck-cats/angsana.mp3';

// An event is panned to the pictured emitter. On a cold start the camera
// can be a frame behind, so centre the listener on the players until then.
export function panOf(spot, s, camera) {
  if (!spot) return 0;
  if (camera?.w && camera?.k) return screenPan(spot, camera);
  const cats = s.cats || [];
  if (!cats.length) return 0;
  let lo = Infinity,
    hi = -Infinity;
  for (const p of cats) {
    lo = Math.min(lo, p.x);
    hi = Math.max(hi, p.x);
  }
  return screenPan(spot, { x: (lo + hi) / 2, z: 0, sin: 0, cos: 1, k: 1, w: Math.max(1340, hi - lo + 840) });
}

// The TV has many listeners. Keep one voice per source and normalise
// simultaneous districts. Never play sixteen copies of the same market.
function reach(cats, spot, radius) {
  let d = radius;
  for (const cat of cats) d = Math.min(d, distance(cat, spot));
  const x = 1 - d / radius;
  return x * x * (3 - 2 * x);
}

export function streetMix(s) {
  const { STREETS, LAKE } = plan(s);
  const dusk = clamp(s.dusk / 1000, 0, 1);
  const cats = s.won ? [s.kaya] : s.cats;
  const spot = (key, x, z) => ({ x: STREETS[key].x + x, z: STREETS[key].z + z });
  const market = spot(1, 885, 510);
  const garden = spot(3, 879, 696);
  const square = spot(4, 895, 590);
  const school = spot(2, 920, 601);
  const practice = s.band.phase === 'show' || s.band.phase === 'echo';
  const uncle = karungGuni(s);
  const cart = uncle ? reach(cats, uncle, 1430) : 0;
  // As the cart coasts to a crawl for a call, the bottles settle too.
  const coasting = uncle && hornTimes.some((ms) => {
    const age = uncle.elapsed - ms;
    return age >= -440 && age < callDelay + 2880;
  });
  const quieter = s.parade ? 0.48 : practice ? 0.56 : 1;
  const nearby = [
    ['kopi', BELL, 0.045 * reach(cats, BELL, 1210), 0.94],
    ['market', market, (s.lights & FLAG.market ? 0.06 : 0.105) * reach(cats, market, 1330), 0.96],
    ['water', LAKE, (s.boat.on ? 0.134 : 0.111) * reach(cats, LAKE, 1290), 0.97],
    ['school', school, (practice ? 0.012 : 0.076) * reach(cats, school, 1250), 1],
    ['tree', garden, 0.052 * reach(cats, garden, 1250) + 0.026 * dusk, 0.94 + 0.08 * dusk],
  ];
  const rooms = nearby.reduce((total, [, , gain]) => total + Math.min(gain / 0.028, 1), 0);
  const trim = quieter / Math.sqrt(Math.max(1, rooms * 0.71));
  for (const bed of nearby) bed[2] *= trim;
  const rain = s.rain ? reach(cats, NEST, 1810) : 0;
  nearby.push(
    ['street', null, 0.043 * quieter * (1 - dusk * 0.69) * (1 - rain * 0.58), 1 - dusk * 0.08],
    ['rain', NEST, 0.113 * rain * quieter, 1.01],
    ['wheel', uncle, (coasting ? .035 : .066) * cart * quieter, (coasting ? .82 : .92) + .055 * Math.cos(s.t * .0016)],
  );
  return { nearby, practice, square, cats };
}

// The horn and call follow the cart's clock. Joining late or unpausing in
// the middle of a visit never plays a queue of missed calls.
export function cries(uncle, delta) {
  if (!uncle || delta <= 0 || delta > 450) return [];
  const hits = [];
  for (const [i, t] of hornTimes.entries()) {
    const age = uncle.elapsed - t;
    const name = collectorCry(uncle.pass, i);
    for (const [when, key] of [
      ...squeezes.map((ms, j) => [ms, j % 2 ? 'honk' : 'horn']),
      [callDelay, name],
    ]) {
      if (age >= when && age - delta < when && age - when < 225) hits.push(key);
    }
  }
  return hits;
}

/** Each channel connects only to the host effects fader. Reverb is a
 * short series of filtered reflections off the pillars, reserved for the
 * collector's horn and unamplified street cry. */
export function soundscape(master, reel, tone, rustle) {
  const ac = master.context;
  const beds = new Map();
  const voices = new Set();
  const times = new Map();
  let clock, tick, camera, room, scene;
  const returns = [];
  function reflections() {
    if (returns.length || !ac.createDelay) return;
    for (const [seconds, pan, level] of [
      [0.082, -0.41, 0.211],
      [0.147, 0.39, 0.142],
      [0.257, -0.15, 0.085],
    ]) {
      const delay = ac.createDelay(0.3);
      delay.delayTime.value = seconds;
      const wall = ac.createBiquadFilter();
      wall.type = 'lowpass';
      wall.frequency.value = 2350;
      const gain = ac.createGain();
      gain.gain.value = level;
      const channel = stereo(master, pan);
      delay.connect(wall);
      wall.connect(gain);
      gain.connect(channel);
      returns.push({ delay, wall, gain, channel });
    }
  }
  function sample(name, pan, rate, volume, loop, echoes = false, start = ac.currentTime) {
    const [offset, duration] = cuts[name];
    const source = ac.createBufferSource();
    const level = ac.createGain();
    const channel = stereo(master, pan);
    const voice = { source, channel, level, name };
    level.gain.value = volume;
    source.buffer = reel;
    source.playbackRate.value = rate;
    source.connect(level);
    level.connect(channel);
    if (echoes) {
      reflections();
      for (const r of returns) level.connect(r.delay);
    }
    voices.add(voice);
    source.onended = () => {
      voices.delete(voice);
      source.disconnect();
      level.disconnect();
      channel.disconnect();
    };
    if (loop) {
      source.loop = true;
      source.loopStart = offset;
      source.loopEnd = offset + duration;
      source.start(start, offset + (((scene.t / 1000) * rate) % duration));
    } else source.start(start, offset, duration);
    return voice;
  }
  function fade(voice, seconds) {
    if (voice.ending) return;
    voice.ending = true;
    const now = ac.currentTime;
    voice.level.gain.cancelScheduledValues(now);
    voice.level.gain.setTargetAtTime(0, now, seconds / 5);
    voice.source.stop(now + seconds);
  }
  function quiet() {
    for (const voice of voices) fade(voice, 0.075);
    beds.clear();
    room = clock = tick = null;
  }
  function pan(spot) {
    return panOf(spot, scene, camera);
  }
  function bed(name, spot, volume, rate) {
    let voice = beds.get(name);
    if (volume < 0.0018) {
      if (voice) {
        fade(voice, name === 'rain' ? 0.86 : 0.53);
        beds.delete(name);
      }
      return;
    }
    const side = pan(spot) * (name === 'wheel' ? 1 : 0.58);
    if (!voice) {
      voice = sample(name, side, rate, 0, true);
      beds.set(name, voice);
    }
    const now = ac.currentTime;
    const entering = name === 'rain' ? 0.57 : 0.32;
    voice.level.gain.setTargetAtTime(volume, now, entering);
    voice.source.playbackRate.setTargetAtTime(rate, now, 0.34);
    followPan(voice.channel, side, 0.18);
  }
  // The little sounds use irregular rests. A player may recognise the
  // activity after a few minutes without hearing a looping sequence.
  function scatter(name, period, spot, radius, play) {
    const now = scene.t;
    const next = times.get(name);
    if (next === undefined) {
      times.set(name, now + period * 0.33);
      return;
    }
    if (now < next) return;
    const n = Math.sin((now + period) * 0.0073);
    times.set(name, now + period * (1 + 0.28 * n));
    const local = reach(room.cats, spot, radius);
    if (local > 0.07) play(pan(spot), local, n);
  }
  function details() {
    if (room.practice || scene.won) return;
    scatter('cups', 14500, BELL, 1300, (p, v, n) => sample('cups', p, 1.05 + n * 0.09, 0.113 * v, false));
    scatter('chess', 7700, SEAT, 950, (p, v, n) => {
      // A xiangqi piece clacks onto a marble table, then its neighbour slides.
      tone(master, p, 541, 324, 0.071, 0.069 * v);
      tone(master, p, 1431, 1066, 0.046, 0.031 * v, 0.006);
      rustle(p, 836, 0.22, 0.049 * v, 0.42 + n * 0.19);
    });
    if (scene.water)
      scatter('jet', 2350, plan(scene).TAP, 1250, (p, v, n) => {
        rustle(p, 3280, 0.83, 0.056 * v);
        tone(master, p, 729, 1470 + n * 113, 0.16, 0.022 * v, 0.13);
      });
    if (scene.rain)
      scatter('drip', 3170, NEST, 1560, (p, v, n) => {
        tone(master, p + 0.17 * n, 651, 1579 + n * 219, 0.098, 0.042 * v);
        rustle(p, 3145, 0.117, 0.062 * v, 0.052);
      });
    const pilot = scene.cats.find((c) => c.id === scene.boat.on);
    if (pilot?.walk > 14)
      scatter('oar', 2040, scene.boat, 1110, (p, v, n) => {
        rustle(p, 593, 0.38, 0.106 * v);
        tone(master, p, 287, 187 + n * 32, 0.21, 0.029 * v, 0.032, 'triangle');
      });
    if (scene.lights)
      scatter('paper', 9500, room.square, 1130, (p, v, n) => {
        rustle(p, 3760, 0.37, 0.057 * v);
        rustle(p - 0.15 * n, 2800, 0.42, 0.049 * v, 0.16);
        tone(master, p, 1570, 1562, 1.3, 0.012 * v, 0.34);
      });
  }
  return {
    quiet,
    strike(name, side, rate, level) {
      sample(name, side, rate, level, false);
    },
    update(s, lens) {
      if (s.t < clock || (scene && scene.layout !== s.layout)) {
        quiet();
        times.clear();
      }
      const dt = clock == null ? 0 : s.t - clock;
      clock = s.t;
      camera = lens;
      scene = s;
      if (!s.cats.length) {
        quiet();
        return;
      }
      const cart = karungGuni(s);
      for (const name of cries(cart, dt)) {
        const d = reach(s.cats, cart, 2240);
        if (d < 0.015) continue;
        const horn = name === 'horn' || name === 'honk';
        const gain = (horn ? 0.147 : 0.22) * d * (s.band.phase === 'show' ? 0.33 : 1);
        sample(name, pan(cart), 1, gain, false, true);
      }
      if (tick != null && s.t - tick < 120) return;
      tick = s.t;
      room = streetMix(s);
      for (const layer of room.nearby) bed(...layer);
      details();
    },
    dispose() {
      quiet();
      for (const path of returns) for (const node of Object.values(path)) node.disconnect();
      returns.length = 0;
      times.clear();
      scene = null;
    },
  };
}
