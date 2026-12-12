import type { SfxKind } from "../../shared/gameEngine";

export type MusicCue = "warroom" | "twist" | "escape" | "crossing" | "dawn" | "silent";

export type ArcadeAudio = {
  setScore(id: string, score: ReturnType<typeof scoreFor>): void;
  setContext(context: { role?: "host" | "player"; view: string }): void;
  setMusic(on: boolean): void;
  setEffects(on: boolean): void;
  setVolume(volume: number): void;
  getSettings(): { music: boolean; effects: boolean; volume: number };
  unlock(): Promise<boolean>;
  effect(kind: DeskSound): void;
};

// The Night Watch. The clerk's call rises a third, leans back a step and
// falls to the open A. It first finds its major third in the morning light.
// All onsets and lengths are in quarter notes. Empty measures are intentional.
const [G2, A2, Bb2, B2, C3, Cs3, D3, E3, F3, Fs3, G3, A3, Bb3, B3] =
      [43, 45, 46, 47, 48, 49, 50, 52, 53, 54, 55, 57, 58, 59];
const [C4, Cs4, D4, Eb4, E4, F4, Fs4, G4, A4, Bb4, B4, C5, Cs5, D5, E5] =
      [60, 61, 62, 63, 64, 65, 66, 67, 69, 70, 71, 72, 73, 74, 76];

type Instrument = "bass" | "pizzicato" | "woodwind" | "bell" | "sine";
type Note = { instrument: Instrument; pitch: number; beat: number; duration: number; level: number };
type Bar = Note[];
const bass = (pitch: number, beat = 0, level = .12): Note =>
  ({ instrument: "bass", pitch, beat, duration: 2.6, level });
const pluck = (pitch: number, beat: number, level = .082): Note =>
  ({ instrument: "pizzicato", pitch, beat, duration: 1.45, level });
const bell = (pitch: number, beat: number, level = .054): Note =>
  ({ instrument: "bell", pitch, beat, duration: 2.9, level });
const flute = (pitch: number, beat: number, duration: number, level = .081): Note =>
  ({ instrument: "woodwind", pitch, beat, duration, level });

// In the quieter repeats the player puts down the flute. Let the plucked
// strings state its tune alone, leaving the space of each long breath empty.
function echo(phrase: Bar[]): Bar[] {
  return phrase.map(bar => bar.filter(n => n.instrument === "woodwind")
    .map(n => pluck(n.pitch, n.beat, n.level * .91)));
}

function soften(phrase: Bar[]): Bar[] {
  return phrase.map(bar => bar.map(n => ({ ...n, level: n.level * .72 })));
}

// Dispatches and ledgers. D minor, brightened by the B natural in the reply.
// An unhurried opening, a higher reply, a bridge and a long gap for reading.
const letter = [
  [bass(D3), pluck(A3, .14), flute(D4, .64, .83), flute(F4, 1.52, .42, .09), flute(E4, 2, 1.34)],
  [bass(A2), flute(A3, .13, 1.73, .068), pluck(E4, 2.75, .063)],
  [bass(C3), pluck(G3, .54), flute(C4, 1, .7), flute(D4, 1.75, 1.86, .072)],
  [pluck(G3, 0), pluck(C4, .09), bell(E4, 1.45)],
  [bass(Bb2), flute(D4, .48, .93), flute(F4, 1.5, .36), flute(E4, 2, .43), flute(D4, 2.5, 1.12, .071)],
  [pluck(A3, 0), pluck(F3, 1.5, .064), bell(D5, 2.56, .038)],
  [bass(A2), pluck(E3, .1), flute(C4, .55, 1.64), flute(A3, 2.25, 1.13, .068)],
  [bass(D3, .1, .089), pluck(A3, .28, .056)]
];

const answer = [
  [bass(G2), pluck(D4, .5), flute(B3, 1.51, .87), flute(D4, 2.5, .48), flute(G4, 3, .88)],
  [bass(C3), flute(E4, 0, 1.85, .072), pluck(C4, 2.52), pluck(G3, 3.28, .056)],
  [bass(F3), pluck(A3, .1), flute(A4, .47, 1.47, .087), flute(G4, 2, .42), flute(F4, 2.5, .86, .07)],
  [flute(E4, 0, 1.41, .067), bell(A4, 1.88, .041)],
  [bass(E3), pluck(B3, .2), flute(G4, 1, .93), flute(E4, 2, .42), flute(D4, 2.5, 1.28, .073)],
  [bass(A2), flute(Cs4, .12, 1.8, .07), pluck(A3, 2.6)],
  [bass(D3), pluck(F3, .08), flute(D4, .25, 2.39, .066), bell(A4, 2.8, .035)],
  []
];

