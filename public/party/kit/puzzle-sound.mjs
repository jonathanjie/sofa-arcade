import { stereo } from './spatial.mjs';

// Each material is a short attack and a few inharmonic resonances. Render
// once per room, so dragging a bead or dial never runs synthesis per frame.
// [recording, start, length, attack level, [frequency, decay, amplitude]…]
const materials = {
  bead: ['wax', .77, .09, 1.5, [780, .012, .095], [1780, .008, .08]],
  pawl: ['wax', .91, .10, 1.6, [1190, .011, .086], [2870, .008, .065]],
  weight: ['wax', 0, .18, 1, [164, .028, .11], [606, .044, .036], [1430, .057, .038], [2234, .036, .027]],
  seal: ['wax', 0, .22, .85, [105, .053, .24], [264, .025, .12]],
  rubble: ['scrape', .10, .59, .72, [88, .104, .2], [182, .07, .15]],
  reed: ['scrape', .02, .16, .48, [1940, .015, .04]],
  cord: ['scrape', .31, .15, .40, [174, .064, .16], [369, .042, .07]],
};

function shape(context, take, [, start, length, level, ...modes]) {
  const rate = context.sampleRate;
  const clip = context.createBuffer(1, Math.ceil(rate * Math.max(length, ...modes.map(([, decay]) => decay * 5))), rate);
  const raw = take.getChannelData(0);
  const out = clip.getChannelData(0);
  const from = Math.round(rate * start);
  for (let i = 0; i < out.length; i++) {
    const t = i / rate;
    const edge = Math.max(0, Math.min(1, (length - t) / .025));
    let value = (raw[from + i] ?? 0) * level * edge;
    for (const [hz, decay, amplitude] of modes) value += amplitude * Math.sin(Math.PI * 2 * hz * t) * Math.exp(-t / decay);
    out[i] = value * Math.min(1, t / .003, (out.length - i) / (.01 * rate));
  }
  return clip;
}

export function puzzleSound(sound) {
  const clips = new Map();
  const voices = new Set();
  const nextAt = new Map();
  let loading, retired = false, paused = false;
  const output = () => !retired && !paused && sound.hostEffects?.();

  async function load(context, name) {
    const response = await fetch(`/assets/party/ambience/${name}.mp3`);
    if (!response.ok || retired) return;
    const take = await context.decodeAudioData(await response.arrayBuffer());
    if (retired) return;
    for (const [key, recipe] of Object.entries(materials)) {
      if (recipe[0] === name) clips.set(key, shape(context, take, recipe));
    }
  }

  function sync() {
    const bus = output();
    if (!bus) {
      for (const source of voices) source.stop();
      nextAt.clear();
    } else if (!loading) {
      loading = Promise.allSettled(['wax', 'scrape'].map(name => load(bus.context, name)));
    }
  }
  const off = sound.subscribe(sync);
  document.addEventListener('visibilitychange', sync);
  sync();
  return {
    ready: () => loading,
    pause(value) {
      if (paused === value) return;
      paused = value;
      sync();
    },
    play(key, level, rate = 1, pan = 0, delay = 0) {
      const bus = output();
      if (!bus || !clips.has(key) || voices.size >= 10) return;
      const ctx = bus.context;
      const at = ctx.currentTime + delay;
      if (at < (nextAt.get(key) ?? 0)) return;
      nextAt.set(key, at + .065);
      const source = ctx.createBufferSource();
      source.buffer = clips.get(key);
      source.playbackRate.value = rate;
      const channel = stereo(bus, pan);
      const gain = ctx.createGain();
      gain.gain.value = level;
      source.connect(gain).connect(channel);
      voices.add(source);
      source.onended = () => {
        voices.delete(source);
        source.disconnect();
        gain.disconnect();
        channel.disconnect();
      };
      source.start(at);
    },
    dispose() {
      retired = true;
      off();
      document.removeEventListener('visibilitychange', sync);
      sync();
      clips.clear();
    },
  };
}
