import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { transform } from 'esbuild';
import { loadOddLaws } from '../../ui/collection-load.mjs';

/** Capture scheduled notes and graph lifetimes, not an implementation snapshot. */
function audioEnvironment(t) {
  const storage = new Map();
  const contexts = [];
  const intervals = new Set();
  const parameter = () => ({
    value: 0, events: [],
    cancelScheduledValues() {},
    setTargetAtTime(value, at, duration) { this.events.push({ value, at, duration }); },
    setValueAtTime(value, at) { this.events.push({ value, at }); },
    linearRampToValueAtTime(value, at) { this.events.push({ value, at }); },
    exponentialRampToValueAtTime(value, at) { assert.ok(value > 0, 'Web Audio exponential targets must be positive'); this.events.push({ value, at }); },
  });
  const node = () => ({ connect() {}, disconnect() {}, gain: parameter(), frequency: parameter() });
  class Context {
    constructor() {
      this.currentTime = 0;
      this.state = 'suspended';
      this.destination = {};
      this.oscillators = [];
      contexts.push(this);
    }
    createGain() { return node(); }
    createDynamicsCompressor() {
      return { ...node(), threshold: parameter(), knee: parameter(), ratio: parameter(), attack: parameter(), release: parameter() };
    }
    createDelay() { return { ...node(), delayTime: parameter() }; }
    createBiquadFilter() { return node(); }
    createPeriodicWave() { return {}; }
    createOscillator() {
      const source = { ...node(), starts: [], stops: [], setPeriodicWave() {},
        start(at) { this.starts.push(at); }, stop(at) { this.stops.push(at); } };
      this.oscillators.push(source);
      return source;
    }
    async resume() { this.state = 'running'; this.onstatechange?.(); }
    async suspend() { this.state = 'suspended'; this.onstatechange?.(); }
    async close() { this.state = 'closed'; this.onstatechange?.(); }
  }
  const window = Object.assign(new EventTarget(), {
    AudioContext: Context,
    localStorage: { getItem: key => storage.get(key) || null, setItem: (key, value) => storage.set(key, value) },
  });
  const document = Object.assign(new EventTarget(), { hidden: false });
  // Restore the descriptors even when importing the browser module fails.
  for (const [name, value] of Object.entries({ window, document })) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original);
      else delete globalThis[name];
    });
    Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
  }
  return { window, document, storage, contexts, intervals };
}

test('collection scores share one graph and clock, respect host/phone preferences, and survive relaunch', async t => {
  const env = audioEnvironment(t);
  t.mock.method(globalThis, 'setInterval', fn => { const handle = { fn }; env.intervals.add(handle); return handle; });
  t.mock.method(globalThis, 'clearInterval', handle => env.intervals.delete(handle));
  const { audio } = await import(`../../ui/audio.js?integration=${Date.now()}`);
  t.after(() => audio.dispose());
  const modes = [];
  const custom = {
    SCORE: { title: 'Council test theme', bpm: 120, beatsPerBar: 4, bars: [{}, {}, {}, {}] },
    eventsForBar(index, mode) {
      modes.push({ index, mode });
      return [
        { instrument: 'woodwind', pitch: 69, beat: 0, duration: 2, level: .1 },
        { instrument: 'woodwind', pitch: 60, beat: 1, duration: 1, level: 0 },
        { instrument: 'bell', pitch: 60, beat: 2, duration: 1, level: 0 },
      ];
    },
    eventsForEffect(name) {
      return name === 'seal' ? [{ instrument: 'pizzicato', pitch: 60, beat: .5, duration: .5, level: .1 }] : [];
    },
  };

  audio.setContext({ role: 'host', view: 'game' });
  audio.setScore('odd-laws-society', custom);
  audio.setScene('council');
  assert.equal(env.contexts.length, 0, 'loading a game must not open audio before a gesture');
  await audio.unlock();
  const context = env.contexts[0];
  assert.equal(env.contexts.length, 1);
  assert.equal(env.intervals.size, 1);
  assert.equal(audio.getSettings().trackTitle, custom.SCORE.title);
  assert.equal(modes[0].mode, 'council');
  assert.equal(context.oscillators[0].frequency.events[0].value, 440);
  assert.equal(context.oscillators.length, 1, 'zero-level notes are silent rests, not invalid exponential ramps');
  const beforeEffect = context.oscillators.length;
  audio.effect('seal');
  assert.equal(context.oscillators.length, beforeEffect + 1);
  assert.equal(context.oscillators.at(-1).starts[0], .26, 'effect onset uses the active score beat length');

  audio.setMusic(false);
  assert.equal(env.intervals.size, 0);
  audio.setEffects(false);
  const muted = context.oscillators.length;
  audio.effect('seal');
  assert.equal(context.oscillators.length, muted);
  audio.setVolume(.27);
  audio.setScore('sofa-kingdoms');
  assert.notEqual(audio.getSettings().trackTitle, custom.SCORE.title);
  assert.equal(audio.getSettings().music, false, 'switching games preserves the player setting');
  audio.setMusic(true);
  assert.equal(env.intervals.size, 1);
  const sofaVoices = [...context.oscillators];
  audio.setScore('odd-laws-society', custom);
  assert.equal(env.intervals.size, 1, 'changing games replaces the single scheduler');
  assert.equal(env.contexts.length, 1, 'changing games keeps one AudioContext');
  assert.equal(sofaVoices.every(source => source.stops.length >= 2), true, 'old scheduled notes are stopped');

  audio.setContext({ role: 'player', view: 'game' });
  assert.equal(env.intervals.size, 0, 'a phone never plays the host soundtrack');
  assert.equal(audio.getSettings().effects, false, 'phones start quiet independently of host music');
  const quietPhone = context.oscillators.length;
  audio.effect('seal');
  assert.equal(context.oscillators.length, quietPhone);
  audio.setEffects(true);
  audio.effect('seal');
  assert.equal(context.oscillators.length, quietPhone + 1);
  assert.equal(env.intervals.size, 0, 'optional phone effects do not turn on music');

  audio.setContext({ role: 'host', view: 'game' });
  assert.equal(audio.getSettings().effects, false, 'host and phone effects retain separate values');
  env.document.hidden = true;
  env.document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(env.intervals.size, 0);
  assert.equal(context.state, 'suspended');
  env.document.hidden = false;
  env.document.dispatchEvent(new Event('visibilitychange'));
  await Promise.resolve();
  assert.equal(env.intervals.size, 1);
  audio.setContext({ role: null, view: 'collection' });
  assert.equal(env.intervals.size, 0, 'a game score cannot leak into the collection; the shell must select its menu score');
  const saved = JSON.parse(env.storage.get('sofa-arcade-audio-v1'));
  assert.deepEqual(saved, { music: true, effects: false, phoneEffects: true, volume: .27 });

  audio.dispose();
  const restored = (await import(`../../ui/audio.js?integration=relaunch-${Date.now()}`)).audio;
  t.after(() => restored.dispose());
  assert.equal(restored.getSettings().volume, .27);
  assert.equal(restored.getSettings().effects, false);
  restored.setContext({ role: 'player' });
  assert.equal(restored.getSettings().effects, true);
  assert.equal(env.contexts.length, 1, 'relaunch does not play without another gesture');
});