const street = [
  [bass(F3), pluck(C4, .58), pluck(A3, 1.53, .063), bell(F4, 2.75)],
  [pluck(Bb3, .34), pluck(D4, .45), pluck(F4, 2.02, .057)],
  [bass(C3), pluck(G3, .75), pluck(E4, 1.25), pluck(G4, 1.77, .06)],
  [bass(D3), pluck(A3, .27), bell(F4, .54, .046)],
  [], [pluck(C4, 2.67, .053), pluck(D4, 3.23, .064)],
  [bass(G2), pluck(Bb3, .64), pluck(G3, 1.54), pluck(D4, 3.08, .057)],
  [bass(A2), pluck(E3, .09), bell(E4, .95)]
];

const watch = [
  [bass(D3), flute(A4, .75, 1.91, .075), flute(C5, 2.74, .44), flute(A4, 3.25, .56, .074)],
  [bass(Bb2), flute(F4, .03, 1.81, .075), pluck(D4, 2.36)],
  [bass(G2), pluck(D3, .48), flute(G4, 1, 1.12), flute(F4, 2.25, .47), flute(D4, 2.77, .96, .067)],
  [bass(A2), flute(E4, 0, 1.98, .067)],
  [bell(A4, 1.53, .041), bell(E4, 2.75, .037)],
  [], [bass(D3, .47, .089), pluck(A3, .71, .057)], []
];

// The annex. The same call is compressed to D–E-flat–D over an A pedal.
// The dry paired plucks leave room for the individual notches of the lock.
const lock = [
  [bass(A2), pluck(E3, .09), pluck(Bb3, .77), flute(D4, 1, .7), flute(Eb4, 1.75, .22), flute(D4, 2, 1.19)],
  [bass(A2, .47), pluck(E3, .56), flute(A3, 1.05, 1.61, .069), pluck(C4, 3.5)],
  [bass(Bb2), pluck(F3, .17), pluck(A3, 1.75), pluck(Bb3, 2, .067)],
  [bass(A2), bell(E4, .48), pluck(Cs4, 2.67, .064)],
  [bass(G2), flute(Bb3, .48, .92), flute(D4, 1.5, .47), flute(Eb4, 2, 1.31, .086)],
  [pluck(G3, .23), flute(D4, .58, 1.62, .068), pluck(Bb3, 2.79)],
  [bass(A2), pluck(E3, .55), flute(Cs4, 1, 1.87, .064)],
  []
];
const latch = [
  [bass(A2), pluck(E3, .77), pluck(A3, 1.5), pluck(Eb4, 2.25), pluck(D4, 2.57)],
  [bell(A4, .1), pluck(A3, 2.5), pluck(Bb3, 2.81, .063)],
  [bass(Bb2), flute(F4, .29, .68), flute(E4, 1, .47), flute(D4, 1.5, 1.31)],
  [bass(A2), flute(Cs4, .04, 1.75, .066)],
  [pluck(A3, 0), pluck(Bb3, .55), pluck(A3, .82), pluck(E3, 1.76)],
  [bass(G2), bell(D4, .27), pluck(Bb3, 2.18)],
  [bass(A2), pluck(E3, .12), pluck(Cs4, 1.75), pluck(D4, 2.5, .058)],
  [bell(A3, .26, .05)]
];

