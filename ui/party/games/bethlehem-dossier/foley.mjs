/** A single host mix. A recording supplies the attack, the room gives it weight.
 * Bake each tail once, as in science-lab's sound bench, never on the animation thread per hit. */
import { puzzleSound } from '../../kit/puzzle-sound.mjs';
import { roomPan, stereo } from '../../kit/spatial.mjs';
import { PALACE } from './world.mjs';
import { TOWN } from './town-map.mjs';

const takes = {
  press: [91, .105], heel: [138, .06], latch: [388, .022], knob: [275, .026],
  crank: [202, .08], bleat: null, hills: null,
};

function resonate(take, mode) {
  if (!mode) return take;
  const [hz, decay] = mode;
  const samples = take.getChannelData(0);
  const start = samples.findIndex(x => Math.abs(x) > .08);
  if (start < 0) return take;
  for (let i = start; i < samples.length; i++) {
    const t = (i - start) / take.sampleRate;
    const angle = t * hz * Math.PI * 2;
    samples[i] = .8 * samples[i] + .18 * Math.exp(-t / decay) * (Math.sin(angle) + .36 * Math.sin(2.17 * angle));
  }
  return take;
}

/** A sole sliding over stone, then the heel. Keep the hard original for knocks. */
function footstep(ctx, take) {
  const rate = take.sampleRate;
  const step = ctx.createBuffer(1, Math.ceil(.46 * rate), rate);
  const out = step.getChannelData(0);
  const raw = take.getChannelData(0);
  let seed = 13, sole = 0, dust = 0, stone = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate;
    seed = seed * 16807 % 2147483647;
    dust += (1 - Math.exp(-13500 / rate)) * (seed / 1073741824 - 1 - dust);
    stone += (1 - Math.exp(-1700 / rate)) * (dust - stone);
    sole += (1 - Math.exp(-4400 / rate)) * ((raw[i - Math.round(.055 * rate)] ?? 0) - sole);
    const scrape = Math.exp(-(((t - .066) / .034) ** 2)) + .46 * Math.exp(-(((t - .21) / .058) ** 2));
    out[i] = .82 * sole + .23 * scrape * (dust - stone);
  }
  return step;
}

const position = id => roomPan(PALACE.stations.find(s => s.id === id), PALACE.centre, 42);
const scales = position('scales');
const dial = position('dial');
const abacus = position('abacus');

function mechanisms(play, next, last) {
  if (next.part !== last?.part || last.stage !== 'play') return;
  if (next.part === 1) {
    const row = next.rods.findIndex((value, i) => value !== last.rods[i]);
    if (row >= 0) {
      const count = Math.min(3, Math.abs(next.rods[row] - last.rods[row]));
      for (let i = 0; i < count; i++) play('bead', .21 - i * .04, 1.24 - row * .10 + i * .04, abacus, i * .07);
    }
    if (next.dial !== last.dial) play('pawl', .13, next.dial % 2 ? 1 : .93, dial);
    if (next.news.n !== last.news.n && next.news.kind === 'weigh' && next.balance !== undefined) {
      play('weight', .15, .96, scales);
    }
  }
  if (next.part === 2 && next.balance !== last.balance) {
    if (next.balance !== undefined) {
      const impact = Math.abs(next.balance - (last.balance ?? 0));
      play('weight', .14 + Math.min(.18, impact * .26), next.balance > (last.balance ?? 0) ? 1 : 1.28, scales);
      play('pawl', .10, 1.24, scales, .055);
    } else if (next.news.kind === 'lock') {
      play('weight', .22, 1, scales);
      play('pawl', .23, .79, scales, .19);
    }
  }
  if (next.part === 3 && next.torches !== last.torches) {
    const n = [...next.torches].findIndex((on, i) => on !== last.torches[i]);
    const pan = roomPan(TOWN.stations.find(s => s.id === 'torch' + n), TOWN.centre, 42);
    play('reed', .16, next.torches[n] === '1' ? 1.2 : .52, pan);
  }
}