test('the six Dossier cues share a pulse, play complete loops and keep music off phones', async t => {
  const env = audioEnvironment(t);
  t.mock.method(globalThis, 'setInterval', fn => { env.intervals.add(fn); return fn; });
  t.mock.method(globalThis, 'clearInterval', fn => env.intervals.delete(fn));
  const { audio } = await import(`../../ui/audio.js?integration=dossier-${Date.now()}`);
  t.after(() => audio.dispose());
  const source = await readFile(new URL('../../games/party/bethlehem-dossier/soundtrack.ts', import.meta.url), 'utf8');
  const { code } = await transform(source, { loader: 'ts', format: 'esm' });
  const { bindAudio, setCue, previewMovement, movements } = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
  let current;
  const played = [];
  const api = { ...audio, setScore(id, score) {
    current = score;
    audio.setScore(id, { ...score, eventsForBar(index) {
      const notes = score.eventsForBar(index);
      played.push([score.SCORE.title, index, notes.length]);
      return notes;
    } });
  } };
  const leave = bindAudio(api, 'host');
  await audio.unlock();
  assert.equal(env.intervals.size, 0, 'lobby is quiet');
  const [context] = env.contexts;
  const { bpm, beatsPerBar } = current.SCORE;
  const duration = beatsPerBar * 60 / bpm;
  previewMovement('warroom');
  const [listen] = env.intervals;
  for (let i = 0; i < 6; i++) {
    context.currentTime += duration;
    listen();
  }
  assert.equal(played.at(-1)[1], 6);
  setCue('silent');
  setCue('warroom');
  assert.equal(played.at(-1)[1], 0, 'a case never resumes midway through the lobby preview');
  const [tick] = env.intervals;
  const titles = new Set();
  assert.deepEqual(movements.map(m => m.cue), ['warroom', 'ledgers', 'twist', 'escape', 'crossing', 'dawn']);
  for (const { cue, title, bars } of movements) {
    setCue(cue);
    const { SCORE, eventsForBar } = current;
    titles.add(SCORE.title);
    assert.equal(title, SCORE.title);
    assert.equal(bars, SCORE.bars.length);
    assert.deepEqual([SCORE.bpm, SCORE.beatsPerBar], [bpm, beatsPerBar]);
    assert.deepEqual([...env.intervals], [tick], 'a cue change must preserve the clock');
    for (let i = 0; i < SCORE.bars.length; i++) {
      const notes = eventsForBar(i);
      assert.ok(notes.some(n => n.beat === 0 && n.duration >= beatsPerBar - .1), 'a held part supports every bar');
      for (const n of notes) {
        assert.ok(n.beat >= 0 && n.beat < beatsPerBar && n.duration > 0);
        assert.ok(n.pitch > 0 && n.pitch < 128 && n.level > 0 && n.level < .3);
      }
      const before = context.oscillators.length;
      context.currentTime += duration;
      tick();
      assert.ok(context.oscillators.length > before);
    }
  }
  assert.equal(titles.size, 6);

  // More evidence changes the arrangement in place. Each earlier part must
  // remain in the new bar. No change of score or bar restart is necessary.
  setCue('ledgers');
  const ledger = current;
  for (let count = 0; count < 4; count++) {
    setCue('ledgers', count);
    assert.equal(current.SCORE, ledger.SCORE);
    const notes = ledger.eventsForBar(count);
    context.currentTime += duration;
    tick();
    assert.deepEqual(played.at(-1), ['Ink by Lamplight', count, notes.length]);
    if (!count) continue;
    setCue('ledgers', count - 1);
    const earlier = ledger.eventsForBar(count);
    assert.ok(earlier.length < notes.length && earlier.every(note => notes.includes(note)));
  }
  assert.equal(ledger.SCORE.bars.length, 96);
  setCue('ledgers', 3);
  for (let i = 0; i < ledger.SCORE.bars.length; i++) {
    for (const note of ledger.eventsForBar(i)) {
      assert.ok(note.beat >= 0 && note.beat < beatsPerBar && note.duration > 0);
      assert.ok(note.level > 0 && note.level < .3 && note.pitch > 0 && note.pitch < 128);
    }
  }

  // A live appeal gets one musical reply in the next scheduled measure.
  // Rejoining with a verdict, muting, pausing or leaving cancels any reply.
  const shared = (released, count = 3) => setCue('ledgers', count, undefined, released);
  const ordinary = index => ledger.eventsForBar(index).length;
  shared(true);
  context.currentTime += duration;
  tick();
  assert.deepEqual(played.at(-1), ['Ink by Lamplight', 4, ordinary(4)], 'no reload fanfare');
  const before = context.oscillators.length;
  const expected = ordinary(5);
  shared(false, 2);
  shared(true, 2);
  shared(true, 3);
  assert.equal(context.oscillators.length, before, 'no mid-bar notes');
  assert.deepEqual([...env.intervals], [tick], 'the appeal uses the existing clock');
  context.currentTime += duration;
  tick();
  assert.deepEqual(played.at(-1), ['Ink by Lamplight', 5, expected + 3]);
  shared(true);
  context.currentTime += duration;
  tick();
  assert.deepEqual(played.at(-1), ['Ink by Lamplight', 6, ordinary(6)], 'only once');
  for (const interrupt of ['pause', 'mute', 'volume', 'switch', 'hidden']) {
    const event = played.length;
    shared(false);
    shared(true);
    if (interrupt === 'pause') setCue('silent');
    if (interrupt === 'switch') setCue('twist');
    if (interrupt === 'mute') audio.setMusic(false);
    if (interrupt === 'volume') audio.setVolume(0);
    if (interrupt === 'hidden') {
      env.document.hidden = true;
      env.document.dispatchEvent(new Event('visibilitychange'));
      env.document.hidden = false;
      env.document.dispatchEvent(new Event('visibilitychange'));
    }
    await Promise.resolve();
    shared(true);
    audio.setMusic(true);
    audio.setVolume(.45);
    context.currentTime += duration;
    for (const next of env.intervals) next();
    assert.ok(played.length > event);
    for (const [, index, count] of played.slice(event)) assert.equal(count, ordinary(index), interrupt);
  }
  const variants = new Set();
  for (const road of ['wadi', 'coast', 'well']) {
    setCue('crossing', 4, road);
    variants.add(JSON.stringify(current.eventsForBar(0)));
    assert.equal(current.SCORE.title, 'Across the Brook');
    assert.equal(current.eventsForBar(0).some(n => n.instrument === 'bell'), road === 'coast');
  }
  assert.equal(variants.size, 3);
  setCue('silent');
  assert.equal(env.intervals.size, 0);
  leave();
  const phone = bindAudio(api, 'join');
  setCue('escape');
  assert.equal(env.intervals.size, 0);
  assert.equal(audio.getSettings().effects, false);
  phone();
});