// Flight, in 6/8. Pairs of dotted quarters yield to three even steps
// across the bar. The accompaniment drops away beneath the ridge calls.
const flight = [
  [bass(D3), pluck(A3, .5), flute(D4, .94, .47), flute(F4, 1.5, .41), flute(E4, 2, .88)],
  [bass(C3), flute(A3, .06, .85), pluck(G3, 1.5), pluck(C4, 2.03, .064)],
  [bass(Bb2), pluck(F3, 1), flute(D4, 1.51, .42), flute(E4, 2, .4), flute(F4, 2.5, .41)],
  [bass(A2), flute(E4, 0, 1.27), pluck(Cs4, 1.51), pluck(A3, 2.49, .061)],
  [bass(D3), pluck(F3, .48), pluck(A3, 1), pluck(D4, 1.5), pluck(A3, 2.5, .063)],
  [bass(F3), flute(A4, 0, .89, .09), flute(G4, 1, .42), flute(F4, 1.5, .92)],
  [bass(G2), pluck(D3, .55), flute(G4, .97, .46), flute(Bb4, 1.5, .44), flute(A4, 2, .84)],
  [bass(A2), flute(E4, .06, 1.5, .066)]
];
const ridge = [
  [bass(Bb2), flute(D5, .51, 1.61), flute(C5, 2.25, .56, .069)],
  [flute(A4, 0, 1.26, .071), bell(F4, 1.66)],
  [bass(G2), pluck(D3, .13), pluck(Bb3, 1.51), pluck(A3, 2.09, .064)],
  [bass(D3), pluck(F3, 1.03), pluck(A3, 2, .061)],
  [flute(G4, .48, .44), flute(F4, 1, .48), flute(E4, 1.5, 1.25, .069)],
  [bass(A2), pluck(E3, .53), flute(Cs4, 1.57, 1.19, .064)],
  [bass(D3), flute(D4, .14, 1.67, .068), pluck(A3, 1.97)],
  []
];
const road = [
  [bass(D3), pluck(A3, .51), pluck(E4, 1.52), pluck(F4, 2.05, .066)],
  [bass(C3), pluck(G3, 1.03), pluck(E4, 2, .063)],
  [bass(Bb2), pluck(D4, .50), pluck(F4, 1.5), pluck(D4, 2.52)],
  [bass(A2), pluck(Cs4, 1.03), pluck(E4, 2.01)],
  [bass(G2), bell(D4, .23), pluck(Bb3, 1.5)],
  [bass(D3), pluck(F3, .5), pluck(A3, 1.5), pluck(D4, 2.55)],
  [bass(A2), pluck(E3, .48), pluck(A3, 1.06), pluck(Cs4, 1.49)],
  [bell(E4, .24)]
];

// At the crossing, leave out the third of D. Across the cut to dawn, the
// first rolled chord and then the returning flute supply the missing F-sharp.
const shore = [
  [bass(D3, 0, .092), pluck(A3, .13, .064), flute(D4, .43, 1.41, .068), flute(E4, 1.94, .77, .064)],
  [flute(A3, .08, 1.77, .061), bell(D5, 2.1, .038)],
  [bass(G2, .14, .094), pluck(D4, .27), pluck(B3, 1.32, .067)],
  [flute(A3, .48, 1.91, .065)],
  [bass(B2), pluck(D4, .11), flute(E4, .85, .61, .066), flute(D4, 1.58, .99, .062)],
  [bass(A2), bell(E4, .43)],
  [pluck(A3, .54, .061), bell(D4, .73, .045)],
  []
];

const daybreak = [
  [bass(D3), pluck(A3, .09), pluck(Fs4, .23), flute(D4, .56, .88), flute(Fs4, 1.53, .39, .087), flute(E4, 2, 1.32)],
  [bass(A2), flute(A3, .08, 1.85, .071), bell(E5, 2.47, .042)],
  [bass(B2), pluck(Fs3, .19), flute(D4, .58, .83), flute(Fs4, 1.5, .46), flute(A4, 2, 1.66)],
  [bass(G2), flute(G4, .15, 1.58, .07), pluck(B3, 2.75)],
  [bass(E3), flute(B4, .51, 1.33), flute(A4, 2, .4), flute(G4, 2.52, .9, .071)],
  [bass(A2), pluck(E3, .14), flute(Fs4, .49, .91), flute(E4, 1.5, 1.02), flute(Cs4, 2.65, .81, .065)],
  [bass(D3), pluck(A3, .09), flute(D4, .26, 2.2, .072), bell(Fs4, 2.64)],
  []
];
const garden = [
  [bass(G2), pluck(B3, .19), bell(D5, .81)],
  [bass(Fs3), pluck(A3, 1.5), flute(D4, 2, .68), flute(E4, 2.78, .54)],
  [bass(E3), flute(G4, .13, 1.72), flute(B4, 2, .66), flute(D5, 2.75, .84, .074)],
  [bass(A2), flute(Cs5, .06, 1.24, .068), bell(A4, 2.11)],
  [bass(B2), pluck(Fs3, .17), flute(B4, .57, 1.38), flute(A4, 2, 1.18, .07)],
  [bass(G2), flute(G4, .29, 1.78, .068), pluck(D4, 2.76)],
  [bass(Cs3), pluck(A3, .19), flute(E4, .51, 1.66, .063)],
  [bass(D3), pluck(Fs3, .15), pluck(A3, .27), bell(D4, .51)]
];

