/**
 * What the house sounds like on the TV: a lamp, a low drone, boots in the lane, doors, and the SHUT that ends each lock.
 * There is no tune in this part. At "Here now" everything stops, and nothing sounds until the first page after it.
 */
import { ENDING_AT } from './timeline.mjs';
import { SETS, houseMap } from './maps.mjs';
import { roomPan, stereo } from '../../kit/spatial.mjs';

// Positions on the public cutaway. Every knock comes from the same door,
// whoever is on the other side. The tally and its cloth fill the frame
// in close-up, so both stay centred like the lamp and the final breath.
const house = houseMap();
const stations = new Map(house.stations.map((spot) => [spot.id, spot]));
export const housePan = (id) => roomPan(stations.get(id), SETS.house.centre, house.size[0] + house.size[1]);
const location = {
  pot: 'back', clatter: 'back', pin: 'shut-shutters', lookout: 'lookout',
  thud: 'door', bang: 'shut-shutters',
  friend: 'door', patrol: 'door', clear: 'door', unlock: 'door', out: 'door',
};

const BOOTS_EVERY_MS = [16_000, 34_000];

/** Route the house through the host's existing effects fader and compressor. */
export function createHouseSound(sound) {
  let audio = null;
  let master, target;
  const positions = new Map();
  function atStation(id) {
    if (!stations.has(id)) return master;
    if (!positions.has(id)) positions.set(id, stereo(master, housePan(id)));
    return positions.get(id);
  }
  let bed;
  let noise;
  const sources = new Set();
  let news;
  let nextBoots = 0;

  function play(source, ...args) {
    sources.add(source);
    source.onended = () => { sources.delete(source); source.disconnect(); };
    source.start(...args);
  }

  function stop() {
    for (const source of sources) source.stop();
    sources.clear();
    for (const channel of positions.values()) channel.disconnect();
    positions.clear();
    nextBoots = 0;
    target = null;
    master?.disconnect();
    master = bed = noise = audio = null;
  }

  function open(bus) {
    if (!audio) {
      audio = bus.context;
      master = audio.createGain();
      master.gain.value = .65;
      master.connect(bus);
      noise = audio.createBuffer(1, audio.sampleRate * 4, audio.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      light();
    }
  }
  const gain = (value, to) => { const node = audio.createGain(); node.gain.value = value; node.connect(to); return node; };
  const filter = (type, frequency, q, to) => { const node = audio.createBiquadFilter(); Object.assign(node, { type }); node.frequency.value = frequency; node.Q.value = q; node.connect(to); return node; };
  const loop = (to, rate = 1) => { const source = audio.createBufferSource(); Object.assign(source, { buffer: noise, loop: true }); source.playbackRate.value = rate; source.connect(to); play(source); return source; };

  /** The lamp and the drone. They run all the time and only their strength changes. */
  function light() {
    bed = { lamp: gain(0, master), drone: gain(0, master) };
    // A flame breathes: a soft hiss that wavers, and small dry ticks from the wick.
    const waver = gain(0.5, bed.lamp);
    loop(filter('bandpass', 900, 0.5, waver));
    const slow = audio.createOscillator();
    slow.frequency.value = 0.31;
    slow.connect(gain(0.16, waver.gain));
    play(slow);
    const crackle = audio.createBuffer(1, audio.sampleRate * 7, audio.sampleRate);
    const data = crackle.getChannelData(0);
    for (let k = 0; k < 38; k++) { const at = Math.floor(Math.random() * (data.length - 600)); const loud = 0.25 + Math.random() ** 3 * 0.75; for (let i = 0; i < 400; i++) data[at + i] += (Math.random() * 2 - 1) * loud * Math.exp(-i / 45); }
    const ticks = audio.createBufferSource();
    Object.assign(ticks, { buffer: crackle, loop: true });
    ticks.connect(filter('highpass', 1200, 0.4, gain(1.1, bed.lamp)));
    play(ticks);
    for (const [pitch, part] of [[55, 0.5], [55.4, 0.4], [82.6, 0.16]]) { const voice = audio.createOscillator(); voice.frequency.value = pitch; voice.connect(gain(part, bed.drone)); play(voice); }
  }
  const glide = (node, value, seconds) => { const now = audio.currentTime; node.gain.cancelScheduledValues(now); node.gain.setTargetAtTime(value, now, seconds / 3); };

  function hit(at, { pitch, to = pitch, seconds, loud, type = 'sine' }) {
    const source = audio.createOscillator();
    const envelope = gain(0, target ?? master);
    source.type = type;
    source.frequency.setValueAtTime(pitch, at);
    source.frequency.exponentialRampToValueAtTime(to, at + seconds);
    envelope.gain.setValueAtTime(loud, at);
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    source.connect(envelope);
    play(source, at);
    source.stop(at + seconds + 0.02);
  }
  function burst(at, { kind = 'bandpass', frequency, q = 1, seconds, loud }) {
    const envelope = gain(0, target ?? master);
    envelope.gain.setValueAtTime(loud, at);
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
    const source = audio.createBufferSource();
    source.buffer = noise;
    source.connect(filter(kind, frequency, q, envelope));
    play(source, at, Math.random() * 3);
    source.stop(at + seconds + 0.02);
  }
  /** SHUT: wood, then iron, then one low drum. The same every time. */
  function slam(at) {
    hit(at, { pitch: 190, to: 95, seconds: 0.16, loud: 0.5, type: 'triangle' });
    burst(at, { frequency: 620, seconds: 0.09, loud: 0.9 });
    for (const [pitch, loud] of [[1_310, 0.07], [1_987, 0.05], [2_730, 0.03]]) hit(at + 0.11, { pitch, seconds: 0.42, loud });
    burst(at + 0.11, { kind: 'highpass', frequency: 2_600, seconds: 0.05, loud: 0.22 });
    hit(at + 0.2, { pitch: 74, to: 41, seconds: 0.95, loud: 0.75 });
  }
  const creak = at => { for (let k = 0; k < 16; k++) burst(at + k * 0.034 + k * k * 0.0009, { frequency: 420 + Math.sin(k * 0.7) * 120 + k * 9, q: 14, seconds: 0.045, loud: 0.5 }); };
  /** Nailed boots on stone. `away` lets them fade as they go. */
  const boots = (at, steps, loud, away) => { for (let k = 0; k < steps; k++) for (const n of [0, 0.12]) { const part = loud * (away ? 1 - k / steps : 0.35 + 0.65 * Math.sin((k + 1) / (steps + 1) * Math.PI)); hit(at + k * 0.52 + n, { pitch: 88, to: 58, seconds: 0.12, loud: part * 0.5 }); burst(at + k * 0.52 + n, { frequency: 1_900, q: 0.8, seconds: 0.05, loud: part * 0.3 }); } };
  const breath = at => { for (const [when, frequency, seconds, loud] of [[0, 700, 0.9, 0.1], [0.8, 480, 1.3, 0.13]]) burst(at + when, { frequency, q: 0.7, seconds, loud }); };
  const wood = (at, loud = 0.5) => { hit(at, { pitch: 160, to: 105, seconds: 0.12, loud: loud * 0.7, type: 'triangle' }); burst(at, { frequency: 520, seconds: 0.07, loud }); };

  /** Each piece of news this part makes, and what it sounds like. */
  function pot(at, pitch, loud) {
    // Hollow clay and two irregular overtones that die away at different rates.
    wood(at, loud * .6);
    for (const [ratio, seconds, part] of [[1, .31, .5], [2.25, .21, .24], [2.91, .08, .19]]) {
      hit(at, { pitch: pitch * ratio, seconds, loud: loud * part });
    }
  }
  const NEWS = {
    pot: at => pot(at, 504, .22),
    clatter: at => { pot(at, 408, .3); pot(at + .064, 611, .21); pot(at + .19, 492, .14); },
    pin: at => { burst(at, { frequency: 1950, seconds: .16, loud: .18 }); hit(at + .11, { pitch: 1450, seconds: .18, loud: .061 }); wood(at + .11, .21); },
    lookout: at => boots(at, 4, .23, false),
    fit: at => wood(at, 0.45), ready: at => { wood(at, 0.55); wood(at + 0.17, 0.4); }, shut: slam,
    thud: at => { hit(at, { pitch: 92, to: 44, seconds: 0.4, loud: 0.8 }); wood(at, 0.8); }, bang: at => { wood(at, 0.8); burst(at, { frequency: 700, q: 0.5, seconds: 0.5, loud: 0.12 }); },
    chalk: at => { for (const n of [0, 0.09]) burst(at + n, { kind: 'highpass', frequency: 3_200, seconds: 0.06, loud: 0.22 }); }, cloth: at => burst(at, { kind: 'lowpass', frequency: 1_400, q: 0.4, seconds: 0.7, loud: 0.35 }),
    friend: at => { creak(at); wood(at + 1.5, 0.3); }, patrol: at => { burst(at, { frequency: 300, seconds: 0.3, loud: 0.7 }); wood(at + 0.08, 0.8); boots(at + 1.1, 7, 0.5, true); },
    clear: at => boots(at + 0.2, 8, 0.55, true), unlock: at => { creak(at); }, out: at => { creak(at); wood(at + 1.1, 0.5); },
  };

  return {
    /** Follow the TV's own packet. Returns whether this part makes its own sound for the news in it. */
    update(view, now = performance.now()) {
      const { part, stage, phase, t = 0 } = view;
      const here = part === 3 && ['play', 'ending'].includes(stage);
      const bus = here && sound.hostEffects?.();
      if (!bus) {
        if (audio) stop();
        news = view.news?.n;
        return false;
      }
      open(bus);
      // From "Here now" there is nothing at all, until the room breathes again.
      const quiet = (stage === 'ending' && t >= ENDING_AT.here && t < ENDING_AT.end - 500);
      const key = quiet ? 'quiet' : stage === 'ending' ? 'lamp' : phase === 'home' ? 'home' : 'work';
      if (bed.key !== key) {
        bed.key = key;
        const [lamp, drone] = { quiet: [0, 0], lamp: [0.062, 0], home: [0.047, 0], work: [0.044, 0.073] }[key];
        glide(bed.lamp, lamp, quiet ? 0.15 : 0.6);
        glide(bed.drone, drone, quiet ? 0.15 : 1.5);
      }
      if (key === 'work' && phase === 'work' && !view.knocking && now > nextBoots) {
        // Somebody walks past now and then. It means nothing, and nobody knows that.
        if (nextBoots) boots(audio.currentTime + 0.05, 9, 0.16, false);
        nextBoots = now + BOOTS_EVERY_MS[0] + Math.random() * (BOOTS_EVERY_MS[1] - BOOTS_EVERY_MS[0]);
      }
      const { n, kind } = view.news ?? {};
      if (n !== news) {
        news = n;
        // The last lock shuts as the ending starts, so it is slammed by the ending itself.
        const at = audio.currentTime + 0.02;
        // Several locks can close between frames. Route the slam to the
        // stamped lock, including the last bolt after the fade to black.
        const lock = kind === 'bolted' ? 'bolt' : kind === 'shut' ? view.stamp?.lock : null;
        target = atStation(lock ? 'shut-' + lock : location[kind]);
        if (kind === 'bolted') slam(at);
        else if (kind === 'breathe') breath(at);
        else if (here && stage === 'play') NEWS[kind]?.(at);
        target = null;
      }
      return here && (stage === 'ending' || kind in NEWS);
    },
    dispose: stop,
  };
}
