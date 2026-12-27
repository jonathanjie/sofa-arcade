/**
 * Original Sofa Arcade score, played locally with Web Audio.
 * Synthesized parts and local instrument samples share the same music bus.
 * A short look-ahead scheduler keeps the musical clock independent of rendering.
 */
import { layer, warmEnsemble } from './ensemble.mjs';
import { SCORE, eventsForBar } from './score.mjs?v=3';
import * as menuMusic from './media/sofa-menu/score.mjs';

const defaultSoundtrack = Object.freeze({ id: 'sofa-kingdoms', score: SCORE, eventsForBar, eventsForEffect: null });
const menuSoundtrack = Object.freeze({ id: 'sofa-menu', score: menuMusic.SCORE, eventsForBar: menuMusic.eventsForBar, eventsForEffect: menuMusic.eventsForEffect });
let soundtrack = defaultSoundtrack;

const STORAGE_KEY = 'sofa-arcade-audio-v1';
const clamp = (number, min, max) => Math.min(max, Math.max(min, number));
const browser = typeof window !== 'undefined' ? window : null;
const page = typeof document !== 'undefined' ? document : null;
const AudioConstructor = browser?.AudioContext || browser?.webkitAudioContext;
let saved = {};
try { saved = JSON.parse(browser?.localStorage?.getItem(STORAGE_KEY) || '{}') || {}; } catch {}
const preferences = {
  music: typeof saved.music === 'boolean' ? saved.music : true,
  effects: typeof saved.effects === 'boolean' ? saved.effects : true,
  phoneEffects: typeof saved.phoneEffects === 'boolean' ? saved.phoneEffects : false,
  volume: Number.isFinite(saved.volume) ? clamp(saved.volume, 0, 1) : 0.45,
};
const scene = { role: null, view: 'collection', phase: null, forecastType: null, round: 1, maxRounds: 10, partyGame: null, scoreScene: 'lobby' };
const listeners = new Set();
const voices = new Set();
let context = null;
let master = null;
let musicBus = null;
let effectsBus = null;
let woodwindWave = null;
let delaySend = null;
let timer = null;
let nextBarTime = 0;
let barCursor = 0;
let lastScheduledBar = 0;
let lastScheduledScore = null;
let phraseMode = 'lobby';
let unlocked = false;
let notifying = false;
let resumePromise = null;
let disposed = false;

// The composition is a fixed, authored score; scene changes only alter the
// supporting arrangement at four-bar phrase boundaries. Its tempo never jumps.
const beatSeconds = () => 60 / soundtrack.score.bpm;
const barSeconds = () => beatSeconds() * soundtrack.score.beatsPerBar;
const musicViews = new Set(['detail', 'lobby', 'game', 'tutorial', 'practice']);
const midi = pitch => 440 * Math.pow(2, (pitch - 69) / 12);
const phone = () => scene.role === 'player';
const canPlayMusic = () => !phone() && (musicViews.has(scene.view) ||
  (scene.view === 'collection' && soundtrack.id === menuSoundtrack.id));
const effectsEnabled = () => phone() ? preferences.phoneEffects : preferences.effects;
const musicEnabled = () => preferences.music && preferences.volume > 0 && canPlayMusic() && !page?.hidden;
const running = () => context?.state === 'running' && unlocked && !disposed;

function remember() {
  try { browser?.localStorage?.setItem(STORAGE_KEY, JSON.stringify(preferences)); } catch {}
}

function notify() {
  if (notifying) return;
  notifying = true;
  queueMicrotask(() => {
    notifying = false;
    const settings = audio.getSettings();
    listeners.forEach(listener => { try { listener(settings); } catch {} });
  });
}

function ramp(parameter, value, duration = 0.045) {
  if (!parameter || !context) return;
  const time = context.currentTime;
  parameter.cancelScheduledValues(time);
  parameter.setTargetAtTime(value, time, duration / 3);
}

