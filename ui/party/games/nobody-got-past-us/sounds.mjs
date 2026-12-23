/** The few sounds this game makes for itself: bell notes on phones, and knocks on the TV. Everything else uses the arcade's effects for now. */
let context = null;
/** Browsers allow sound only after a touch, so this is called again from a button when it was refused before. */
function open() {
  const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!context && Audio) context = new Audio();
  if (context?.state === 'suspended') context.resume().catch(() => {});
  return context;
}
function tone(pitch, seconds, level, type = 'sine', delay = 0) {
  const audio = open();
  if (!audio) return;
  const at = audio.currentTime + delay;
  const source = audio.createOscillator();
  const envelope = audio.createGain();
  Object.assign(source, { type });
  source.frequency.value = pitch;
  envelope.gain.setValueAtTime(level, at);
  envelope.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
  source.connect(envelope).connect(audio.destination);
  source.start(at);
  source.stop(at + seconds);
}
/** The four notes are far apart. */
export const NOTES = Object.freeze([196, 330, 554, 932]);
/** Low bells swing slowly and high ones fast, in milliseconds there and back. */
export const SWING_MS = Object.freeze([1_600, 1_000, 600, 340]);
export function chime(note) { tone(NOTES[note], 1.6, 0.25); tone(NOTES[note] * 2.76, 0.6, 0.06); }
export function knock(delay = 0) { tone(120, 0.12, 0.6, 'triangle', delay); tone(310, 0.05, 0.2, 'square', delay); }
