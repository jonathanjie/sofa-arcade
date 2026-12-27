import { brushKit, comboBar } from '../../../media/sofa-menu/score.mjs';
import { rng } from './paint.mjs';
import { catStyle } from './wardrobe.mjs';
import { stereo } from '../../kit/spatial.mjs';
import { soundReel, soundscape, panOf } from './ambience.mjs';

const streetTake = '/assets/party/void-deck-cats/kopi.mp3';
const meows = '/assets/party/void-deck-cats/call.mp3';

// Angsana's piano and guitar play straight eighths. The sung-out D–C
// answer belongs to the lobby. Listen for it again on the night walk.
// All five movements share F with the recorded street band.
const C = 60, D = 62, E = 64, F = 65, G = 67, A = 69, Bb = 70, B = 71;
const c = 72, d = 74, e = 76, f = 77, g = 79;
const H = '-', R = '.';
const f6 = [41,48,53,57,62], dm = [38,45,53,57,60], gm = [43,50,53,58,62];
const c9 = [36,43,52,58,62,40], am = [45,52,55,60,64], d7 = [38,45,54,60,62,42];
const bb = [46,41,53,57,62], fm = [45,48,53,57,60];
const first = [
  ['F6',    f6, [R,F, A, G, A, H, c, R]],
  ['Dm7',   dm, [d,H, c, H, H, R, A, F]],
  ['Gm7',   gm, [G,H, R, Bb,A, G, F, H]],
  ['C9',    c9, [E,H, H, R, D, C, R, E]],
  ['Am7',   am, [R,G, c, B, c, H, e, R]],
  ['D7',    d7, [d,H, A, H, H, R, 66,A]],
  ['Gm7',   gm, [Bb,A,G, H, D, H, G, R]],
  ['C9',    c9, [E,H, H, H, R, C, D, E]],
];
const lane = [
  ['Bbmaj7',bb, [F,H, H, A, Bb,c, d, H]],
  ['Bbm6', [46,41,53,55,61], [73,H,H, R, F, H, G, H]],
  ['F/A',   fm, [A,H, H, c, d, H, c, R]],
  ['Dm7',   dm, [A,H, R, G, F, H, D, H]],
  ['G9', [43,50,53,57,59], [R,G, B, d, H, H, A, H]],
  ['Gm7',   gm, [Bb,H,d, f, H, H, d, Bb]],
  ['C9',    c9, [c,H, H, Bb,G, H, E, H]],
  ['F6',    f6, [F,H, H, H, H, R, R, R]],
];
const returnTrip = [
  first[0], first[1],
  ['Gm7',   gm, [G,H, R, Bb,d, H, f, H]],
  ['C9',    c9, [e,H, H, H, d, c, R, G]],
  ['F/A',   fm, [A,c, d, c, A, H, G, H]],
  ['Gm7',   gm, [Bb,H,G, R, F, G, D, H]],
  ['F6',    f6, [F,H, H, H, H, R, R, R]],
  ['C9',    c9, [R,R, R, R, G, E, D, C]],
];

const supper = [
  ['Dm7',   dm, [A,H, d, e, f, H, d, R]],
  ['Am7',   am, [e,H, c, R, A, H, E, H]],
  ['Bbmaj7',bb, [F,H, A, Bb,d, H, Bb,R]],
  ['F/A',   fm, [c,H, H, A, G, F, R, C]],
  ['Gm7',   gm, [Bb,H,Bb,A, G, H, d, R]],
  ['D7',    d7, [A,H, 66,H, D, H, A, H]],
  ['Gm7',   gm, [G,Bb,d, H, g, f, d, H]],
  ['C9',    c9, [e,H, H, R, c, Bb,G, E]],
];

// Two-bar phrases lifted by the procession. The last move into the
// square is the only point in the run where the whole band marches.
const lanterns = [
  ['F6',    f6, [F,A, c, H, c, R, A, F]],
  ['Bbmaj7',bb, [Bb,H,d, H, f, H, d, Bb]],
  ['F/A',   fm, [A,c, f, H, e, R, d, c]],
  ['C9',    c9, [G,H, H, R, G, A, Bb,G]],
  ['Dm7',   dm, [A,H, d, e, f, H, e, d]],
  ['Gm7',   gm, [Bb,H,d, f, g, H, f, d]],
  ['C9',    c9, [e,d, c, H, G, H, E, H]],
  ['F6',    f6, [F,H, H, H, R, C, D, E]],
];

