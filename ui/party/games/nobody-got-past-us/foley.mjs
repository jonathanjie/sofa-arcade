/** Three local recordings on the TV effects bus. Use the two distinct transients
 * of the desk recording for a dry page turn and the Captain's heavy seal. */
import { HUSH_AT } from './timeline.mjs';
import { puzzleSound } from '../../kit/puzzle-sound.mjs';
import { roomPan } from '../../kit/spatial.mjs';
import { FIRES, GARDEN, PLACES, STONE } from './maps.mjs';

const pan = spot => roomPan(spot, GARDEN.centre, 46);

// Read the shared picture, never the private solution. In particular, no
// sound depends on whether a vote is right or which bell belongs where.
function mechanisms(play, next, before, kind) {
  if (before.stage !== 'play' || next.part !== before.part) return;
  if (next.part === 2) {
    if (kind === 'match') play('seal', .23, 1.3);
    if (kind === 'ink') play('reed', .17, next.phase === 'oath' ? 1.12 : 1.52);
    if (kind === 'truth') play('seal', .33, .82);
    return;
  }
  if (next.part !== 1 || next.hush != null || next.rings?.length) return;
  if (kind === 'print') {
    play('seal', .32, .93, pan(STONE));
    play('bead', .15, .78, pan(STONE), .18);
  }
  if (next.fires !== before.fires) {
    const i = [...next.fires].findIndex((v, n) => v !== before.fires[n]);
    play('reed', .18, .6, pan(FIRES[i]));
  }
  for (const [i, [place, , rocks]] of next.gaps.entries()) {
    const prior = before.gaps[i][2];
    if (rocks.length === prior.length) continue;
    const [x, z] = PLACES[place].gap;
    const size = (rocks.length > prior.length ? rocks : prior).at(-1);
    play('rubble', .23, 1.34 - size * .13, pan({ x, z }));
    break;
  }
  const ropes = next.ropes;
  if (ropes.ends.some(([a, b], i) => a !== before.ropes.ends[i][0] || b !== before.ropes.ends[i][1])) {
    play('cord', .23, 1, pan(STONE));
  }
  if (ropes.pull > 0 && !before.ropes.pull) play('cord', .24, .57, pan(STONE));
}

export function mountFoley(sound) {
  const puzzle = puzzleSound(sound);
  const clips = new Map();
  const voices = new Set();
  let retired = false;
  let loading = false;
  let outside = false;
  let air;
  let lastPaper = -1;
  let count = 0;
  let previous;
  const output = () => !retired && sound.hostEffects?.();

  async function load(context, name) {
    const response = await fetch(`/assets/party/nobody-got-past-us/${name}.mp3`);
    if (!response.ok || retired) return;
    const clip = await context.decodeAudioData(await response.arrayBuffer());
    if (retired) return;
    clips.set(name, clip);
    if (name === 'night') sync();
  }

  function play(name, level, rate, offset = 0, length) {
    const bus = output();
    if (!bus || !clips.has(name)) return;
    const ctx = bus.context;
    const source = ctx.createBufferSource();
    const volume = ctx.createGain();
    const at = ctx.currentTime;
    source.buffer = clips.get(name);
    source.loop = name === 'night';
    source.playbackRate.value = rate;
    volume.gain.value = level;
    if (source.loop) {
      volume.gain.setValueAtTime(0, at);
      volume.gain.linearRampToValueAtTime(level, at + 1.8);
    }
    source.connect(volume).connect(bus);
    const voice = { source, volume };
    voices.add(voice);
    source.onended = () => { voices.delete(voice); source.disconnect(); volume.disconnect(); };
    source.start(at, offset, length);
    return voice;
  }

  function fade({ source, volume }, seconds) {
    const now = volume.context.currentTime;
    volume.gain.cancelScheduledValues(now);
    volume.gain.setTargetAtTime(0, now, seconds / 5);
    source.stop(now + seconds);
  }
  function sync() {
    const bus = output();
    if (!bus) {
      for (const voice of voices) fade(voice, .04);
      air = null;
      return;
    }
    if (!loading) {
      loading = true;
      void Promise.allSettled(['paper', 'strike', 'night'].map(name => load(bus.context, name)));
    }
    if (outside && !air) air = play('night', .043, .93);
    if (!outside && air) { fade(air, 1.65); air = null; }
  }

  const off = sound.subscribe(sync);
  document.addEventListener('visibilitychange', sync);
  sync();
  return {
    update(next, paused = false) {
      puzzle.pause(paused || next.stage !== 'play' || next.part === 3 || next.hush != null);
      const before = previous;
      previous = next;
      const garden = next.stage === 'play' && next.part === 1 && (next.hush == null || next.hush < HUSH_AT.crickets);
      if (garden !== outside) { outside = garden; sync(); }
      if (paused || !before || !output()) return;
      const fresh = next.news.n !== before.news.n;
      const kind = fresh && next.news.kind;
      if (next.stage === 'play') mechanisms(puzzle.play, next, before, kind);
      if (kind === 'quake') play('strike', .73, 1);
      if (kind === 'match' || kind === 'print' || kind === 'truth') play('paper', .30, kind === 'truth' ? .75 : .97, 1.21);
      if ((next.stage === 'story' && next.turn !== before.turn) || kind === 'tear' || kind === 'ink') {
        const now = output().context.currentTime;
        if (now - lastPaper < .12) return;
        lastPaper = now;
        const rate = kind === 'ink' ? 1.26 : [.89, 1.08, .96][count++ % 3];
        play('paper', kind === 'tear' ? .56 : .33, rate, .048, .73);
      }
    },
    dispose() {
      puzzle.dispose();
      retired = true;
      off();
      document.removeEventListener('visibilitychange', sync);
      sync();
    },
  };
}