function buildGraph() {
  if (context || !AudioConstructor || disposed) return !!context;
  try {
    context = new AudioConstructor({ latencyHint: 'interactive' });
    master = context.createGain();
    master.gain.value = preferences.volume;
    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.knee.value = 14;
    compressor.ratio.value = 3;
    compressor.attack.value = 0.012;
    compressor.release.value = 0.2;
    master.connect(compressor);
    compressor.connect(context.destination);
    musicBus = context.createGain();
    musicBus.gain.value = 0;
    effectsBus = context.createGain();
    effectsBus.gain.value = effectsEnabled() ? 0.75 : 0;
    musicBus.connect(master);
    effectsBus.connect(master);

    // A short, very quiet room reflection adds space without a second melody.
    const delay = context.createDelay(0.6);
    delay.delayTime.value = 0.075;
    const feedback = context.createGain();
    feedback.gain.value = 0.1;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 2400;
    delaySend = context.createGain();
    delaySend.gain.value = 0.07;
    delaySend.connect(delay);
    delay.connect(filter);
    filter.connect(musicBus);
    filter.connect(feedback);
    feedback.connect(delay);

    // One rounded wooden-flute voice, not a stack of equally loud plinks.
    // A mostly fundamental tone with gentle odd harmonics gives it a soft reed.
    if (context.createPeriodicWave) {
      woodwindWave = context.createPeriodicWave(
        new Float32Array(8),
        new Float32Array([0, 1, .14, .19, .045, .035, .01, .015]),
      );
    }
    context.onstatechange = () => {
      if (disposed) return;
      if (context.state === 'running') {
        unlocked = true;
        sync();
      } else {
        stopClock();
      }
      notify();
    };
    return true;
  } catch {
    context = null;
    notify();
    return false;
  }
}

function attach(source, envelope, extraNodes, kind, at, duration, offset = 0) {
  const voice = { source, envelope, nodes: extraNodes, kind };
  voices.add(voice);
  source.onended = () => {
    voices.delete(voice);
    try { source.disconnect(); envelope.disconnect(); extraNodes.forEach(node => node.disconnect()); } catch {}
  };
  if (offset) source.start(at, offset);
  else source.start(at);
  source.stop(at + duration);
  return voice;
}

// Recordings are optional. The scheduler keeps playing the authored notes
// if a take has not arrived by its downbeat. Only the host warms these files.
const recordings = new Map();
let openingUntil = 0;
let openingVoice;
async function prepareRecording(url) {
  if (recordings.has(url) || !context.decodeAudioData) return;
  recordings.set(url, null);
  try {
    const response = await fetch(url);
    if (response.ok) recordings.set(url, await context.decodeAudioData(await response.arrayBuffer()));
  } catch { /* A portable host can still play the synthesized arrangement. */ }
}

function playRecording(url, at, level, length, rate = 1, offset = 0, pan = 0) {
  const buffer = recordings.get(url);
  if (!buffer) return false;
  const source = context.createBufferSource();
  const envelope = context.createGain();
  source.buffer = buffer;
  source.playbackRate.value = rate;
  envelope.gain.value = level;
  envelope.gain.setValueAtTime(level, at + Math.max(0, length - .15));
  envelope.gain.linearRampToValueAtTime(0, at + length);
  source.connect(envelope);
  return mixRecording(source, envelope, at, length, offset, pan);
}

// Seat the piano and brushes on opposite sides of the stereo image.
// Keep the bass and kick in the centre, even on a small pair of speakers.
function mixRecording(source, envelope, at, length, offset, pan) {
  const nodes = [];
  let out = envelope;
  if (pan && context.createStereoPanner) {
    out = context.createStereoPanner();
    out.pan.value = pan;
    envelope.connect(out);
    nodes.push(out);
    const room = roomSend();
    if (room) {
      const send = context.createGain();
      send.gain.value = pan > 0 ? .34 : .18;
      out.connect(send);
      send.connect(room);
      nodes.push(send);
    }
  }
  out.connect(musicBus);
  return attach(source, envelope, nodes, 'music', at, length, offset);
}

// One clock even when a movement opens with a complete acoustic phrase.
function playsOpening(index, at) {
  if (index === 0) {
    // A single recording can span several bars. On an early rematch, fade just
    // that take into the new downbeat. A skipped cue never reaches this point.
    if (openingVoice && voices.has(openingVoice) && soundtrack.score !== lastScheduledScore) {
      const { gain } = openingVoice.envelope;
      const fade = Math.max(context.currentTime, at - .14);
      const end = Math.max(at, fade + .02);
      gain.cancelScheduledValues(fade);
      gain.setValueAtTime(gain.value, fade);
      gain.linearRampToValueAtTime(0, end);
      openingVoice.source.stop(end);
    }
    const { opening } = soundtrack.score;
    const late = Math.max(0, context.currentTime - at);
    openingVoice = opening && playRecording(opening.url, at + late, opening.level,
      opening.bars * barSeconds() - late, 1, late);
    openingUntil = openingVoice ? opening.bars : 0;
  }
  return index < openingUntil;
}