export function mountFoley(sound) {
  const puzzle = puzzleSound(sound);
  const clips = new Map();
  const voices = new Set();
  const readyAt = new Map();
  let loading = false;
  let outside = false;
  let bed = null;
  let retired = false;
  let tooth = 0;
  const bus = () => !retired && sound.hostEffects?.();

  async function load(ctx, name) {
    const response = await fetch(`/assets/party/bethlehem-dossier/${name}.mp3`);
    if (!response.ok || retired) return;
    const clip = await ctx.decodeAudioData(await response.arrayBuffer());
    if (retired) return;
    clips.set(name, resonate(clip, takes[name]));
    if (name === 'heel') clips.set('boot', footstep(ctx, clip));
    if (name === 'hills') sync();
  }

  function play(name, level, rate = 1, delay = 0, pan = 0) {
    const output = bus();
    if (!output || !clips.has(name)) return null;
    const ctx = output.context;
    const at = ctx.currentTime + delay;
    const source = ctx.createBufferSource();
    const gain = ctx.createGain();
    source.buffer = clips.get(name);
    source.loop = name === 'hills';
    source.playbackRate.value = rate;
    gain.gain.setValueAtTime(source.loop ? 0 : level, at);
    if (source.loop) gain.gain.linearRampToValueAtTime(level, at + 1.8);
    const channel = pan ? stereo(output, pan) : null;
    source.connect(gain).connect(channel ?? output);
    const voice = { source, gain };
    voices.add(voice);
    source.onended = () => { voices.delete(voice); source.disconnect(); gain.disconnect(); channel?.disconnect(); };
    source.start(at);
    return voice;
  }

  function stop({ source, gain }, fade) {
    const now = gain.context.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0, now, fade / 4);
    source.stop(now + fade);
  }

  function sync() {
    const output = bus();
    if (!output) {
      for (const voice of voices) stop(voice, .035);
      bed = null;
      return;
    }
    if (!loading) {
      loading = true;
      // A missing clip leaves the original synthesized effects intact.
      void Promise.allSettled(Object.keys(takes).map(name => load(output.context, name)));
    }
    if (outside && !bed) bed = play('hills', .066, .92);
    if (!outside && bed) { stop(bed, .8); bed = null; }
  }

  function ready(kind, interval) {
    const ctx = bus()?.context;
    if (!ctx || ctx.currentTime < (readyAt.get(kind) ?? 0)) return false;
    readyAt.set(kind, ctx.currentTime + interval);
    return true;
  }

  const unsubscribe = sound.subscribe(sync);
  document.addEventListener('visibilitychange', sync);
  sync();
  return {
    // Follow the press animation's clock, including its dropped-frame catch-up.
    effect(kind) {
      if (!sound.hostEffects) return sound.effect(kind);
      if (!ready('press', .075)) return;
      sound.effect(kind);
      if (kind === 'stamp') play('press', .29, ++tooth % 2 ? .91 : 1.02);
      if (kind === 'detent') play(++tooth % 2 ? 'knob' : 'latch', .105);
      if (kind === 'twist') play('crank', .19, .76);
      if (kind === 'click') play('heel', .13, 1.16);
    },
    update(next, last, paused = false) {
      puzzle.pause(paused || next.stage !== 'play');
      if (!paused && next.stage === 'play') mechanisms(puzzle.play, next, last);
      const town = next.part === 3 && next.stage === 'play';
      if (town !== outside) { outside = town; sync(); }
      if (next.stage !== 'play') return;
      if (next.boots && !last?.boots) {
        // A warning even when another event replaced the boots in the news slot.
        // A general warning moves towards the centre. No guard position is revealed.
        for (let i = 0; i < 4; i++) play('boot', .16 + .058 * i, i % 2 ? .97 : .89, i * .46, (3 - i) * .105);
      }
      const { n, kind, source } = next.news;
      if (!last || last.news.n === n) return;
      if (kind === 'open' && next.part === 2) play('crank', .24, .58);
      if (kind === 'beat') play('press', .19, .72);
      if (kind === 'turn' && ready('turn', .09)) play('latch', .085);
      const pan = next.part === 3 ? roomPan(next.news.spot, TOWN.centre, 26 + 16) : 0;
      if (kind === 'ring') play('knob', .13, 1.27, 0, pan);
      if (kind === 'noise' && source === 'lamb' && ready('flock', 1.1)) play('bleat', .14, 1, 0, pan);
      if (kind === 'noise' && source === 'door') play('heel', .15, .92, 0, pan);
      if (kind === 'noise' && source === 'bell') play('latch', .17, .71, 0, pan);
    },
    dispose() {
      puzzle.dispose();
      unsubscribe();
      document.removeEventListener('visibilitychange', sync);
      retired = true;
      sync();
      clips.clear();
    },
  };
}