test('only movements in the same game and suite share the clock and change on the next downbeat', async t => {
  const env = audioEnvironment(t);
  t.mock.method(globalThis, 'setInterval', fn => { const handle = { fn }; env.intervals.add(handle); return handle; });
  t.mock.method(globalThis, 'clearInterval', handle => env.intervals.delete(handle));
  const { audio } = await import(`../../ui/audio.js?integration=suite-${Date.now()}`);
  t.after(() => audio.dispose());
  const bars = [];
  const note = { instrument: 'pizzicato', pitch: 69, beat: 0, duration: 4, level: .1 };
  const score = (title, suite, bpm = 120) => ({
    SCORE: { title, bpm, beatsPerBar: 4, bars: [{}, {}, {}, {}], ...(suite === undefined ? {} : { suite }) },
    eventsForBar(index) { bars.push([title, index]); return [note]; },
    eventsForEffect() { return [note]; },
  });

  audio.setContext({ role: 'host', view: 'game' });
  audio.setScore('game', score('Opening', 'suite'));
  await audio.unlock();
  const [context] = env.contexts;
  const [clock] = env.intervals;
  const downbeat = context.oscillators[0].starts[0] + 2; // Four beats at 120 BPM.
  context.currentTime = downbeat - 1;
  audio.effect('cue');
  const [opening, cue] = context.oscillators;
  const releases = [[...opening.stops], [...cue.stops]];
  audio.setScore('game', score('Skipped', 'suite', 90));
  const finale = score('Finale', 'suite', 60);
  audio.setScore('game', finale);
  assert.equal(env.intervals.size, 1);
  assert.ok(env.intervals.has(clock), 'the original clock is still running');
  assert.equal(context.oscillators.length, 2, 'no mid-bar restart');

  context.currentTime = downbeat - .1;
  clock.fn();
  assert.deepEqual(bars, [['Opening', 0], ['Finale', 0]], 'the latest choice starts at its first bar');
  assert.equal(context.oscillators[2].starts[0], downbeat);
  assert.deepEqual([opening.stops, cue.stops], releases, 'the current note and effect keep their releases');
  context.currentTime = downbeat + 4 - .1;
  clock.fn();
  assert.deepEqual(bars.at(-1), ['Finale', 1]);
  assert.equal(context.oscillators[3].starts[0], downbeat + 4, 'subsequent bars follow the new tempo');

  audio.setScore('game', score('Replay', 'suite'));
  audio.setScore('game', finale);
  context.currentTime = downbeat + 8 - .1;
  clock.fn();
  assert.deepEqual(bars.at(-1), ['Finale', 2], 'skipping before replay starts preserves the phrase');

  const playing = context.oscillators.at(-1);
  audio.setScore('game', score('Reprise', 'suite'));
  audio.setMusic(false);
  assert.equal(env.intervals.size, 0);
  assert.ok(playing.stops.length > 1, 'mute still stops music during a pending change');
  audio.setMusic(true);

  for (const suite of ['suite', 'different', undefined, undefined, '', '', 1, 1]) {
    const music = context.oscillators.at(-1);
    audio.effect('cue');
    const effect = context.oscillators.at(-1);
    audio.setScore('other-game', score('Next', suite));
    assert.ok(music.stops.length > 1 && effect.stops.length > 1,
      'switching games, mismatched suites and matching invalid suites stop both voices');
    assert.equal(env.intervals.size, 1);
  }
  assert.equal(env.contexts.length, 1);
});