// One small dry kit, cut from a single original Sound performance. The
// score owns the clock. Each attack is a new voice on the existing music bus.
const strokes = { kick: [.04, .42], rim: [.52, .18], sweep: [1, .36] };
function percussion({ instrument, pitch }, at, peak) {
  if (!context.createBufferSource) return;
  const [cut, length] = strokes[instrument];
  const buffer = recordings.get(soundtrack.score.kit);
  const envelope = context.createGain();
  const gain = envelope.gain;
  const kick = instrument === 'kick';
  const brush = instrument === 'sweep';
  let source, offset = 0;
  gain.value = .0001;
  if (buffer) {
    source = context.createBufferSource();
    source.buffer = buffer;
    offset = instrument === 'rim' && pitch === 61 ? .76 : cut;
    if (brush) source.playbackRate.value = 2 ** ((pitch - 72) / 12);
    gain.setValueAtTime(peak, at);
    gain.setValueAtTime(peak, at + length * .64);
  } else if (kick) {
    source = context.createOscillator();
    source.frequency.setValueAtTime(133, at);
    source.frequency.exponentialRampToValueAtTime(57, at + .05);
    gain.setValueAtTime(.0001, at);
    gain.linearRampToValueAtTime(peak * .56, at + .005);
    gain.exponentialRampToValueAtTime(peak * .046, at + .122);
  } else {
    // Preserve beat two and four on a cold start or a missing recording.
    source = context.createBufferSource();
    source.buffer = grain();
    const band = context.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = brush ? 7900 : 1460;
    source.connect(band);
    band.connect(envelope);
    gain.setValueAtTime(.0001, at);
    gain.linearRampToValueAtTime(peak * (brush ? .55 : .98), at + (brush ? .034 : .003));
    gain.exponentialRampToValueAtTime(.0001, at + (brush ? .19 : .081));
    envelope.connect(musicBus);
    attach(source, envelope, [band], 'music', at, length);
    return;
  }
  gain.exponentialRampToValueAtTime(.0001, at + length);
  source.connect(envelope);
  mixRecording(source, envelope, at, length, offset, kick ? 0 : brush ? -.42 : -.13);
}

// Chamber voices opt into a common acoustic space. Build its stereo impulse
// when the first instrument needs it. Controllers never render the music.
const waves = {
  viol: [0, 1, .5, .24, .2, .14, .085, .052, .04, .03, .02, .019, .008],
  lute: [0, 1, .52, .28, .09, -.06, -.1, -.07, -.03, .02, .045, .04, .02],
  flute: [0, 1, .27, .16, .055, .042, .024, .01],
  frame: [0, 1, .39, .11, .035],
};
const waveCache = new Map();
let brushNoise = null;
let impulse = null;
let chamber = null;
// Fixed seed so the timbre is independent of the game's random stream.
function noiseSource() {
  let seed = 619;
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 2147483648 - 1;
  };
}

function roomSend() {
  if (chamber || !context.createConvolver) return chamber;
  if (!impulse) {
    const rate = context.sampleRate;
    impulse = context.createBuffer(2, Math.ceil(2.1 * rate), rate);
    // Scattered reflections lose their high frequencies on the way back.
    const noise = noiseSource();
    for (let channel = 0; channel < 2; channel++) {
      const data = impulse.getChannelData(channel);
      let shade = 0;
      for (let i = Math.floor(.023 * rate); i < data.length; i++) {
        shade = .74 * shade + .26 * noise();
        data[i] = shade * Math.exp(-3.4 * i / rate);
      }
    }
  }
  chamber = context.createConvolver();
  chamber.buffer = impulse;
  chamber.connect(musicBus);
  return chamber;
}