// A quiet guitar response to the twenty recorded bars on the street.
// The recording closes on F. Delay the first melody entrance a beat.
const porch = [
  ['F6',    f6, [R,R, A, H, c, H, d, c]],
  ['Dm7',   dm, [A,H, H, H, R, F, E, D]],
  ['Gm7',   gm, [G,H, H, R, D, H, F, G]],
  ['C9',    c9, [E,H, H, H, R, R, R, G]],
  ['F/A',   fm, [A,H, c, d, c, H, A, F]],
  ['Dm7',   dm, [D,H, H, R, F, H, E, D]],
  ['Gm7',   gm, [G,H, Bb,A, G, H, D, H]],
  ['C9',    c9, [E,H, H, H, H, R, R, R]],
];

function combo(rows, part, volume) {
  return rows.map((row, i) => {
    const bar = comboBar(row, part, i, true);
    return bar.events.map((note) => ({ ...note, level: note.level * volume }));
  });
}

// Keep the rain on the bass notes. Leave room for a kitten's call and
// the player's reply instead of trying to play over the shower.
const rain = lane.map(([, [bass, , low, mid, top], melody]) => {
  const notes = [{ instrument: 'bass', pitch: bass, beat: 0, duration: 2.9, level: .072 }];
  for (const [i, pitch] of [low, mid, top].entries()) {
    notes.push({ instrument: 'lute', pitch, beat: 1 + i * .5, duration: 1.5, level: .047 });
  }
  const reply = melody.filter(Number.isFinite);
  notes.push({ instrument: 'felt', pitch: reply[0], beat: 0, duration: 1.6, level: .076 });
  notes.push({ instrument: 'felt', pitch: reply.at(-1), beat: 2.5, duration: 1.35, level: .057 });
  return notes;
});

function score(title, bpm, bars, opening = false) {
  return {
    SCORE: {
      title,
      bpm,
      bars,
      beatsPerBar: 4,
      key: 'F major',
      suite: 'Angsana Close',
      preload: [brushKit, streetTake],
      kit: brushKit,
      ...(opening ? { opening: { url: streetTake, bars: 20, level: .45 } } : {}),
    },
    eventsForBar: (i) => bars[i % bars.length],
    eventsForEffect(name) {
      const chime = { join: [60, 65], count: [72], go: [65, 69, 72], win: [65, 69, 72, 77], move: [53] };
      if (!Object.hasOwn(chime, name)) return [];
      return chime[name].map((pitch, i) => ({
        pitch,
        instrument: 'pizzicato',
        beat: i * .125,
        duration: .47,
        level: .072,
      }));
    },
  };
}
const open = combo(first, 'A', .82);
const middle = combo(lane, 'B', .89);
const home = combo(returnTrip, 'A′', .83);
const night = combo(supper, 'A', .73);
const answer = combo(porch, 'B', .79).map((bar, i) =>
  bar.flatMap((note) => {
    const { instrument, beat, level } = note;
    if (instrument === 'felt') return [{ ...note, instrument: 'lute', level: level * 1.11 }];
    if (instrument === 'woodwind' && i < 4) return [{ ...note, instrument: 'felt', level: level * 1.43 }];
    if (instrument === 'kick' && beat !== 0) return [];
    if (instrument === 'kick' || instrument === 'rim' || instrument === 'sweep') return [{ ...note, level: level * .32 }];
    return [note];
  })
);
const procession = combo(lanterns, 'B', .84);
const refrain = combo(lanterns, 'A′', .83).map((bar) => {
  // A small drum picks up the half-beats behind the piano on the repeat.
  const drags = [1.5, 3.5].map((beat) => ({ instrument: 'rim', pitch: 60, beat, duration: .21, level: .04 }));
  return [...bar, ...drags].sort((a, b) => a.beat - b.beat);
});
export const themes = {
  lobby: score('Two Cups of Kopi', 100, [...open, ...middle, ...home]),
  // Twenty bars of the band, followed by eight bars on the porch.
  // The written performance covers every bar if the recording is missing.
  street: score('Under Block 328', 100, [...middle, ...open, ...home.slice(0, 4), ...answer], true),
  rain: score('Still raining, ah?', 86, rain),
  festival: score('Last Bus to Angsana', 108, [...night, ...combo(returnTrip, 'B', .73)]),
  walk: score('One more lantern', 116, [...procession, ...refrain]),
};
export const cue = (s) => (s.parade ? 'walk' : s.rain ? 'rain' : s.night?.at ? 'festival' : 'street');


