/** The few sounds this game makes for itself: bell notes on phones, and knocks on the TV. Everything else uses the arcade's effects for now. */
let context = null;
/** Browsers allow sound only after a touch, so this is called again from a button when it was refused before. */
function open() {
  const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!context && Audio) context = new Audio();
  if (context?.state === 'suspended') context.resume().catch(() => {});
  return context;
}
function tone(pitch, seconds, level, type = 'sine', delay = 0, output) {
  const audio = output ? output.context : open();
  if (!audio) return;
  const at = audio.currentTime + delay;
  const source = audio.createOscillator();
  const envelope = audio.createGain();
  Object.assign(source, { type });
  source.frequency.value = pitch;
  envelope.gain.setValueAtTime(level, at);
  envelope.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
  source.connect(envelope).connect(output ?? audio.destination);
  source.start(at);
  source.stop(at + seconds);
}
/** The four notes are far apart. */
export const NOTES = Object.freeze([196, 330, 554, 932]);
/** Low bells swing slowly and high ones fast, in milliseconds there and back. */
export const SWING_MS = Object.freeze([1_600, 1_000, 600, 340]);
export function chime(note, output, delay = 0) {
  tone(NOTES[note], 1.6, .25, 'sine', delay, output);
  tone(NOTES[note] * 2.76, .6, .06, 'sine', delay, output);
  if (output) tone(NOTES[note] * 1.004, 1.15, .075, 'sine', delay + .008, output);
}
/** The wind before a gust: one long rising whistle. */
export function whistle(output) {
  const audio = output.context;
  if (!audio) return;
  const at = audio.currentTime;
  for (const [from, to, loud] of [[420, 1_150, 0.09], [634, 1_720, 0.035]]) {
    const source = audio.createOscillator();
    const envelope = audio.createGain();
    source.frequency.setValueAtTime(from, at);
    source.frequency.exponentialRampToValueAtTime(to, at + 1.5);
    source.frequency.exponentialRampToValueAtTime(from * 1.3, at + 2.6);
    envelope.gain.setValueAtTime(0.0001, at);
    envelope.gain.exponentialRampToValueAtTime(loud, at + 1.2);
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + 2.6);
    source.connect(envelope).connect(output);
    source.start(at);
    source.stop(at + 2.7);
  }
}
/** Silver falling into a pouch, one small ring for each player. */
export function clinks(count, output) { for (let n = 0; n < count; n++) for (const [pitch, part] of [[2_350, 0.1], [3_420, 0.05]]) tone(pitch * (1 + (n % 5) * 0.035), 0.35, part, 'sine', 0.5 + n * Math.min(0.3, 3.6 / count), output); }
export function knock(delay, output) {
  tone(120, .12, .48, 'triangle', delay, output);
  tone(310, .05, .14, 'square', delay, output);
  tone(184, .21, .13, 'sine', delay + .012, output);
}