test('Peace survives the results lobby and only fades on the downbeat of a real rematch', async t => {
  const env = audioEnvironment(t);
  const { music } = await import('../../ui/party/games/nobody-got-past-us/music.mjs');
  const { audio } = await import(`../../ui/audio.js?integration=peace-${Date.now()}`);
  const id = 'nobody-got-past-us';
  const { opening, bpm, beatsPerBar } = music.peace.SCORE;
  const bar = beatsPerBar * 60 / bpm;
  const takes = [];
  t.mock.method(globalThis, 'setInterval', fn => { env.intervals.add(fn); return fn; });
  t.mock.method(globalThis, 'clearInterval', fn => env.intervals.delete(fn));
  t.mock.method(globalThis, 'fetch', async url => ({ ok: url === opening.url, arrayBuffer: async () => new ArrayBuffer(8) }));
  t.after(() => audio.dispose());
  // Build the graph before the first lobby frame. Only the acoustic take is cached.
  await audio.unlock();
  const [context] = env.contexts;
  context.decodeAudioData = async () => ({ duration: bar * opening.bars });
  context.createBufferSource = () => {
    const source = { ...context.createGain(), playbackRate: {}, stops: [],
      start(at) { this.at = at; }, stop(at) { this.stops.push(at); } };
    takes.push(source);
    return source;
  };
  audio.setScore(id, music.opening);
  audio.setContext({ role: 'host', view: 'lobby' });
  await new Promise(resolve => setImmediate(resolve));
  audio.setContext({ partyGame: id, view: 'waiting' });
  audio.setScore(id, music.peace);
  audio.setContext({ view: 'game' });
  const [clock] = env.intervals;
  const [take] = takes;
  assert.equal(takes.length, 1);
  const stop = take.at + opening.bars * bar;
  audio.setScore(id, music.peace);
  audio.setContext({ partyGame: null, view: 'lobby' });
  audio.setScore(id, music.opening);
  audio.setScore(id, music.peace);
  context.currentTime = take.at + bar - .1;
  clock();
  assert.deepEqual(take.stops, [stop], 'returning to results before the downbeat preserves the recording');
  assert.equal(takes.length, 1);
  audio.setContext({ partyGame: id, view: 'game' });
  audio.setScore(id, music.opening);
  const before = context.oscillators.length;
  const downbeat = take.at + 2 * bar;
  context.currentTime = downbeat - .1;
  clock();
  assert.deepEqual(take.stops, [stop, downbeat]);
  assert.equal(context.oscillators[before].starts[0], downbeat);
  assert.deepEqual([...env.intervals], [clock]);
});