function at(bus, delay, length, gain, pan = 0) {
  const ac = bus.context;
  const start = ac.currentTime + 0.004 + delay;
  const node = ac.createGain();
  node.gain.setValueAtTime(0.0001, start);
  node.gain.exponentialRampToValueAtTime(gain, start + 0.009);
  node.gain.exponentialRampToValueAtTime(0.0001, start + length);
  const channel = stereo(bus, pan);
  node.connect(channel);
  return { start, node, channel };
}
function tone(bus, pan, hz, hz2, length, gain = 0.11, delay = 0, type = 'sine') {
  const { start, node, channel } = at(bus, delay, length, gain, pan);
  const o = bus.context.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(hz, start);
  o.frequency.exponentialRampToValueAtTime(hz2, start + length * 0.72);
  o.connect(node);
  o.start(start);
  o.stop(start + length + 0.05);
  o.onended = () => {
    o.disconnect();
    node.disconnect();
    channel?.disconnect();
  };
}
async function read(ac, url) {
  try {
    const response = await fetch(url);
    if (response.ok) return await ac.decodeAudioData(await response.arrayBuffer());
  } catch {
    /* the synthesized mew also works offline */
  }
}
function noiseBuffer(ac) {
  const buffer = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate);
  const samples = buffer.getChannelData(0),
    rand = rng(328);
  for (let i = 0; i < samples.length; i++) samples[i] = (rand() * 2 - 1) * (0.81 + Math.cos(i / 1300) * 0.08);
  return buffer;
}

