/** Four single notes recorded with Sound, trimmed to the attack, mono at 24 kHz.
 * Roots measured from the takes. The piano is one octave above the requested C. */
const roots = { reed: 394, low: 110, pluck: 256.7, felt: 1049 };
const bank = new Map();
let loading;

// Never delay the first bar or fetch instruments on a controller.
export function warmEnsemble(context) {
  if (!context.decodeAudioData || !context.createBufferSource) return;
  return loading ??= Promise.allSettled(Object.keys(roots).map(async name => {
    const response = await fetch(`/media/ensemble/${name}.mp3`);
    if (!response.ok) throw new Error(`Missing instrument: ${name}`);
    bank.set(name, await context.decodeAudioData(await response.arrayBuffer()));
  }));
}

const seats = {
  felt: ['felt', -.12, .32],
  woodwind: ['reed', .09, .25], bass: ['low', -.05, .055],
  pizzicato: ['pluck', -.35, .29], bell: ['felt', .38, .42],
  flute: ['reed', .2, .4], lute: ['pluck', -.28, .31], viol: ['low', -.13, .15],
};

/** Keep the synth as the core of the note. Add a close attack and a wider, darker room return. */
export function layer(ctx, attach, bus, room, instrument, hz, at, length, level, game) {
  const seat = seats[instrument];
  if (!seat || !bank.size) return 1;
  let [name, pan, send] = seat;
  const lead = instrument === 'woodwind';
  if (lead && (game === 'gravity-orchard' || length < .18)) name = 'felt';
  if (game === 'odd-laws-society' && (lead || instrument === 'pizzicato')) name = 'felt';
  if (instrument === 'pizzicato' && game === 'gravity-orchard') pan = -.48;
  if (instrument === 'lute' && game === 'nobody-got-past-us' && hz > 225) name = 'felt';
  const buffer = bank.get(name);
  if (!buffer) return 1;
  const rate = hz / roots[name];
  if (rate < .21 || rate > 2.4) return 1;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.playbackRate.value = rate;
  const envelope = ctx.createGain();
  const nodes = [];
  const wind = name === 'reed';
  const sustain = Math.min(buffer.duration / rate, length + (wind ? .08 : name === 'felt' ? .34 : .15));
  const strength = wind ? .43 : name === 'low' ? .98 : name === 'felt' ? 1.12 : 1.32;
  const gain = envelope.gain;
  gain.value = .0001;
  gain.setValueAtTime(.0001, at);
  gain.linearRampToValueAtTime(level * strength, at + .007);
  gain.setValueAtTime(level * strength, at + sustain * (wind ? .71 : .52));
  gain.exponentialRampToValueAtTime(.0001, at + sustain);
  source.connect(envelope);
  let out = envelope;
  if (ctx.createStereoPanner) {
    out = ctx.createStereoPanner();
    out.pan.value = pan;
    envelope.connect(out);
    nodes.push(out);
  }
  out.connect(bus);
  if (room) {
    const wet = ctx.createGain();
    wet.gain.value = send;
    out.connect(wet);
    wet.connect(room);
    nodes.push(wet);
  }
  attach(source, envelope, nodes, 'music', at, sustain + .01);
  return wind ? .49 : lead ? .37 : .72;
}