function chamberTone(instrument, frequency, at, duration, level) {
  if (!waveCache.has(instrument)) {
    const partials = new Float32Array(waves[instrument]);
    waveCache.set(instrument, context.createPeriodicWave(new Float32Array(partials.length), partials));
  }
  const bow = instrument === 'viol';
  const wind = instrument === 'flute';
  const lute = instrument === 'lute';
  const drum = instrument === 'frame';
  const room = roomSend();
  // Two players with different bow speeds. The flute enters slightly under
  // pitch and adds a little vibrato once the breath has settled.
  for (const side of bow ? [-1, 1] : [0]) {
    const source = context.createOscillator();
    source.setPeriodicWave(waveCache.get(instrument));
    const filter = context.createBiquadFilter();
    const envelope = context.createGain();
    envelope.gain.value = .0001;
    const nodes = [filter];
    const peak = level * (bow ? .63 : lute ? .83 : 1);
    const attack = Math.min(duration * .34, bow ? .58 : wind ? .097 : .008);
    const length = duration + (bow ? .74 : wind ? .34 : .06);
    const center = frequency * (1 + side * .0031);
    source.frequency.setValueAtTime(center * (wind ? .992 : drum ? 1.56 : lute ? 1.004 : 1), at);
    source.frequency.exponentialRampToValueAtTime(center, at + attack + .045);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(bow ? 1350 : wind ? 3200 : drum ? 510 : 6400, at);
    const gain = envelope.gain;
    gain.setValueAtTime(.0001, at);
    gain.linearRampToValueAtTime(peak, at + attack);
    if (bow || wind) {
      const speed = wind ? 4.85 : 4.25 + .38 * side;
      for (let t = .22; t < duration; t += .5 / speed) {
        const bend = Math.sin(t * speed * 2 * Math.PI + side) * Math.min(1, t * 2);
        source.frequency.linearRampToValueAtTime(center * (1 + bend * .004), at + t);
      }
      gain.linearRampToValueAtTime(peak * (bow ? .86 : .78), at + duration * .64);
      gain.linearRampToValueAtTime(peak * .48, at + duration);
    } else {
      // Finger noise dies out long before the soundboard stops ringing.
      filter.frequency.exponentialRampToValueAtTime(drum ? 105 : Math.max(620, frequency * 1.7), at + duration * .14);
      gain.exponentialRampToValueAtTime(peak * .31, at + duration * .19);
      gain.exponentialRampToValueAtTime(peak * .075, at + duration * .74);
    }
    gain.exponentialRampToValueAtTime(.0001, at + length);
    source.connect(filter);
    filter.connect(envelope);
    let output = envelope;
    if (context.createStereoPanner && !drum) {
      const pan = context.createStereoPanner();
      pan.pan.value = bow ? .45 * side : wind ? .12 : -.21;
      nodes.push(pan);
      envelope.connect(pan);
      output = pan;
    }
    output.connect(musicBus);
    if (room && !drum) {
      const send = context.createGain();
      send.gain.value = wind ? .65 : lute ? .46 : .40;
      nodes.push(send);
      output.connect(send);
      send.connect(room);
    }
    attach(source, envelope, nodes, 'music', at, length + .025);
  }
}

// A brief band of noise gives paper and moving metal a texture without
// assigning a competing pitch to every input. Reuse one short noise buffer.
function grain() {
  if (!brushNoise) {
    brushNoise = context.createBuffer(1, Math.ceil(context.sampleRate * .35), context.sampleRate);
    const data = brushNoise.getChannelData(0);
    const noise = noiseSource();
    for (let i = 0; i < data.length; i++) data[i] = noise();
  }
  return brushNoise;
}

function brush(frequency, at, duration, level) {
  const source = context.createBufferSource();
  source.buffer = grain();
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(frequency, at);
  filter.frequency.exponentialRampToValueAtTime(frequency * .65, at + duration);
  const envelope = context.createGain();
  envelope.gain.value = .0001;
  envelope.gain.setValueAtTime(.0001, at);
  envelope.gain.linearRampToValueAtTime(level, at + duration * .21);
  envelope.gain.exponentialRampToValueAtTime(.0001, at + duration);
  source.connect(filter);
  filter.connect(envelope);
  envelope.connect(effectsBus);
  attach(source, envelope, [filter], 'effect', at, duration + .015);
}