test('the delivered WS4 score loads through the collection adapter and plays a complete 100 BPM loop', async t => {
  const modules = await loadOddLaws({
    origin: 'http://127.0.0.1:4177',
    importer(path) {
      const publicRules = /^\/games\/odd-laws-society\/(catalog|preview)\.mjs$/.test(path);
      return import(new URL(`../../${publicRules ? '' : 'ui'}${path}`, import.meta.url));
    },
    async fetcher(url) {
      assert.equal(url, 'http://127.0.0.1:4177/assets/odd-laws-society/manifest.json');
      return new Response(await readFile(new URL('../../public/assets/odd-laws-society/manifest.json', import.meta.url)));
    },
  });
  assert.equal(modules.mediaAvailable, true);
  assert.equal(modules.assets.manifestUrl, 'http://127.0.0.1:4177/assets/odd-laws-society/manifest.json');
  assert.equal(modules.score.SCORE.title, 'Lala Calls the House');
  assert.equal(modules.score.SCORE.bpm, 100);
  assert.equal(modules.score.SCORE.beatsPerBar, 4);
  assert.equal(modules.score.SCORE.bars.length, 32);
  assert.equal(typeof modules.createTutorial, 'function');
  assert.equal(typeof modules.rules.buildQuote, 'function');

  const env = audioEnvironment(t);
  t.mock.method(globalThis, 'setInterval', fn => { const handle = { fn }; env.intervals.add(handle); return handle; });
  t.mock.method(globalThis, 'clearInterval', handle => env.intervals.delete(handle));
  const { audio } = await import(`../../ui/audio.js?integration=ws4-${Date.now()}`);
  t.after(() => audio.dispose());
  const calls = [];
  const score = {
    ...modules.score,
    eventsForBar(index, scene) { calls.push({ index, scene }); return modules.score.eventsForBar(index, scene); },
  };
  const near = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < 1e-9, `${message}: ${actual} ≠ ${expected}`);
  function checkVoices(voices, events, at) {
    let index = 0;
    for (const note of events) {
      const voice = voices[index++];
      const onset = at + note.beat * .6, duration = note.duration * .6;
      assert.ok(voice, `Missing ${note.instrument} note at beat ${note.beat}`);
      near(voice.frequency.events[0].value, 440 * 2 ** ((note.pitch - 69) / 12), 'authored pitch');
      near(voice.starts[0], onset, 'beat-based onset');
      near(voice.stops[0], onset + duration + .035, 'authored note duration and shared release');
      if (note.instrument === 'bell') {
        const harmonic = voices[index++];
        near(harmonic.frequency.events[0].value, voice.frequency.events[0].value * 2, 'shared bell overtone');
        near(harmonic.starts[0], onset, 'bell onset');
      }
    }
    assert.equal(index, voices.length, 'one authored score plus its shared bell timbre, without another soundtrack');
  }

  audio.setContext({ role: 'host', view: 'game', phase: 'playing' });
  audio.setScore('odd-laws-society', score);
  audio.setScene('council');
  assert.equal(env.contexts.length, 0, 'real score loading is silent before a user gesture');
  await audio.unlock();
  const context = env.contexts[0];
  assert.equal(env.intervals.size, 1);
  checkVoices(context.oscillators, modules.score.eventsForBar(0, 'council'), .045);
  const sceneChanges = new Map([[1, 'term1'], [5, 'term2'], [9, 'term3'], [13, 'celebrate'], [29, 'lobby']]);
  const sceneAt = bar => bar < 4 ? 'council' : bar < 8 ? 'term1' : bar < 12 ? 'term2' : bar < 16 ? 'term3' : bar < 32 ? 'celebrate' : 'lobby';
  for (let bar = 1; bar <= 32; bar++) {
    if (sceneChanges.has(bar)) audio.setScene(sceneChanges.get(bar));
    const before = context.oscillators.length;
    const at = .045 + bar * 2.4;
    context.currentTime = at - .1;
    for (const interval of env.intervals) interval.fn();
    assert.deepEqual(calls.at(-1), { index: bar % 32, scene: sceneAt(bar) });
    assert.equal(calls.length, bar + 1, 'no missed bars or duplicate scheduler');
    checkVoices(context.oscillators.slice(before), modules.score.eventsForBar(bar % 32, sceneAt(bar)), at);
  }
  assert.equal(calls[32].index, 0, 'the authored 32-bar loop returns after 76.8 seconds');
  assert.equal(env.contexts.length, 1);
  assert.equal(env.intervals.size, 1);

  audio.setMusic(false);
  audio.setEffects(false);
  audio.setVolume(.27);
  assert.equal(env.intervals.size, 0);
  audio.setContext({ role: 'player', view: 'game' });
  const quiet = context.oscillators.length;
  for (const name of ['build', 'coin', 'influence', 'street', 'seal', 'reveal', 'stamp', 'festival', 'win', 'tie']) audio.effect(name);
  assert.equal(context.oscillators.length, quiet, 'a controller starts quiet for the real effect vocabulary');
  audio.setEffects(true);
  for (const name of ['build', 'coin', 'influence', 'street', 'seal', 'reveal', 'stamp', 'festival', 'win', 'tie']) {
    const before = context.oscillators.length;
    audio.effect(name);
    checkVoices(context.oscillators.slice(before), modules.score.eventsForEffect(name), context.currentTime + .01);
  }
  const afterCues = context.oscillators.length;
  audio.effect('move');
  assert.equal(context.oscillators.length, afterCues, 'unknown Odd Laws effect names remain silent');
  audio.setMusic(true);
  assert.equal(env.intervals.size, 0, 'even saved music-on preference cannot start a phone soundtrack');
  audio.setContext({ role: 'host', view: 'game' });
  assert.equal(audio.getSettings().effects, false, 'host effects retain their independent saved control');
  assert.equal(env.intervals.size, 1);
  const oldVoices = [...context.oscillators];
  audio.setScore('sofa-kingdoms');
  assert.equal(env.contexts.length, 1);
  assert.equal(env.intervals.size, 1);
  assert.ok(oldVoices.every(voice => voice.stops.length >= 2), 'returning to Sofa Kingdoms silences the old composed score');
  audio.setContext({ role: null, view: 'collection' });
  assert.equal(env.intervals.size, 0);
  assert.deepEqual(JSON.parse(env.storage.get('sofa-arcade-audio-v1')), { music: true, effects: false, phoneEffects: true, volume: .27 });
});