export function foley(sound, url = meows, streetUrl = soundReel) {
  let last = 0,
    previousTick = 0,
    source,
    master,
    shower,
    noise,
    call,
    context,
    estate,
    reel,
    retired = false;
  const throttle = new Map();
  // A paused scene can have a delayed answer or several notes scheduled
  // ahead. Retire its output permanently, keeping the decoded recordings.
  // A quick unmute must never reopen the old channel.
  function close(fade = true) {
    if (!master) return;
    hush();
    estate?.dispose();
    if (fade) {
      const now = context.currentTime;
      master.gain.setValueAtTime(1, now);
      master.gain.linearRampToValueAtTime(0, now + 0.02);
    } else master.disconnect();
    estate = master = null;
  }
  function warm() {
    const bus = !retired && sound.hostEffects?.();
    if (!bus) return;
    if (bus.context !== context) {
      close(false);
      reel = call = null;
      context = bus.context;
      const ac = context;
      noise = noiseBuffer(context);
      void read(ac, url).then((b) => {
        if (!retired && ac === context) call = b;
      });
      void read(ac, streetUrl).then((b) => {
        if (retired || ac !== context || !b) return;
        reel = b;
        if (master) estate = soundscape(master, reel, tone, rustle);
      });
    }
    if (!master) {
      master = context.createGain();
      master.connect(bus);
      if (reel) estate = soundscape(master, reel, tone, rustle);
    }
    return master;
  }
  function hush() {
    if (!source) return;
    shower.gain.setTargetAtTime(0, context.currentTime, 0.14);
    source.stop(context.currentTime + 0.67);
    source = null;
  }
  function rain() {
    if (source) return;
    source = context.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1350;
    shower = context.createGain();
    shower.gain.setValueAtTime(0, context.currentTime);
    shower.gain.linearRampToValueAtTime(0.068, context.currentTime + 1.95);
    source.connect(filter);
    filter.connect(shower);
    shower.connect(master);
    const [rainfall, gain] = [source, shower];
    rainfall.onended = () => {
      rainfall.disconnect();
      filter.disconnect();
      gain.disconnect();
    };
    source.start();
  }
  function rustle(pan, frequency, duration, level, delay = 0) {
    const { start, node, channel } = at(master, delay, duration, level, pan);
    const sh = context.createBufferSource(),
      filter = context.createBiquadFilter();
    sh.buffer = noise;
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    sh.connect(filter);
    filter.connect(node);
    sh.start(start, 0, duration);
    sh.onended = () => {
      filter.disconnect();
      node.disconnect();
      channel?.disconnect();
    };
  }
  function mew(pan, pitch, short, delay = 0, phone = false) {
    if (!call) {
      tone(master, pan, 446 * pitch, 894 * pitch, 0.282, 0.09, delay, 'triangle');
      tone(master, pan, 730 * pitch, 475 * pitch, 0.55, 0.09, delay + 0.175, 'triangle');
      return;
    }
    const sample = context.createBufferSource();
    sample.buffer = call;
    const channel = stereo(master, pan);
    const level = context.createGain();
    const receiver = phone && context.createBiquadFilter();
    level.gain.value = phone ? 0.21 : 0.285;
    if (receiver) {
      receiver.type = 'bandpass';
      receiver.frequency.value = 1420;
      receiver.Q.value = 0.85;
      sample.connect(receiver);
      receiver.connect(level);
    } else sample.connect(level);
    level.connect(channel);
    sample.playbackRate.value = pitch;
    sample.start(context.currentTime + delay, short ? 1.94 : 0.012, short ? 1 : 1.21);
    sample.onended = () => {
      sample.disconnect();
      if (receiver) receiver.disconnect();
      channel.disconnect();
      level.disconnect();
    };
  }
  function play(event, s, camera) {
    const { kind, who } = event;
    const pan = kind === 'home' || kind === 'parade' ? 0 : panOf(event, s, camera);
    const playTone = (...a) => tone(master, pan, ...a);
    const hit = (...a) => rustle(pan, ...a);
    if (kind === 'meow' || kind === 'reply' || kind === 'join' || kind === 'rally') {
      const look = s.cats.find((c) => c.id === who)?.look ?? 2;
      // Leave a breath before the answering voice. Otherwise the longest
      // low-pitched meow can still be sounding when the receiver comes up.
      const ringing = kind === 'meow' && s.events.some((e) => e.kind === 'receiver' && e.t === event.t);
      mew(
        pan,
        kind === 'reply' ? 1.45 : (ringing ? 1.06 : 0.89) + look * 0.022,
        ringing || event.n % 2 || kind === 'reply',
        kind === 'reply' ? 0.25 : 0,
      );
    } else if (kind === 'receiver') {
      // Contact click, a voice across the wire, then the coin return.
      hit(2540, 0.092, 0.091, 0.664);
      mew(pan, 1.42, true, 0.86, true);
      playTone(2388, 2330, 0.16, 0.025, 1.479);
      hit(1750, 0.086, 0.061, 1.529);
    } else if (kind === 'hop' || kind === 'pick') {
      playTone(383, kind === 'hop' ? 856 : 613, 0.28, 0.058, 0, 'triangle');
      hit(810, 0.085, 0.07);
    } else if (kind === 'ding' || kind === 'bell' || kind === 'plate') {
      const h = kind === 'bell' ? 1135 : kind === 'ding' ? 1630 : 670;
      playTone(h, h, 1.35, 0.109);
      playTone(h * 1.6, h * 1.6, 0.37, 0.049);
      if (kind === 'ding') playTone(h, h, 1.44, 0.093, 0.125);
    } else if (kind === 'tin') {
      const hz = 799 + (event.n % 5) * 63;
      hit(1890, 0.092, 0.16);
      for (const [r, g] of [
        [1, 0.067],
        [1.54, 0.031],
        [2.72, 0.014],
      ])
        playTone(hz * r, hz * r * 0.98, 0.38, g);
      hit(2600, 0.05, 0.07, 0.063);
    } else if (kind === 'yarn' || kind === 'orange') {
      hit(kind === 'yarn' ? 641 : 1220, 0.14, 0.089);
      playTone(kind === 'yarn' ? 134 : 227, 86, 0.108, 0.069);
    } else if (kind === 'kick' || kind === 'land' || kind === 'box' || kind === 'drop' || kind === 'caught') {
      hit(kind === 'box' ? 360 : 763, 0.25, 0.217);
      playTone(kind === 'kick' ? 159 : 121, 62, 0.224, 0.107);
      // A loose bell swings on landing. Keep it out of the echo puzzle
      // and let one clink cover a group landing together.
      if (
        kind === 'land' &&
        !s.parade &&
        (!s.band || s.band.phase === 'idle' || s.band.phase === 'jam') &&
        s.t - (throttle.get('collar') ?? -Infinity) > 720
      ) {
        const cat = s.cats.find((c) => c.id === who);
        if (cat && catStyle(cat.look, cat.style).neck === 1) {
          throttle.set('collar', s.t);
          const hz = 1960 + (cat.look % 5) * 45;
          playTone(hz, hz, 0.31, 0.034, 0.022);
          playTone(hz * 1.52, hz * 1.5, 0.18, 0.019, 0.024);
          playTone(hz, hz, 0.21, 0.018, 0.101);
        }
      }
    } else if (kind === 'wings' || kind === 'swat' || kind === 'skitter') {
      for (let i = 0; i < (kind === 'swat' ? 1 : 4); i++) hit(857 + i * 242, 0.145, 0.12, i * 0.078);
    } else if (kind === 'slide') {
      playTone(468, 963, 0.36, 0.056, 0.065);
      playTone(918, 285, 0.69, 0.067, 0.66);
      hit(1691, 0.61, 0.107, 0.76);
    } else if (kind === 'chill') {
      hit(3117, 0.23, 0.14);
      [1210, 1529, 1600, 1487, 1135, 1203].forEach((h, i) => playTone(h, h * 0.83, 0.113, 0.029, i * 0.057));
    } else if (kind === 'splash') {
      const drip = 0.9 + (event.n % 7) * 0.041;
      estate?.strike('plop', pan, drip, 0.135);
      hit(1667, 0.43, 0.129);
      for (let i = 0; i < 5; i++) playTone(449 + i * 29, 1000 + i * 127, 0.17, estate ? 0.024 : 0.039, i * 0.046);
    } else if (kind === 'pup') {
      playTone(1073, 1468, 0.18, 0.086);
      playTone(1203, 745, 0.23, 0.065, 0.112);
    } else if (kind === 'gong' || kind === 'clatter') {
      if (kind === 'gong') estate?.strike('brass', pan, 0.77, 0.16);
      hit(932, 0.38, 0.149);
      for (let i = 0; i < 5; i++) {
        const key = [195, 297, 411, 640, 863][i];
        playTone(key, key - 13, kind === 'gong' ? 2.1 : 0.48, 0.079 / (i + 1), kind === 'gong' ? 0 : i * 0.067);
      }
    } else if (kind.startsWith('drum')) {
      const n = Number(kind.at(-1));
      const key = [102, 198, 352][n];
      // Each painted drum has its own physical attack and a fixed pitch.
      // A synthesized body keeps the puzzle legible on a small speaker.
      estate?.strike(['skin', 'rim', 'wood'][n], pan, [0.87, 0.79, 1.21][n], [0.22, 0.15, 0.13][n]);
      playTone(key * 1.34, key, 0.56, estate ? 0.176 : 0.265, 0, 'triangle');
      hit(1072, 0.102, estate ? 0.1 : 0.23);
      playTone(key * 1.68, key * 1.42, 0.35, 0.078, 0.006);
    } else if (['parade', 'home', 'goal', 'gift', 'light', 'trick'].includes(kind)) {
      const line =
        kind === 'home' ? [392, 494, 587, 659, 784, 988, 1175] : kind === 'trick' ? [392, 523] : [523, 659, 784, 1047];
      line.forEach((h, i) => playTone(h, h, 0.76, 0.086, i * 0.135, 'triangle'));
    }
  }
  return {
    warm,
    update(s, paused = false, camera) {
      if (retired) return;
      if (s.t < previousTick) {
        close();
        last = 0;
        throttle.clear();
      }
      previousTick = s.t ?? previousTick;
      const enabled = !paused && warm();
      if (!enabled) close();
      else {
        if (s.rain && !estate) rain();
        else hush();
        estate?.update(s, camera);
      }
      // A quick rustle gives the same warning as a raised hand. A late
      // snapshot, a pause or a redraw can't repeat the start of a reach.
      for (const p of s.people ?? []) {
        if (!(p.reach > 0)) continue;
        const key = 'reach/' + p.id;
        const until = s.t + p.reach;
        if (throttle.get(key) === until) continue;
        throttle.set(key, until);
        if (!enabled || p.reach < 310) continue;
        const side = panOf(p, s, camera);
        rustle(side, 1920, .26, .112);
        tone(master, side, 218, 546, .21, .046, .014, 'triangle');
      }
      for (const event of s.events) {
        if (event.n <= last) continue;
        last = event.n;
        if (!enabled || s.t - event.t > 285) continue;
        const key = event.kind,
          previous = throttle.get(key) ?? -Infinity;
        if (s.t - previous < (key === 'meow' ? 138 : 64)) continue;
        throttle.set(key, s.t);
        play(event, s, camera);
      }
    },
    dispose() {
      retired = true;
      close(false);
      reel = call = noise = null;
    },
  };
}