function tone(pitch, at, duration, level, instrument = 'bell', kind = 'music', roll = 0, addLayer = true) {
  // Authored zero-level events are rests. Web Audio exponential ramps cannot
  // target zero, and a rest does not need an oscillator or a scheduler voice.
  if (!context || !Number.isFinite(pitch) || !Number.isFinite(level) || level <= 0) return;
  if (kind === 'effect' && instrument === 'brush' && context.createBufferSource) {
    brush(midi(pitch), at, duration, level);
    return;
  }
  // A single recorded electric piano D4 carries the main tune, including
  // its release. Keep a quiet synthesized body underneath as on the bass.
  const keys = kind === 'music' && instrument === 'felt' && soundtrack.score.kit;
  if (keys && playRecording(soundtrack.score.kit, at, level * 1.07, duration + .21, midi(pitch) / 293.6, 1.5, .23)) {
    level *= .34;
    addLayer = false;
  }
  if (addLayer && kind === 'music' && scene.partyGame !== 'bethlehem-dossier' && context.createBufferSource && context.decodeAudioData) {
    level *= layer(context, attach, musicBus, roomSend(), instrument, midi(pitch), at + roll, duration, level, scene.partyGame ?? soundtrack.id);
  }
  if (kind === 'music' && Object.hasOwn(waves, instrument) && context.createPeriodicWave) {
    chamberTone(instrument, midi(pitch), at, duration, level);
    return;
  }
  const source = context.createOscillator();
  const envelope = context.createGain();
  // Cancelling a future attack must never expose the default gain of 1.
  envelope.gain.value = .0001;
  const filter = context.createBiquadFilter();
  const isLead = instrument === 'woodwind';
  const isBass = instrument === 'bass';
  const frequency = midi(pitch);
  source.frequency.setValueAtTime(frequency, at);
  source.type = isLead || isBass || instrument === 'pizzicato' ? 'triangle' : 'sine';
  const combo = kind === 'music' && soundtrack.score.kit;
  if (isLead && woodwindWave) source.setPeriodicWave(woodwindWave);
  if (combo && (instrument === 'felt' || isBass) && context.createPeriodicWave) {
    const timbre = isBass ? 'upright' : 'keys';
    if (!waveCache.has(timbre)) {
      const partials = isBass ? [0, 1, .51, .24, .08, .041] : [0, 1, .43, .24, .08, .065, .024, .013];
      waveCache.set(timbre, context.createPeriodicWave(new Float32Array(partials.length), new Float32Array(partials)));
    }
    source.setPeriodicWave(waveCache.get(timbre));
  }
  filter.type = 'lowpass';
  filter.frequency.value = isBass ? 1200 : isLead ? 3100 : instrument === 'pizzicato' ? 1900 : 4200;
  const attack = isLead ? Math.min(.045, duration * .18) : combo ? .008 : .014;
  envelope.gain.setValueAtTime(0.0001, at);
  envelope.gain.exponentialRampToValueAtTime(Math.max(0.0002, level), at + attack);
  if (isLead) {
    // Authored note lengths are audible: a gentle attack, a stable breath, then
    // a short release. Long notes actually sing instead of immediately decaying.
    const bodyAt = Math.min(duration * .4, .15);
    const releaseAt = Math.max(bodyAt + .01, duration - .085);
    envelope.gain.exponentialRampToValueAtTime(level * .88, at + bodyAt);
    envelope.gain.setValueAtTime(level * .88, at + releaseAt);
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + duration + .015);
  } else if (combo) {
    const felt = instrument === 'felt';
    const sustain = isBass ? .38 : felt ? .46 : .19;
    const end = isBass ? .68 : felt ? .76 : .53;
    filter.frequency.setValueAtTime(isBass ? 1200 : 3700, at);
    filter.frequency.exponentialRampToValueAtTime(isBass ? 370 : 1320, at + duration * .31);
    envelope.gain.exponentialRampToValueAtTime(level * sustain, at + duration * end);
    envelope.gain.exponentialRampToValueAtTime(.0001, at + duration + .015);
  } else {
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + duration);
  }
  source.connect(filter);
  filter.connect(envelope);
  envelope.connect(kind === 'music' ? musicBus : effectsBus);
  if (kind === 'music' && (isLead || keys)) envelope.connect(delaySend);
  attach(source, envelope, [filter], kind, at, duration + .035);

  // A quiet upper partial gives authored bell notes their short sparkle.
  if (instrument === 'bell') {
    const harmonic = context.createOscillator();
    const gain = context.createGain();
    gain.gain.value = .0001;
    harmonic.type = 'sine';
    harmonic.frequency.setValueAtTime(frequency * 2, at);
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(level * .18, at + .01);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + Math.min(duration, .18));
    harmonic.connect(gain);
    gain.connect(kind === 'music' ? musicBus : effectsBus);
    attach(harmonic, gain, [], kind, at, Math.min(duration, .2) + .02);
  }
}

function stopVoices(kind) {
  if (!context) return;
  voices.forEach(voice => {
    if (kind && voice.kind !== kind) return;
    try {
      const gain = voice.envelope.gain;
      if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(context.currentTime);
      else gain.cancelScheduledValues(context.currentTime);
      gain.setTargetAtTime(0.0001, context.currentTime, 0.008);
      voice.source.stop(context.currentTime + 0.04);
    } catch {}
  });
}

function stopClock() {
  if (timer !== null) {
    clearInterval(timer);
    timer = null;
    // Resuming begins a whole phrase, never the second half of a melody note.
    barCursor = lastScheduledBar < openingUntil ? 0 : Math.floor(lastScheduledBar / 4) * 4;
    openingVoice = null;
    openingUntil = 0;
  }
  nextBarTime = 0;
  ramp(musicBus?.gain, 0);
  stopVoices('music');
  // Clear the room tail on a real pause or a change of game.
  chamber?.disconnect();
  chamber = null;
}