test('the built-in menu score unlocks once, keeps its full composed loop, and switches through one graph and clock', async t => {
  const menu = await import('../../ui/media/sofa-menu/score.mjs');
  const sofa = await import('../../ui/score.mjs');
  const oddScore = await import('../../ui/media/odd-laws-society/score.mjs');
  const oddEffects = await import('../../ui/media/odd-laws-society/effects.mjs');
  const odd = { ...oddScore, ...oddEffects };

  const env = audioEnvironment(t);
  let clockStarts = 0;
  t.mock.method(globalThis, 'setInterval', fn => {
    clockStarts++;
    const handle = { fn };
    env.intervals.add(handle);
    assert.ok(env.intervals.size <= 1, 'there must never be overlapping soundtrack clocks');
    return handle;
  });
  t.mock.method(globalThis, 'clearInterval', handle => env.intervals.delete(handle));
  const { audio } = await import(`../../ui/audio.js?integration=menu-${Date.now()}`);
  t.after(() => audio.dispose());
  const near = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < 1e-9, `${message}: ${actual} ≠ ${expected}`);
  function checkVoices(voices, events, at, bpm) {
    // This graph only implements oscillators. The buffer-capable graph
    // below covers percussion, sample loading and delayed scheduler ticks.
    let cursor = 0;
    for (const note of events.filter(event => event.level > 0 && !['kick', 'rim', 'sweep'].includes(event.instrument))) {
      const voice = voices[cursor++];
      const onset = at + note.beat * 60 / bpm, duration = note.duration * 60 / bpm;
      assert.ok(voice, `Missing ${note.instrument} note at beat ${note.beat}`);
      near(voice.frequency.events[0].value, 440 * 2 ** ((note.pitch - 69) / 12), 'authored pitch');
      near(voice.starts[0], onset, 'authored beat onset');
      near(voice.stops[0], onset + duration + .035, 'authored duration with shared release');
      if (note.instrument === 'bell') {
        const harmonic = voices[cursor++];
        assert.ok(harmonic, 'a bell retains the shared quiet upper partial');
        near(harmonic.frequency.events[0].value, voice.frequency.events[0].value * 2, 'bell upper partial');
        near(harmonic.starts[0], onset, 'bell onset');
      }
    }
    assert.equal(cursor, voices.length, 'exactly the authored events and existing bell partials are scheduled');
  }

  audio.setScore('sofa-menu');
  audio.setContext({ role: null, view: 'collection' });
  assert.equal(audio.getSettings().trackTitle, menu.SCORE.title);
  assert.equal(audio.getSettings().canPlayMusic, true);
  assert.equal(env.contexts.length, 0, 'preparing the collection is silent before a gesture');
  assert.equal(env.intervals.size, 0);
  await audio.unlock();
  const context = env.contexts[0];
  assert.equal(env.contexts.length, 1);
  assert.equal(env.intervals.size, 1);
  checkVoices(context.oscillators, menu.eventsForBar(0), .045, menu.SCORE.bpm);
  const firstClock = [...env.intervals][0];
  const firstVoices = context.oscillators.length;
  for (let render = 0; render < 12; render++) {
    audio.setScore('sofa-menu');
    audio.setContext({ role: null, view: 'collection' });
    audio.setScene('lobby');
  }
  assert.equal(clockStarts, 1, 'repeat renders do not restart the musical phrase');
  assert.equal([...env.intervals][0], firstClock);
  assert.equal(context.oscillators.length, firstVoices, 'repeat renders do not replay the opening notes');

  const barSeconds = 60 / menu.SCORE.bpm * menu.SCORE.beatsPerBar;
  for (let bar = 1; bar <= menu.SCORE.bars.length; bar++) {
    const before = context.oscillators.length;
    const at = .045 + bar * barSeconds;
    context.currentTime = at - .1;
    firstClock.fn();
    checkVoices(context.oscillators.slice(before), menu.eventsForBar(bar % menu.SCORE.bars.length), at, menu.SCORE.bpm);
  }
  assert.equal(clockStarts, 1, 'a complete menu loop and its return keep the same clock');

  const route = (id, module, view, expectedTitle) => {
    const old = [...context.oscillators];
    audio.setContext({ role: null, view });
    audio.setScore(id, module);
    assert.equal(audio.getSettings().trackTitle, expectedTitle);
    assert.equal(env.contexts.length, 1, 'navigation reuses the unlocked graph');
    assert.equal(env.intervals.size, 1, 'only the destination soundtrack has a clock');
    assert.ok(old.every(voice => voice.stops.length >= 2), 'old scheduled notes are stopped at a score change');
  };
  route('sofa-kingdoms', null, 'detail', sofa.SCORE.title);
  audio.setContext({ role: 'host', view: 'game', phase: 'playing' });
  route('sofa-menu', null, 'collection', menu.SCORE.title);
  route('odd-laws-society', odd, 'detail', odd.SCORE.title);
  audio.setContext({ role: 'host', view: 'game', phase: 'playing' });
  audio.setScene('council');
  route('sofa-menu', null, 'collection', menu.SCORE.title);

  // A menu cue is still written in menu beats when a click has just selected
  // a game with a different tempo. Music remains off throughout this check.
  audio.setMusic(false);
  for (const [id, module] of [['sofa-menu', null], ['sofa-kingdoms', null], ['odd-laws-society', odd]]) {
    audio.setContext({ role: null, view: id === 'sofa-menu' ? 'collection' : 'detail' });
    audio.setScore(id, module);
    for (const name of ['menu-select', 'menu-back', 'menu-confirm']) {
      const before = context.oscillators.length;
      audio.effect(name);
      checkVoices(context.oscillators.slice(before), menu.eventsForEffect(name), context.currentTime + .01, menu.SCORE.bpm);
    }
    const beforeUnknown = context.oscillators.length;
    audio.effect('menu-not-a-cue');
    assert.equal(context.oscillators.length, beforeUnknown, 'an unknown menu effect is silent on every soundtrack');
    assert.equal(env.intervals.size, 0, 'effects do not start a muted soundtrack');
  }
  audio.setScore('sofa-menu');
  audio.setContext({ role: null, view: 'collection' });
  const unknown = context.oscillators.length;
  audio.effect('not-a-real-effect');
  assert.equal(context.oscillators.length, unknown, 'menu unknown names never fall through to a game effect');

  audio.setEffects(false);
  const mutedEffects = context.oscillators.length;
  for (const cue of ['menu-select', 'menu-back', 'menu-confirm']) audio.effect(cue);
  assert.equal(context.oscillators.length, mutedEffects);
  audio.setMusic(true);
  assert.equal(env.intervals.size, 1, 'music runs independently when effects are off');
  audio.setVolume(0);
  assert.equal(env.intervals.size, 0, 'zero volume stops scheduling rather than generating inaudible music');
  audio.setEffects(true);
  const zeroVolume = context.oscillators.length;
  audio.effect('menu-confirm');
  assert.equal(context.oscillators.length, zeroVolume);
  audio.setVolume(.27);
  audio.setEffects(false);
  assert.equal(env.intervals.size, 1);

  env.document.hidden = true;
  env.document.dispatchEvent(new Event('visibilitychange'));
  assert.equal(env.intervals.size, 0);
  assert.equal(context.state, 'suspended');
  const hiddenVoices = context.oscillators.length;
  audio.effect('menu-confirm');
  assert.equal(context.oscillators.length, hiddenVoices);
  env.document.hidden = false;
  env.document.dispatchEvent(new Event('visibilitychange'));
  await Promise.resolve();
  assert.equal(context.state, 'running');
  assert.equal(env.intervals.size, 1, 'visibility return restores only one menu clock');

  // The shell retains player intent on Join and on a phone's collection exit.
  // Even saved music-on never authorizes a soundtrack in that player context.
  audio.setContext({ role: 'player', view: 'join' });
  assert.equal(env.intervals.size, 0);
  assert.equal(audio.getSettings().effects, false);
  const phoneVoices = context.oscillators.length;
  await audio.unlock();
  for (const cue of ['menu-select', 'menu-back', 'menu-confirm']) audio.effect(cue);
  audio.setContext({ role: 'player', view: 'collection' });
  audio.setScore('sofa-menu');
  assert.equal(audio.getSettings().canPlayMusic, false);
  assert.equal(env.intervals.size, 0);
  assert.equal(context.oscillators.length, phoneVoices, 'join and phone-menu gestures stay quiet by default');
  audio.setEffects(true);
  audio.effect('menu-select');
  assert.ok(context.oscillators.length > phoneVoices, 'phone effects require a deliberate opt-in');
  assert.equal(env.intervals.size, 0, 'opting into phone effects never enables menu music');
  audio.setContext({ role: 'host', view: 'collection' });
  assert.equal(audio.getSettings().effects, false, 'phone effects do not change the host preference');
  assert.equal(env.intervals.size, 1);
  const saved = { music: true, effects: false, phoneEffects: true, volume: .27 };
  assert.deepEqual(JSON.parse(env.storage.get('sofa-arcade-audio-v1')), saved);

  audio.dispose();
  assert.equal(env.intervals.size, 0);
  assert.equal(context.state, 'closed');
  const restored = (await import(`../../ui/audio.js?integration=menu-reload-${Date.now()}`)).audio;
  t.after(() => restored.dispose());
  restored.setScore('sofa-menu');
  restored.setContext({ role: null, view: 'collection' });
  assert.equal(env.contexts.length, 1, 'reloading preferences does not create a new graph without a gesture');
  assert.equal(restored.getSettings().volume, saved.volume);
  assert.equal(restored.getSettings().music, saved.music);
  assert.equal(restored.getSettings().effects, saved.effects);
  assert.equal(restored.getSettings().unlocked, false);
  restored.setContext({ role: 'player', view: 'collection' });
  assert.equal(restored.getSettings().effects, saved.phoneEffects);
  assert.equal(restored.getSettings().canPlayMusic, false);
});

