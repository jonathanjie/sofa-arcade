import { rng } from './paint.mjs';

const streetTake = '/assets/party/void-deck-cats/kopi.mp3';
const meows = '/assets/party/void-deck-cats/call.mp3';

// Short pickup in the lobby while the host warms the acoustic performance.
// A slower, sparse answer leaves space for the last meow in the rain.
const changes = [
  [43, 55, 59, 62, 69],
  [40, 55, 59, 62, 66],
  [45, 55, 60, 64, 71],
  [38, 54, 60, 64, 69],
  [43, 54, 59, 62, 67],
  [47, 54, 57, 62, 69],
  [48, 55, 59, 64, 71],
  [38, 54, 57, 60, 62],
];
function bars(length, mood) {
  return Array.from({ length }, (_, i) => {
    const [bass, a, b, c, d] = changes[i % changes.length],
      answer = i % 4 === 3;
    const rain = mood === 'rain',
      party = mood === 'walk';
    const notes = [];
    const add = (instrument, pitch, beat, duration, level) => notes.push({ instrument, pitch, beat, duration, level });
    add('bass', bass, 0, 1.33, 0.078);
    if (!answer) add('bass', bass + 7, 2.13, 0.76, 0.052);
    add('lute', b, 0.61, 0.97, 0.065);
    add('lute', c, 0.645, 0.92, 0.05);
    if (!answer) add('felt', a, 2.62, 1, 0.04);
    if (rain) add('viol', c, 0.22, 3.48, 0.033);
    const calls = [
      [d, c + 2, b],
      [a + 12, d, c],
      [d, b, c],
      [c, d, a + 12],
    ][i % 4];
    const phrase = Math.floor(i / 4) % 2;
    if (!answer || party) {
      add(phrase ? 'woodwind' : 'felt', calls[0], 0.08, 0.56, 0.043);
      if (!rain) add('pizzicato', calls[1], 1.23, 0.43, 0.065);
      add('lute', calls[2], 2.15, 1.23, 0.061);
      if (i % 4 === 2) add('bell', d + 5, 3.42, 0.45, 0.033);
    }
    if (party) for (const beat of [0, 1.65, 2.15, 3.61]) add('frame', beat ? 54 : 39, beat, 0.34, 0.062);
    return notes;
  });
}
function score(title, name, bpm, length) {
  const music = bars(length, name);
  return {
    SCORE: {
      title,
      bpm,
      bars: music,
      beatsPerBar: 4,
      suite: 'Angsana Close',
      preload: [streetTake],
      ...(name === 'street' ? { opening: { url: streetTake, bars: 20, level: 0.36 } } : {}),
    },
    eventsForBar: (i) => music[i % length],
    eventsForEffect(name) {
      const chime = { join: [60, 67], count: [67], go: [67, 72, 76], win: [62, 67, 71, 74], move: [55] };
      if (!Object.hasOwn(chime, name)) return [];
      return chime[name].map((pitch, i) => ({
        pitch,
        instrument: 'pizzicato',
        beat: i * 0.12,
        duration: 0.47,
        level: 0.072,
      }));
    },
  };
}
export const themes = {
  lobby: score('The first cup', 'lobby', 100, 8),
  street: score('Under Block 328', 'street', 100, 28),
  rain: score('Still raining, ah?', 'rain', 86, 12),
  walk: score('One more lantern', 'walk', 116, 16),
};
export const cue = (s) => (s.parade ? 'walk' : s.rain ? 'rain' : 'street');