function arrangement() {
  if (soundtrack.id !== 'sofa-kingdoms') return scene.scoreScene;
  if (scene.phase === 'finished') return 'celebrate';
  if (scene.forecastType === 'pounce' || scene.round >= scene.maxRounds - 1) return 'mischief';
  if (scene.view === 'lobby' || scene.view === 'detail') return 'lobby';
  return 'play';
}

function scheduleBar(index, at) {
  // Scene changes wait for the next question or answer. Melody and tempo stay
  // intact while only the accompaniment's voicing, articulation, and level vary.
  if (index % 4 === 0) phraseMode = arrangement();
  if (scene.partyGame !== 'bethlehem-dossier') warmEnsemble(context);
  // A slight roll across a chord and a lift at the end of each phrase.
  // Derive timing from the written part so a resumed phrase keeps its feel.
  const notes = playsOpening(index, at) ? [] : soundtrack.eventsForBar(index, phraseMode);
  const game = scene.partyGame ?? soundtrack.id;
  // Bow the written inner harmony on alternate phrases, leaving the opening
  // sparse. Use the lowest chord tone under the lead, never the melody itself.
  const sustained = ['sofa-kingdoms', 'odd-laws-society', 'gravity-orchard'].includes(game);
  if (sustained && context.createBufferSource && context.createPeriodicWave && index % 8 >= 2 && index % 8 < 7 && notes.length) {
    const chord = notes.filter(note => note.instrument === 'pizzicato' && note.level > 0);
    const lowest = Math.min(...chord.map(note => note.pitch));
    if (Number.isFinite(lowest)) {
      chamberTone('viol', midi(lowest), at + .085, barSeconds() - .37, .028);
    }
  }
  let previousBeat = -1, finger = 0;
  for (const note of notes) {
    finger = note.instrument === 'pizzicato' && previousBeat === note.beat ? finger + 1 : 0;
    previousBeat = note.beat;
    const lift = scene.partyGame === 'bethlehem-dossier' || soundtrack.score.kit ? 1 : index % 4 === 3 && note.beat >= 1 ? .89 : index % 4 === 2 ? 1.04 : 1;
    const onset = at + note.beat * beatSeconds();
    if (soundtrack.score.kit) {
      if (onset < context.currentTime - .015) continue;
      if (Object.hasOwn(strokes, note.instrument)) {
        percussion(note, onset, note.level);
        continue;
      }
    }
    if (note.take) playRecording(note.take, onset, note.level * lift, note.duration * beatSeconds(), note.rate);
    tone(note.pitch, onset,
      note.duration * beatSeconds(), note.level * lift, note.instrument, 'music', Math.min(3, finger) * .009,
      game !== 'gravity-orchard' || index < soundtrack.score.bars.length - 1);
  }
  lastScheduledBar = index;
  lastScheduledScore = soundtrack.score;
}

function tick() {
  if (!running() || !musicEnabled()) { stopClock(); return; }
  const kit = soundtrack.score.kit;
  if (kit && soundtrack.score === lastScheduledScore) {
    // A heavy redraw can starve the JS timer. Leave the audio clock on
    // its original grid, skip expired bars and play only future attacks.
    const missed = Math.max(0, Math.floor((context.currentTime - nextBarTime) / barSeconds()));
    nextBarTime += missed * barSeconds();
    barCursor = (barCursor + missed) % soundtrack.score.bars.length;
  } else if (nextBarTime < context.currentTime - .15) {
    // After a long main-thread stall, restart a complete phrase without firing a
    // backlog of missed notes at once. Ordinary rendering never touches tempo.
    nextBarTime = context.currentTime + .045;
    if (!openingUntil || barCursor >= openingUntil) barCursor = Math.floor(barCursor / 4) * 4;
  }
  if (nextBarTime < context.currentTime + (kit ? .48 : .18)) {
    // Commit a movement change only when its first bar is due. Skipping
    // a replay before it sounds must leave the original phrase intact.
    if (soundtrack.score !== lastScheduledScore) barCursor = 0;
    scheduleBar(barCursor, nextBarTime);
    nextBarTime += barSeconds();
    barCursor = (barCursor + 1) % soundtrack.score.bars.length;
  }
}

function sync() {
  if (!context || disposed) return;
  ramp(master?.gain, page?.hidden ? 0 : preferences.volume);
  ramp(effectsBus?.gain, effectsEnabled() && !page?.hidden ? 0.75 : 0);
  if (running() && musicEnabled()) {
    for (const url of soundtrack.score.preload ?? []) void prepareRecording(url);
    ramp(musicBus?.gain, 0.7, 0.16);
    if (timer === null) {
      nextBarTime = context.currentTime + 0.045;
      tick();
      timer = setInterval(tick, 45);
    }
  } else stopClock();
}