test('a late timer skips missed attacks but the menu band stays on the original quarter-note grid', async t => {
  const env = audioEnvironment(t);
  const { SCORE, eventsForBar } = await import('../../ui/media/sofa-menu/score.mjs');
  const { audio } = await import(`../../ui/audio.js?integration=beat-${Date.now()}`);
  t.after(() => audio.dispose());
  t.mock.method(globalThis, 'setInterval', fn => { env.intervals.add(fn); return fn; });
  t.mock.method(globalThis, 'clearInterval', fn => env.intervals.delete(fn));
  const urls = [];
  t.mock.method(globalThis, 'fetch', async url => {
    urls.push(url);
    return { ok: url === SCORE.kit, arrayBuffer: async () => new ArrayBuffer(8) };
  });
  await audio.unlock();
  const [context] = env.contexts;
  const hits = [];
  const decoded = { duration: 4.28 };
  context.decodeAudioData = async () => decoded;
  context.sampleRate = 32000;
  context.createBuffer = (_, size) => ({ getChannelData: () => new Float32Array(size) });
  context.createBufferSource = () => {
    const source = { ...context.createGain(), playbackRate: {}, stops: [],
      start(at, offset) { this.at = at; this.offset = offset; hits.push(this); },
      stop(at) { this.stops.push(at); } };
    return source;
  };

  audio.setContext({ role: 'player', view: 'collection' });
  audio.setScore('sofa-menu');
  assert.deepEqual(urls, [], 'a controller never loads the kit');
  audio.setContext({ role: null, view: 'collection' });
  const quarter = 60 / SCORE.bpm;
  const bar = quarter * SCORE.beatsPerBar;
  const start = context.oscillators[0].starts[0];
  assert.ok(hits.length && hits.every(h => h.buffer !== decoded), 'cold-start percussion plays before decoding');
  await new Promise(resolve => setImmediate(resolve));
  const [tick] = env.intervals;
  const check = (cursor, delay) => {
    const at = start + bar * cursor;
    context.currentTime = at + delay;
    const osc = context.oscillators.length;
    hits.length = 0;
    tick();
    const expected = eventsForBar(cursor).filter(n =>
      ['kick', 'sweep', 'rim', 'felt'].includes(n.instrument) && n.beat * quarter >= delay);
    assert.ok(expected.length > 0);
    assert.equal(hits.length, expected.length, 'no missed notes replayed together');
    for (const [i, n] of expected.entries()) {
      const hit = hits[i];
      assert.equal(hit.buffer, decoded);
      assert.ok(Math.abs(hit.at - (at + n.beat * quarter)) < 1e-8, 'scheduled at the original beat');
      assert.ok(hit.at >= context.currentTime && hit.offset > 0 && hit.offset < decoded.duration);
    }
    assert.ok(context.oscillators.slice(osc).every(v => v.starts[0] >= context.currentTime));
  };
  check(1, -.08);
  check(7, .5 * quarter);
  check(8, -.1);
  check(SCORE.bars.length * 2 + 2, quarter * 2.1);
  check(SCORE.bars.length * 2 + 3, -.1);
  assert.equal(urls.filter(url => url === SCORE.kit).length, 1);
  assert.deepEqual([...env.intervals], [tick]);
  audio.setMusic(false);
  assert.ok(hits.every(hit => hit.stops.length === 2), 'muting retires scheduled sample voices too');
  audio.setContext({ role: 'host', view: 'lobby' });
  const before = context.oscillators.length;
  audio.effect('join');
  assert.ok(context.oscillators.length > before, 'a join stays audible when the party lobby uses the menu score');
});
