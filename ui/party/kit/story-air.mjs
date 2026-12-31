/** One shared TV layer. A page can linger indefinitely, so let each sound
 * die away naturally. Never replay a sting on every room snapshot. */
export function mountStoryAir(sound) {
  const clips = new Map();
  let scene, pending, voice, retired = false;
  const bus = () => !retired && sound.hostEffects?.();

  function fade(seconds) {
    if (!voice) return;
    const { source, level } = voice;
    voice = null;
    const t = level.context.currentTime;
    level.gain.cancelScheduledValues(t);
    level.gain.setTargetAtTime(0, t, seconds / 5);
    source.stop(t + seconds);
  }

  async function play(cue, destination, token) {
    const [name, gain, speed] = cue;
    const ctx = destination.context;
    if (!clips.has(name)) {
      clips.set(name, fetch(`/assets/party/ambience/${name}.mp3`).then(response => {
        if (!response.ok) throw new Error(name);
        return response.arrayBuffer();
      }).then(data => ctx.decodeAudioData(data)));
    }
    const buffer = await clips.get(name);
    if (pending !== token || bus() !== destination) return;
    const source = ctx.createBufferSource();
    const level = ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = speed;
    level.gain.value = gain;
    source.connect(level).connect(destination);
    voice = { source, level };
    source.onended = () => {
      if (voice?.source === source) voice = null;
      source.disconnect();
      level.disconnect();
    };
    source.start();
  }

  function check() {
    if (!bus()) {
      pending = null;
      fade(.04);
    }
  }
  const off = sound.subscribe(check);
  document.addEventListener('visibilitychange', check);
  return {
    update(cue) {
      if (scene === cue) return;
      fade(.28);
      scene = cue;
      pending = {};
      const destination = bus();
      if (cue && destination) void play(cue, destination, pending).catch(() => clips.delete(cue[0]));
    },
    dispose() {
      retired = true;
      off();
      document.removeEventListener('visibilitychange', check);
      check();
      clips.clear();
    },
  };
}