function at(bus, delay, length, gain, pan = 0) {
  const ac = bus.context;
  const start = ac.currentTime + 0.004 + delay;
  const node = ac.createGain();
  node.gain.setValueAtTime(0.0001, start);
  node.gain.exponentialRampToValueAtTime(gain, start + 0.009);
  node.gain.exponentialRampToValueAtTime(0.0001, start + length);
  let channel;
  if (ac.createStereoPanner) {
    channel = ac.createStereoPanner();
    channel.pan.value = pan;
    node.connect(channel);
    channel.connect(bus);
  } else node.connect(bus);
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

export function foley(sound, url = meows) {
  let last = 0,
    previousTick = 0,
    source,
    master,
    shower,
    noise,
    call,
    context;
  const throttle = new Map();
  function warm() {
    const bus = sound.hostEffects?.();
    if (!bus) return;
    if (bus.context !== context) {
      context = bus.context;
      master = context.createGain();
      master.connect(bus);
      noise = noiseBuffer(context);
      read(context, url).then((b) => {
        call = b;
      });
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
    shower.gain.linearRampToValueAtTime(0.092, context.currentTime + 1.95);
    source.connect(filter);
    filter.connect(shower);
    shower.connect(master);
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
  function mew(pan, pitch, short, delay = 0) {
    if (!call) {
      tone(master, pan, 446 * pitch, 894 * pitch, 0.282, 0.09, delay, 'triangle');
      tone(master, pan, 730 * pitch, 475 * pitch, 0.55, 0.09, delay + 0.175, 'triangle');
      return;
    }
    const sample = context.createBufferSource();
    sample.buffer = call;
    const channel = context.createStereoPanner?.() ?? context.createGain();
    const level = context.createGain();
    if (channel.pan) channel.pan.value = pan;
    level.gain.value = 0.285;
    sample.connect(level);
    level.connect(channel);
    channel.connect(master);
    sample.playbackRate.value = pitch;
    sample.start(context.currentTime + delay, short ? 1.94 : 0.012, short ? 1 : 1.21);
    sample.onended = () => {
      channel.disconnect();
      level.disconnect();
    };
  }
  function play(event, s) {
    const { kind, x, who } = event;
    const pan = (x / 5520 - 0.5) * 1.14;
    const playTone = (...a) => tone(master, pan, ...a);
    const hit = (...a) => rustle(pan, ...a);
    if (kind === 'meow' || kind === 'reply' || kind === 'join' || kind === 'rally') {
      const look = s.cats.find((c) => c.id === who)?.look ?? 2;
      mew(
        pan,
        kind === 'reply' ? 1.45 : 0.89 + look * 0.022,
        event.n % 2 || kind === 'reply',
        kind === 'reply' ? 0.25 : 0,
      );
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
      hit(1667, 0.43, 0.129);
      for (let i = 0; i < 6; i++) playTone(449 + i * 29, 1000 + i * 127, 0.17, 0.039, i * 0.046);
    } else if (kind === 'pup') {
      playTone(1073, 1468, 0.18, 0.086);
      playTone(1203, 745, 0.23, 0.065, 0.112);
    } else if (kind === 'gong' || kind === 'clatter') {
      hit(932, 0.38, 0.149);
      for (let i = 0; i < 5; i++) {
        const key = [195, 297, 411, 640, 863][i];
        playTone(key, key - 13, kind === 'gong' ? 2.1 : 0.48, 0.079 / (i + 1), kind === 'gong' ? 0 : i * 0.067);
      }
    } else if (kind.startsWith('drum')) {
      const key = [102, 198, 352][Number(kind.at(-1))];
      playTone(key * 1.34, key, 0.56, 0.265, 0, 'triangle');
      hit(1072, 0.102, 0.23);
      playTone(key * 1.68, key * 1.42, 0.35, 0.078, 0.006);
    } else if (['parade', 'home', 'goal', 'gift', 'light', 'trick'].includes(kind)) {
      const line =
        kind === 'home' ? [392, 494, 587, 659, 784, 988, 1175] : kind === 'trick' ? [392, 523] : [523, 659, 784, 1047];
      line.forEach((h, i) => playTone(h, h, 0.76, 0.086, i * 0.135, 'triangle'));
    }
  }
  return {
    warm,
    update(s, paused = false) {
      if (s.t < previousTick) {
        last = 0;
        throttle.clear();
      }
      previousTick = s.t;
      const enabled = !paused && warm();
      if (enabled && s.rain) rain();
      else hush();
      for (const event of s.events) {
        if (event.n <= last) continue;
        last = event.n;
        if (!enabled || s.t - event.t > 285) continue;
        const key = event.kind,
          previous = throttle.get(key) ?? -Infinity;
        if (s.t - previous < (key === 'meow' ? 138 : 64)) continue;
        throttle.set(key, s.t);
        play(event, s);
      }
    },
    dispose() {
      hush();
      master?.disconnect();
    },
  };
}