function resume() {
  if (!context || disposed || page?.hidden) return Promise.resolve(false);
  if (context.state === 'running') {
    unlocked = true;
    sync();
    return Promise.resolve(true);
  }
  if (resumePromise) return resumePromise;
  try {
    resumePromise = context.resume().then(() => {
      unlocked = context.state === 'running';
      sync();
      notify();
      return unlocked;
    }).catch(() => false).finally(() => { resumePromise = null; });
    return resumePromise;
  } catch { return Promise.resolve(false); }
}

// Short non-tonal attacks underneath the existing cues. Throttle a busy
// playing field without ever suppressing a warning, a win or a rhythm target.
const contacts = {
  'sofa-kingdoms': { move: 860, collect: 3400, bank: 1200, cat: 440 },
  'odd-laws-society': { build: 740, coin: 4400, seal: 920, stamp: 510, reveal: 2450 },
  'gravity-orchard': { catch: 720, compost: 410, reject: 1340, gust: 1650, order: 3300 },
  'nobody-got-past-us': { stamp: 620, detent: 2800, slide: 1320 },
  'tap-race': { collect: 1650 }, 'dont-wake-lala': { lure: 920, cat: 570 },
  'dust-bunny-sumo': { move: 420, cat: 680 }, 'wall-of-paddles': { move: 2550, bank: 1170 },
  'tug-of-yarn': { collect: 1040 }, 'snack-stack': { collect: 3700, bank: 1880 },
  'whiteout-drift': { move: 1850, swipe: 1460, pounce: 660, lure: 980 },
  'head-hop': { hop: 750 }, 'balloon-bop': { bop: 1890 },
  'timber-rush': { chop: 1040 }, 'paper-skies': { wind: 1250, collect: 4170 },
};
const lastContact = new Map();
function effect(type = 'move') {
  if (!running() || !effectsEnabled() || preferences.volume <= 0 || page?.hidden) return;
  const at = context.currentTime + 0.01;
  const colour = contacts[scene.partyGame ?? soundtrack.id]?.[type];
  if (typeof colour === 'number' && !phone() && context.createBufferSource) {
    const key = soundtrack.id + '/' + type;
    if (at - (lastContact.get(key) ?? -1) < .072) return;
    lastContact.set(key, at);
    const air = ['gust', 'wind', 'swipe', 'slide'].includes(type);
    brush(colour, at, air ? .31 : .085, air ? .065 : .115);
    if (type === 'wind') return;
    if (type === 'chop' || type === 'hop' || type === 'bop') {
      tone(type === 'chop' ? 44 : type === 'hop' ? 67 : 77, at, .165, .088, 'pizzicato', 'effect');
      return;
    }
  }
  // Navigation cues keep the menu's rhythm even when their click has just
  // selected a game with a different tempo. They still use this one graph.
  const navigation = typeof type === 'string' && type.startsWith('menu-');
  // General party lobbies retain their join and countdown effects.
  const lobby = soundtrack === menuSoundtrack && scene.role === 'host' && scene.view === 'lobby';
  const cue = navigation ? menuSoundtrack : lobby ? defaultSoundtrack : soundtrack;
  if (cue.eventsForEffect) {
    const cueBeatSeconds = 60 / cue.score.bpm;
    for (const note of cue.eventsForEffect(type)) {
      tone(note.pitch, at + note.beat * cueBeatSeconds, note.duration * cueBeatSeconds, note.level, note.instrument, 'effect');
    }
    return;
  }
  const sounds = {
    move: [[72, 0, 0.11, 0.055]],
    collect: [[79, 0, 0.16, 0.1], [84, 0.075, 0.23, 0.08]],
    bank: [[72, 0, 0.22, 0.11], [76, 0.085, 0.25, 0.10], [79, 0.17, 0.38, 0.12], [84, 0.255, 0.5, 0.07]],
    join: [[67, 0, 0.2, 0.09], [72, 0.10, 0.35, 0.11]],
    lure: [[79, 0, 0.14, 0.07], [76, 0.07, 0.14, 0.07], [81, 0.14, 0.28, 0.09]],
    cat: [[48, 0, 0.25, 0.12], [43, 0.13, 0.37, 0.10]],
    win: [[72, 0, 0.3, 0.11], [76, 0.15, 0.3, 0.10], [79, 0.3, 0.4, 0.11], [84, 0.50, 0.8, 0.12]],
    error: [[60, 0, 0.13, 0.05], [59, 0.11, 0.14, 0.045]],
  };
  (sounds[type] || sounds.move).forEach(([pitch, offset, duration, level]) => tone(pitch, at + offset, duration, level, type === 'cat' ? 'bass' : 'bell', 'effect'));
}