// The desk uses the arcade's existing voices. Short, inharmonic resonances
// give each material its own attack, rebound and decay at any score tempo.
type Strike = [hz: number, onsetMs: number, decayMs: number, level: number, voice?: "bass" | "pizzicato"];
const pan: Strike[] = [
  [186, 0, 113, .094, "bass"], [874, 2, 145, .035], [2184, 3, 74, .019], [557, 11, 254, .038]
];
const contacts = {
  click: [[297, 0, 58, .066, "pizzicato"], [872, 1, 45, .026], [192, 9, 76, .042, "bass"]],
  bead: [
    [631, 0, 67, .07, "pizzicato"], [1449, 1, 61, .034], [307, 4, 86, .047, "pizzicato"],
    [796, 29, 49, .028, "pizzicato"], [1712, 30, 36, .016]
  ],
  chest: [
    [117, 0, 201, .125, "bass"], [248, 2, 130, .076, "pizzicato"], [697, 4, 73, .042],
    [1216, 49, 113, .022], [417, 53, 115, .039, "pizzicato"], [1691, 81, 77, .014]
  ],
  wax: [
    [153, 0, 139, .095, "bass"], [322, 7, 84, .054, "pizzicato"],
    [687, 74, 52, .022], [217, 81, 97, .042, "pizzicato"]
  ],
  crack: [
    [1792, 0, 37, .031], [894, 2, 46, .044, "pizzicato"], [2593, 15, 35, .023],
    [545, 24, 62, .065, "pizzicato"], [1303, 25, 47, .035], [276, 29, 80, .071, "bass"],
    [1578, 65, 38, .016]
  ],
  stamp: [
    [103, 0, 234, .14, "bass"], [231, 0, 127, .086, "pizzicato"], [646, 2, 79, .053],
    [1471, 2, 49, .029], [163, 74, 128, .048, "bass"], [527, 76, 67, .026]
  ],
  // The corner lifts, the sheet brushes past and the edge falls flat.
  slide: [
    [361, 0, 100, .036, "pizzicato"], [1062, 8, 79, .022], [2789, 16, 51, .011],
    [1648, 37, 84, .017], [3376, 44, 50, .012], [2348, 53, 60, .013],
    [1381, 65, 82, .019], [3067, 71, 72, .013], [2119, 83, 56, .014],
    [891, 97, 83, .021], [1933, 119, 57, .012], [567, 145, 67, .027, "pizzicato"],
    [221, 151, 132, .057, "bass"]
  ],
  brass: [
    [382, 0, 87, .058, "pizzicato"], [1283, 0, 242, .032], [2973, 2, 157, .012],
    [758, 7, 203, .025], [518, 43, 81, .029, "pizzicato"]
  ],
  detent: [
    [1142, 0, 61, .027], [2306, 0, 45, .015], [264, 18, 98, .082, "pizzicato"],
    [719, 19, 120, .038], [1712, 20, 67, .016]
  ],
  weight: [...pan, [342, 67, 86, .037, "pizzicato"], [884, 69, 98, .018]],
  balance: [...pan, [587, 93, 531, .045], [881, 98, 417, .031], [2008, 99, 197, .012]]
} satisfies Record<string, Strike[]>;

export type Contact = keyof typeof contacts;
export type DeskSound = SfxKind | Contact;
export function isContact(kind: DeskSound): kind is Contact {
  return Object.hasOwn(contacts, kind);
}