function onVisibility() {
  if (!context || disposed) return;
  if (page?.hidden) {
    stopClock();
    stopVoices();
    ramp(master.gain, 0, 0.025);
    // A suspended context consumes no sound-processing work in a hidden tab.
    try { context.suspend().catch(() => {}); } catch {}
  } else if (unlocked) {
    resume();
  }
}

export const audio = Object.freeze({
  /** Call directly inside a pointer/keyboard gesture, before awaiting network work. */
  unlock() {
    if (!buildGraph()) return Promise.resolve(false);
    return resume();
  },
  setContext(next = {}) {
    const wasPhone = phone();
    Object.keys(scene).forEach(key => { if (Object.hasOwn(next, key)) scene[key] = next[key]; });
    if (wasPhone !== phone()) stopVoices('effect');
    sync();
  },
  /** Switch the score on the existing graph/clock; never open another audio context. */
  setScore(id, module = null) {
    let next = defaultSoundtrack;
    if (id === menuSoundtrack.id) next = menuSoundtrack;
    else if (id !== 'sofa-kingdoms') {
      const score = module?.SCORE;
      if (typeof id !== 'string' || !score || !Number.isFinite(score.bpm) || score.bpm <= 0 ||
          !Number.isFinite(score.beatsPerBar) || score.beatsPerBar <= 0 || !Array.isArray(score.bars) ||
          !score.bars.length || typeof module.eventsForBar !== 'function') {
        throw new TypeError('A complete authored score is required.');
      }
      next = { id, score, eventsForBar: module.eventsForBar, eventsForEffect: typeof module.eventsForEffect === 'function' ? module.eventsForEffect : null };
    }
    if (soundtrack.id === next.id && soundtrack.score === next.score) return;
    // Movements of one suite share a downbeat. Finish the bar already in
    // flight (including its release tails), then start the new first bar.
    // A second choice before then replaces the first without queuing a cut.
    const suite = next.score.suite;
    const continueBar = timer !== null && running() && musicEnabled() && soundtrack.id === next.id &&
      typeof suite === 'string' && suite.length > 0 && suite === soundtrack.score.suite;
    if (!continueBar) {
      stopClock();
      stopVoices('effect');
      lastScheduledScore = null;
      barCursor = 0;
      lastScheduledBar = 0;
    }
    soundtrack = next;
    scene.scoreScene = 'lobby';
    phraseMode = arrangement();
    sync();
    notify();
  },
  setScene(value) {
    if (!['lobby', 'council', 'term1', 'term2', 'term3', 'celebrate'].includes(value)) return;
    scene.scoreScene = value;
  },
  setMusic(enabled) {
    preferences.music = !!enabled;
    remember();
    sync();
    notify();
  },
  setEffects(enabled) {
    preferences[phone() ? 'phoneEffects' : 'effects'] = !!enabled;
    if (!enabled) stopVoices('effect');
    remember();
    sync();
    notify();
  },
  setVolume(value) {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return;
    preferences.volume = clamp(numeric, 0, 1);
    remember();
    sync();
    notify();
  },
  effect,
  /** A host renderer can route decoded effects through the same mute, volume and limiter. */
  hostEffects() {
    if (scene.role !== 'host' || !running() || !effectsEnabled() || preferences.volume <= 0 || page?.hidden) return null;
    return effectsBus;
  },
  getSettings() {
    return {
      trackTitle: soundtrack.score.title,
      music: preferences.music,
      effects: effectsEnabled(),
      volume: preferences.volume,
      unlocked: unlocked && context?.state === 'running',
      supported: !!AudioConstructor,
      canPlayMusic: canPlayMusic(),
    };
  },
  subscribe(listener) {
    if (typeof listener !== 'function') return () => {};
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  dispose() {
    disposed = true;
    stopClock();
    stopVoices();
    listeners.clear();
    page?.removeEventListener('visibilitychange', onVisibility);
    browser?.removeEventListener('pagehide', onPageHide);
    browser?.removeEventListener('pageshow', onPageShow);
    try { context?.close().catch(() => {}); } catch {}
  },
});

function onPageHide() {
  stopClock();
  stopVoices();
  try { context?.suspend().catch(() => {}); } catch {}
}
function onPageShow() { if (unlocked && !page?.hidden) resume(); }
page?.addEventListener('visibilitychange', onVisibility);
browser?.addEventListener('pagehide', onPageHide);
browser?.addEventListener('pageshow', onPageShow);