// Vary the force and point of contact on repeated strokes. Keep the
// balance's final open fifth in tune with the music.
const strokes = [[0, 1], [.41, .76], [-.26, .9], [.13, .85], [-.39, .8]];
const nextStroke: Partial<Record<Contact, number>> = {};
function strike(kind: Contact, bpm: number): Note[] {
  const index = nextStroke[kind] ?? 0;
  if (kind !== "balance") nextStroke[kind] = (index + 1) % strokes.length;
  const [offset, force] = strokes[index];
  const modes: Strike[] = contacts[kind];
  return modes.map(([hz, start, length, level, voice]) => ({
    instrument: voice ?? "sine", pitch: 69 + 12 * Math.log2(hz / 440) + offset,
    level: level * force, beat: start * bpm / 60000, duration: length * bpm / 60000
  }));
}

type Effect = [Instrument, number, number, number, number];
const effects: Record<Exclude<SfxKind, Contact>, Effect[]> = {
  pin: [["pizzicato", D4, 0, .12, .09], ["bell", A4, .074, .39, .063]],
  beacon: [["bell", D4, 0, .41, .08], ["bell", A4, .19, .62, .077], ["sine", D5, .52, .85, .057]],
  twist: [["bass", A2, 0, .46, .11], ["pizzicato", Bb3, .16, .31, .075], ["sine", A3, .39, .74, .072]],
  victory: [["pizzicato", D4, 0, .61, .08], ["bell", A4, .17, .65, .073], ["bell", D5, .42, .97, .066]],
  error: [["bass", F3, 0, .21, .077], ["bass", E3, .129, .3, .069]]
};

function scoreFor(title: string, bpm: number, beatsPerBar: number, ...phrases: Bar[][]) {
  // Leave room for people reading out loud. The reed sustains while the
  // strings decay. Give longer notes a soft plucked attack below the reed.
  const bars = phrases.flat().map(bar => bar.flatMap(note => {
    if (note.instrument !== "woodwind") return [note];
    const lead = { ...note, level: note.level * .53 };
    return note.duration < .7 ? [lead]
      : [pluck(note.pitch - 12, note.beat, note.level * .55), lead];
  }).sort((a, b) => a.beat - b.beat));
  return {
    SCORE: { title, bpm, beatsPerBar, bars },
    eventsForBar: (index: number) => bars[index],
    eventsForEffect(kind: DeskSound): Note[] {
      if (isContact(kind)) return strike(kind, bpm);
      if (!Object.hasOwn(effects, kind)) return [];
      return effects[kind].map(([instrument, pitch, start, length, level]) => ({
        instrument, pitch, level, beat: start * bpm / 60, duration: length * bpm / 60
      }));
    }
  };
}

// The shared clock uses score identity to tell a cue change from a resume.
// Keep one instance per movement so a pause retains the four-bar phrase.
const scores = {
  warroom: scoreFor("The Night Watch", 72, 4,
    letter, answer, street, watch, echo(letter), soften(street), soften(answer), soften(watch)),
  twist: scoreFor("The Red Seal", 86, 4, lock, latch, soften(lock)),
  escape: scoreFor("Beyond the Ridge", 93, 3,
    flight, ridge, road, soften(flight), echo(ridge), soften(road)),
  crossing: scoreFor("Across the Brook", 54, 3, shore, echo(shore)),
  dawn: scoreFor("Light on the Hills", 68, 4, daybreak, garden, echo(garden), soften(daybreak))
} satisfies Record<Exclude<MusicCue, "silent">, ReturnType<typeof scoreFor>>;

let audio: ArcadeAudio;
export const getAudio = () => audio;

export function bindAudio(arcade: ArcadeAudio, mode: "host" | "join") {
  audio = arcade;
  audio.setContext({ role: mode === "host" ? "host" : "player", view: "waiting" });
  // Install the effects bank immediately. The waiting view has no music.
  audio.setScore("bethlehem-dossier", scores.warroom);
  const unlock = () => {
    if (mode === "host" || audio.getSettings().effects) void audio.unlock();
  };
  window.addEventListener("pointerdown", unlock, { once: true });
  window.addEventListener("keydown", unlock, { once: true });
  return () => {
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
    audio.setContext({ view: "waiting" });
  };
}

export function setCue(cue: MusicCue) {
  if (cue !== "silent") audio.setScore("bethlehem-dossier", scores[cue]);
  audio.setContext({ view: cue === "silent" ? "waiting" : "game" });
}
