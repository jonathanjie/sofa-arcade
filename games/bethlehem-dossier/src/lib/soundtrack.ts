import type { SfxKind } from "../../shared/gameEngine";
import type { roadStory } from "./roads";

const scenes = {
  warroom: "Dispatches", ledgers: "Ledgers", twist: "Cipher",
  escape: "Escape", crossing: "Letters", dawn: "Discussion"
};
export type Movement = keyof typeof scenes;
export type MusicCue = Movement | "lobby" | "silent";
type Road = ReturnType<typeof roadStory>["road"];

export type ArcadeAudio = {
  setScore(id: string, score: ReturnType<typeof scoreFor>): void;
  setContext(context: { role?: "host" | "player"; view: string }): void;
  setMusic(on: boolean): void;
  setEffects(on: boolean): void;
  setVolume(volume: number): void;
  getSettings(): { music: boolean; effects: boolean; volume: number; unlocked: boolean };
  subscribe(listener: () => void): () => void;
  unlock(): Promise<boolean>;
  effect(kind: DeskSound): void;
};

// Thread of Light. A lilting 6/8, written in quarter notes for the shared
// clock. The same opening fifth and descending answer recur at dawn in D major.
const [D2, E2, F2, Fs2, G2, A2, Bb2, B2, C3, E3, F3, Fs3, G3, A3, Bb3, B3] =
      [38, 40, 41, 42, 43, 45, 46, 47, 48, 52, 53, 54, 55, 57, 58, 59];
const [C4, Cs4, D4, E4, F4, Fs4, G4, A4, Bb4, B4, C5, D5] =
      [60, 61, 62, 64, 65, 66, 67, 69, 70, 71, 72, 74];

type Instrument = "bass" | "pizzicato" | "bell" | "sine" | "lute" | "flute" | "viol" | "frame" | "brush";
type Note = { instrument: Instrument; pitch: number; beat: number; duration: number; level: number };
type Bar = Note[];

// Cello, two inner strings and an upper note for the lute. Keep the upper
// voices close between chords, even where the bass moves a fifth.
const harmony = {
  dm: [D2, A3, D4, F4], dmF: [F2, A3, D4, F4], dmA: [A2, A3, D4, F4],
  bb: [Bb2, F3, D4, F4], bb9: [Bb2, F3, C4, D4], f: [F2, A3, C4, F4],
  fA: [A2, F3, C4, F4], c: [C3, G3, C4, E4], cE: [E2, G3, C4, E4],
  gm: [G2, Bb3, D4, G4],
  sus: [A2, A3, D4, E4], a: [A2, A3, Cs4, E4], open: [D2, A3, D4, A4],
  d: [D2, A3, D4, Fs4], dF: [Fs2, A3, D4, Fs4], dA: [A2, A3, D4, Fs4],
  bm: [B2, Fs3, D4, Fs4], g: [G2, B3, D4, G4], em: [E2, G3, B3, E4],
  gD: [D2, G3, B3, D4], a7: [A2, G3, Cs4, E4]
};
type Melody = [pitch: number, onset: number, length: number];
type Measure = [chord: keyof typeof harmony, ...line: Melody[]];

const theme: Measure[] = [
  ["dm", [D4, .5, .96], [A4, 1.5, .96], [G4, 2.5, .47]],
  ["fA", [F4, 0, 1.41], [E4, 1.5, .48], [D4, 2, .89]],
  ["bb", [F4, .5, .96], [A4, 1.5, 1.42]],
  ["c", [G4, 0, 1.39], [E4, 1.5, .93]],
  ["gm", [D4, .5, .48], [F4, 1, .45], [G4, 1.5, .92], [A4, 2.5, .43]],
  ["dmF", [F4, 0, 1.4], [D4, 1.5, .95]],
  ["sus", [E4, 0, 1.4], [D4, 1.5, .46], [E4, 2, .96]],
  ["a", [Cs4, 0, 1.88]]
];

const reply: Measure[] = [
  ["dm", [D4, .5, .96], [A4, 1.5, .96], [G4, 2.5, .47]],
  ["f", [F4, 0, 1.41], [A4, 1.5, .47], [C5, 2, .95]],
  ["bb", [D5, 0, 1.97], [C5, 2, .48], [A4, 2.5, .43]],
  ["fA", [A4, 0, 1.95]],
  ["gm", [Bb4, 0, 1.43], [A4, 1.5, .45], [G4, 2, .9]],
  ["dmA", [F4, 0, 1.35], [D4, 1.5, .91]],
  ["a", [E4, 0, 1.42], [Cs4, 1.5, .97]],
  ["dm", [D4, 0, 2.48]]
];

// When the flute rests, the lute answers in a lower register. Leave the
// final half of each four-bar sentence to the strings.
const lamplight: Measure[] = [
  ["bb", [D4, .5, 1], [F4, 1.5, 1], [D4, 2.5, .5]],
  ["fA", [C4, 0, 1.46], [A3, 1.5, 1]],
  ["gm", [Bb3, .5, .9], [D4, 1.5, 1]],
  ["dmF", [A3, 0, 1.9]],
  ["cE", [G3, 0, 1], [C4, 1, .45], [E4, 1.5, .92], [G4, 2.5, .48]],
  ["dmF", [F4, 0, 1.4], [D4, 1.5, .88]],
  ["gm", [Bb3, .5, 1.4], [A3, 2, .9]],
  ["sus"]
];

// The melody broadens above the lower terrace. In the second half the
// bass walks up towards A, leaving the question open for the next entry.
const terraces: Measure[] = [
  ["f", [C5, .5, 1.88], [A4, 2.5, .44]],
  ["cE", [G4, 0, 1.45], [E4, 1.5, .9]],
  ["dm", [F4, .5, .9], [A4, 1.5, 1], [D5, 2.5, .47]],
  ["bb9", [C5, 0, 1.75]],
  ["fA", [A4, .5, .94], [G4, 1.5, .43], [F4, 2, .94]],
  ["gm", [D4, 0, 1.42], [G4, 1.5, .94]],
  ["dmA", [A4, 0, 1.44], [F4, 1.5, .89]],
  ["a", [E4, 0, 1.9]]
];

// In the annex the bass holds A across the first three chords. The two
// halves of the call drift apart, leaving space for the brass detents.
const cipher: Measure[] = [
  ["dmA", [D4, .5, .94], [A4, 1.5, 1.18]],
  ["sus"],
  ["fA", [G4, 0, .49], [F4, .5, .94], [E4, 1.5, .91]],
  ["a", [Cs4, 0, 1.45]],
  ["bb", [D4, .5, .94], [Bb4, 1.5, 1.16]],
  ["gm", [A4, .5, .92], [G4, 1.5, .95]],
  ["sus", [E4, 0, 1.36], [D4, 1.5, .88]],
  ["a7"]
];

// A quicker line over the same pulse. This can go straight into the
// crossing on any bar without a tempo change or a new count-in.
const flight: Measure[] = [
  ["dm", [D4, 0, .47], [F4, .5, .48], [A4, 1, .45], [D5, 1.5, .96], [C5, 2.5, .47]],
  ["c", [G4, 0, .97], [E4, 1, .45], [C4, 1.5, 1.1]],
  ["bb", [D4, 0, .46], [F4, .5, .46], [A4, 1, .41], [Bb4, 1.5, .94], [A4, 2.5, .48]],
  ["a", [E4, 0, 1.9]],
  ["gm", [D4, .5, .48], [G4, 1, .45], [Bb4, 1.5, 1.34]],
  ["dmF", [A4, 0, 1], [G4, 1, .41], [F4, 1.5, 1.32]],
  ["sus", [E4, 0, 1.42], [D4, 1.5, .47], [E4, 2, .42], [G4, 2.5, .41]],
  ["a", [A4, 0, 1.98]]
];

// Keep F and F-sharp out of the melody at the brook. The tune can tip
// into the major on any downbeat when the host opens the discussion.
const brook: Measure[] = [
  ["open", [D4, .5, .96], [A4, 1.5, 1.35]],
  ["sus", [E4, 0, 1.96]],
  ["gD", [D4, .5, .91], [G4, 1.5, .98]],
  ["open", [A4, 0, 1.88]],
  ["g", [B4, .5, .96], [A4, 1.5, .45], [G4, 2, .94]],
  ["em", [E4, 0, 1.92]],
  ["sus", [D4, .5, .93], [E4, 1.5, 1.26]],
  ["open", [D4, 0, 2.37]]
];

const dawn: Measure[] = [
  ["d", [D4, .5, .96], [A4, 1.5, .96], [G4, 2.5, .47]],
  ["dF", [Fs4, 0, 1.41], [E4, 1.5, .48], [D4, 2, .89]],
  ["g", [G4, .5, .96], [B4, 1.5, 1.36]],
  ["dA", [A4, 0, 1.38], [Fs4, 1.5, .93]],
  ["bm", [D4, .5, .47], [Fs4, 1, .46], [A4, 1.5, .91], [B4, 2.5, .48]],
  ["g", [G4, 0, 1.42], [D4, 1.5, .96]],
  ["a", [E4, 0, 1.45], [Cs4, 1.5, 1.12]],
  ["d", [D4, 0, 2.5]]
];

const garden: Measure[] = [
  ["g", [B4, .5, .96], [A4, 1.5, .44], [G4, 2, .92]],
  ["dF", [A4, 0, 1.46], [D5, 1.5, .93]],
  ["em", [B4, 0, 1.88], [A4, 2, .47], [G4, 2.5, .45]],
  ["dA", [Fs4, 0, 1.92]],
  ["bm", [D5, 0, 1.43], [B4, 1.5, .92]],
  ["g", [G4, 0, .97], [A4, 1, .46], [B4, 1.5, .96]],
  ["a7", [A4, .5, .47], [G4, 1, .46], [E4, 1.5, .98]],
  ["d", [D4, 0, 2.56]]
];

type Setting = "light" | "song" | "plucked" | "hush" | "lock" | "road" | "shore";

// Each bar has two dotted-quarter pulses. On the road the lute fills in the
// eighth notes, while the crossing stretches the same pulse over long bows.
function arrange(phrase: Measure[], setting: Setting, volume = 1): Bar[] {
  return phrase.map(([chord, ...line], i) => {
    const [root, low, high, top] = harmony[chord];
    const bar: Bar = [];
    const add = (instrument: Instrument, pitch: number, beat: number, duration: number, level: number) =>
      bar.push({ instrument, pitch, beat, duration, level: level * volume });
    const road = setting === "road";
    const quiet = setting === "hush" || setting === "shore";
    const cadence = i % 4 === 3;
    add("viol", root, 0, 2.98, .049);
    if (setting !== "lock" || i % 2 === 1) add("viol", low, .09, 2.85, .022);
    if (cadence || !line.length || quiet) add("viol", high, .36, 2.6, .019);

    if (setting === "lock") {
      // Short pairs on the offbeats echo the two clicks of a turning drum.
      add("frame", A2, 0, .57, .073);
      for (const beat of [.51, 2.01]) {
        add("lute", low, beat, .57, .073);
        add("lute", high, beat + .24, .71, .046);
      }
    } else if (setting === "light") {
      // A rolled chord and high harmonics colour the return of the theme.
      add("lute", root + 12, .02, 2.64, .074);
      add("lute", low, .085, 2.37, .047);
      add("lute", top, .15, 2.53, .045);
      if (i % 2 === 0) add("lute", high + 12, 1.54, 2.7, .026);
      if (!cadence) add("lute", high, 2.51, 1.44, .036);
    } else {
      // The thumb marks the first beat. Alternate the second beat between
      // a middle string and a lower reply underneath the tune.
      add("lute", root + 12, .012, 2.52, quiet ? .052 : .078);
      if (!quiet && setting !== "plucked") {
        add("lute", low, .514, 1.56, .05);
        if (road || i % 2 === 0) add("lute", high, .99, 1.45, .037);
      }
      if (!quiet || i % 2 === 0) add("lute", i % 2 === 0 ? high : root + 12, 1.51, 1.94, .048);
      if (road || (i % 2 === 0 && !quiet)) add("lute", low, 2.49, 1.42, .036);
      if (road) {
        add("lute", top, 2.014, 1.32, .041);
        add("frame", D2, 0, .64, .125);
        add("frame", A2, 1.5, .43, .072);
        if (i % 2 === 1) add("frame", A2, 2.51, .3, .044);
      } else if (cadence && setting !== "hush") {
        add("lute", top, 2.48, 1.43, .038);
      }
    }

    for (const [pitch, beat, length] of line) {
      if (setting === "plucked" || setting === "hush") {
        add("lute", pitch, beat + .024, length + 1.1, .079);
      } else {
        add("flute", pitch, beat, length, length > .6 ? .048 : .038);
      }
    }
    return bar.sort((a, b) => a.beat - b.beat);
  });
}

// Ink by Lamplight. The first eight bars descend from the fifth of the
// opening call, then answer it from below. Two empty half-bars leave space
// for the higher part that enters when the second finding is logged.
const margins: Measure[] = [
  ["dm", [A4, 0, .9], [F4, 1, .39], [D4, 1.5, .95]],
  ["cE", [E4, .5, .42], [G4, 1, .44], [C4, 1.5, 1.32]],
  ["bb", [D4, 0, 1.38], [F4, 1.5, .44], [E4, 2, .44], [D4, 2.5, .41]],
  ["fA", [C4, 0, 1.3]],
  ["gm", [Bb3, 0, .94], [D4, 1, .46], [G4, 1.5, .89]],
  ["dmF", [F4, 0, .87], [E4, 1, .45], [D4, 1.5, .96], [A3, 2.5, .44]],
  ["sus", [D4, 0, .95], [E4, 1, 1.47]],
  ["a", [Cs4, 0, 1.36]]
];

const counterfoil: Measure[] = [
  ["dm", [A3, 0, .44], [D4, .5, .92], [F4, 1.5, 1.33]],
  ["bb9", [E4, 0, .46], [D4, .5, .88], [C4, 1.5, 1]],
  ["gm", [Bb3, 0, .9], [A3, 1, .41], [G3, 1.5, .91], [D4, 2.5, .41]],
  ["c", [E4, 0, 1.89]],
  ["f", [A4, 0, .86], [G4, 1, .44], [F4, 1.5, .96]],
  ["cE", [G4, 0, .96], [E4, 1, .42], [C4, 1.5, .97], [E4, 2.5, .45]],
  ["a7", [E4, 0, .96], [D4, 1, .46], [Cs4, 1.5, 1.32]],
  ["dm", [D4, 0, 2.42]]
];

// The middle section stretches the opening intervals into longer
// phrases over a rising bass. The lute drops an octave on the reprise.
const balcony: Measure[] = [
  ["bb", [F4, .5, .94], [Bb4, 1.5, .94], [A4, 2.5, .47]],
  ["c", [G4, 0, 1.41], [C5, 1.5, 1.31]],
  ["dm", [A4, 0, 1.93], [G4, 2, .42], [F4, 2.5, .42]],
  ["fA", [C4, 0, 1.3]],
  ["bb9", [D4, .5, .92], [C4, 1.5, .97]],
  ["gm", [Bb3, 0, 1.4], [G3, 1.5, .92], [Bb3, 2.5, .45]],
  ["sus", [A3, 0, .88], [D4, 1, .49], [E4, 1.5, 1.35]],
  ["a", [Cs4, 0, 1.44], [A3, 2.5, .45]]
];

const lantern: Measure[] = [
  ["dm", [D4, 0, 1.39], [A3, 1.5, .9]],
  ["cE", [C4, .5, .89], [G3, 1.5, 1.4]],
  ["f", [A3, 0, 1.44], [C4, 1.5, .94], [F4, 2.5, .44]],
  ["gm", [D4, 0, 1.38]],
  ["dmA", [F4, .5, .93], [A4, 1.5, .44], [G4, 2, .89]],
  ["bb", [F4, 0, 1.39], [D4, 1.5, 1.26]],
  ["a", [Cs4, 0, .93], [E4, 1, .46], [A3, 1.5, .94]],
  ["dm", [D4, 0, 2.4]]
];

type LedgerNote = Note & { after: number | "appeal" };
function ledgerPhrase(phrase: Measure[], voice: "lute" | "flute" | "low", level = 1) {
  return phrase.map(([chord, ...line], i) => {
    const [root, low, high, top] = harmony[chord];
    const notes: LedgerNote[] = [];
    const write = (after: LedgerNote["after"], instrument: Instrument, pitch: number, beat: number, duration: number, gain: number) =>
      notes.push({ after, instrument, pitch, beat, duration, level: gain * level });
    const wind = voice === "flute";
    const rest = i % 4 === 3;
    const deep = voice === "low";
    write(0, "viol", root, 0, 2.97, deep ? .031 : .044);
    write(0, "viol", deep ? high : low, .13, 2.73, .019);
    if (!deep) write(0, "lute", root + 12, .015, 2.28, .051);
    else if (i % 2 === 0) write(0, "lute", top, .51, 2.04, .041);
    for (const [pitch, beat, length] of line) {
      if (wind) write(0, "flute", pitch, beat, length, length > .6 ? .036 : .029);
      else write(0, "lute", deep ? pitch - 12 : pitch, beat + .046, length + (deep ? .42 : .91), deep ? .073 : .087);
    }
    // The first finding adds a reply on the offbeat. After the second,
    // the flute answers the lute, trading places when it takes the lead.
    write(1, "lute", deep ? high : low, .78, 1.52, .054);
    if (!rest) write(1, "lute", i % 2 ? high : low, 2.27, 1.19, .046);
    if (wind) write(2, "lute", high + 12, 1.55, 2.05, .032);
    else if (i % 2 === 0) write(2, "flute", top, .5, 1.86, .032);
    else {
      write(2, "flute", rest ? top : high, 1.5, .89, .034);
      if (rest) write(2, "flute", high, 2.5, .42, .027);
    }
    // The penultimate finding anticipates the paired attacks in the cipher.
    write(3, "frame", D2, 0, .58, .112);
    if (i % 2 === 0) write(3, "frame", A2, 1.51, .35, .069);
    else if (!rest) write(3, "frame", A2, 2.51, .34, .053);
    // The porter answers the opening leap. Lift two lute strings an octave
    // and let a small bell settle on the current chord's inner voice.
    write("appeal", "lute", low + 12, 0, 1.33, .059);
    write("appeal", "lute", top + 12, .51, 1.53, .046);
    write("appeal", "bell", high + 12, 1.5, 1.42, .029);
    return notes.sort((a, b) => a.beat - b.beat);
  });
}

const ledgerPages = [
  ...ledgerPhrase(margins, "lute"), ...ledgerPhrase(counterfoil, "lute"),
  ...ledgerPhrase(balcony, "flute"), ...ledgerPhrase(lantern, "lute", .92),
  ...ledgerPhrase(margins, "low", .9), ...ledgerPhrase(balcony, "low", .91),
  ...ledgerPhrase(lamplight, "lute", .87), ...ledgerPhrase(counterfoil, "flute", .9),
  ...ledgerPhrase(lantern, "flute"), ...ledgerPhrase(balcony, "lute"),
  ...ledgerPhrase(theme, "low", .87), ...ledgerPhrase(cipher, "lute", .83)
];


// Keep one score identity as the table files evidence. The shared clock
// reads the new parts when it schedules its next bar, without a restart.
let findings = 0;
let appealOpen = false;
let answerPending = false;
const ledgers = {
  ...scoreFor("Ink by Lamplight", ledgerPages),
  eventsForBar(index: number) {
    const answer = answerPending;
    answerPending = false;
    return ledgerPages[index].filter(note => note.after === "appeal" ? answer : note.after <= findings);
  }
};

// Each road leaves a different sound at the crossing. Keep the second
// phrase spare so a reader can speak over it.
function crossingScore(road: Road) {
  const first = arrange(brook, road === "wadi" ? "shore" : "hush", .91);
  const last = arrange(brook, "hush", .78);
  if (road === "coast") {
    // A bronze bell has a low hum, a prominent minor third above its
    // strike note and a short bright rim. Let it ring between plucks.
    for (const i of [0, 3, 7]) {
      const pitch = i === 3 ? A4 : D5;
      first[i].push(
        { instrument: "bell", pitch, beat: 1, duration: 3.5, level: .041 },
        { instrument: "sine", pitch: pitch - 12, beat: 1.014, duration: 4.2, level: .027 },
        { instrument: "sine", pitch: pitch + 3.12, beat: 1, duration: 1.62, level: .009 },
        { instrument: "sine", pitch: pitch + 12.08, beat: 1, duration: 1.17, level: .012 });
      first[i].sort((a, b) => a.beat - b.beat);
    }
  } else if (road === "well") {
    for (const [i, pitch] of [[0, D5], [2, G4], [4, B4], [6, A4]]) {
      first[i].push(
        { instrument: "lute", pitch, beat: 2, duration: 1.42, level: .059 },
        { instrument: "lute", pitch: pitch - 12, beat: 2.51, duration: 1.48, level: .044 });
    }
  }
  return scoreFor("Across the Brook", first, last);
}
const crossings = { wadi: crossingScore("wadi"), coast: crossingScore("coast"), well: crossingScore("well") };

// The desk uses the arcade's existing voices. Short, inharmonic resonances
// give each material its own attack, rebound and decay at any score tempo.
type Strike = [hz: number, onsetMs: number, decayMs: number, level: number, voice?: "bass" | "pizzicato" | "brush"];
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
    [2180, 0, 90, .054, "brush"], [1200, 29, 188, .069, "brush"],
    [3400, 64, 98, .039, "brush"], [193, 135, 103, .034, "bass"]
  ],
  brass: [
    [1710, 0, 102, .065, "brush"], [1283, 3, 132, .018], [391, 13, 70, .036, "pizzicato"]
  ],
  detent: [
    [2450, 0, 42, .077, "brush"], [264, 15, 74, .074, "pizzicato"], [719, 17, 64, .024]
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
  const trim = kind === "slide" ? .84 : kind === "stamp" ? .46 : .6;
  return modes.map(([hz, start, length, level, voice]) => ({
    instrument: voice ?? "sine", pitch: 69 + 12 * Math.log2(hz / 440) + offset,
    level: level * force * trim,
    beat: start * bpm / 60000, duration: length * bpm / 60000
  }));
}

type Effect = [Instrument, number, number, number, number];
const effects: Record<Exclude<SfxKind, Contact>, Effect[]> = {
  pin: [["pizzicato", D4, 0, .12, .09], ["bell", A4, .074, .39, .063]],
  beacon: [["bell", D4, 0, .41, .08], ["bell", A4, .19, .62, .077], ["sine", D5, .52, .85, .057]],
  twist: [["bass", A2, 0, .46, .11], ["pizzicato", E3, .16, .31, .055], ["sine", A3, .39, .74, .056]],
  victory: [["pizzicato", D4, 0, .61, .08], ["bell", A4, .17, .65, .073], ["bell", D5, .42, .97, .066]],
  error: [["bass", F3, 0, .21, .077], ["bass", E3, .129, .3, .069]]
};

function scoreFor(title: string, ...phrases: Bar[][]) {
  const bars = phrases.flat();
  const bpm = 81;
  return {
    SCORE: { suite: "Thread of Light", title, bpm, beatsPerBar: 3, bars },
    eventsForBar: (index: number) => bars[index],
    eventsForEffect(kind: DeskSound): Note[] {
      if (isContact(kind)) return strike(kind, bpm);
      if (!Object.hasOwn(effects, kind)) return [];
      return effects[kind].map(([instrument, pitch, start, length, level]) => ({
        instrument, pitch, level: level * .54, beat: start * bpm / 60, duration: length * bpm / 60
      }));
    }
  };
}

// Keep the question and answer together, then give the table a few
// quieter phrases to read over before bringing back the wind solo.
const lobbyScore = scoreFor("Before the Watch",
  arrange(theme, "hush", .72), arrange(reply, "plucked", .66),
  arrange(lamplight, "shore", .68), arrange(terraces, "hush", .70));

const scores = {
  warroom: scoreFor("The Night Watch",
    arrange(theme, "song"), arrange(reply, "song", .93),
    arrange(lamplight, "plucked", .87), arrange(theme, "hush", .76),
    arrange(terraces, "song", .89), arrange(reply, "plucked", .86),
    arrange(lamplight, "shore", .82), arrange(cipher, "hush", .72)),
  ledgers,
  twist: scoreFor("The Red Seal",
    arrange(cipher, "lock"), arrange(lamplight, "plucked", .88), arrange(cipher, "song", .86)),
  escape: scoreFor("Beyond the Ridge",
    arrange(flight, "road"), arrange(terraces, "road", .94), arrange(theme, "plucked", .92),
    arrange(flight, "lock", .93), arrange(reply, "song"), arrange(cipher, "plucked", .88)),
  crossing: crossings.wadi,
  dawn: scoreFor("Light on the Hills",
    arrange(dawn, "light"), arrange(garden, "song", .87), arrange(brook, "hush", .77), arrange(dawn, "shore", .88))
} satisfies Record<Movement, ReturnType<typeof scoreFor>>;

export const movements = (Object.keys(scenes) as Movement[]).map(cue => ({
  cue, title: scores[cue].SCORE.title, scene: scenes[cue], bars: scores[cue].SCORE.bars.length
}));

let audio: ArcadeAudio;
export const getAudio = () => audio;

function musicAudible() {
  const { music, unlocked, volume } = audio.getSettings();
  return music && unlocked && volume > 0 && !document.hidden;
}

export function bindAudio(arcade: ArcadeAudio, mode: "host" | "join") {
  audio = arcade;
  audio.setContext({ role: mode === "host" ? "host" : "player", view: "waiting" });
  // Install the effects bank immediately. The waiting view has no music.
  audio.setScore("bethlehem-dossier", scores.warroom);
  const unlock = () => {
    if (mode === "host" || audio.getSettings().effects) void audio.unlock();
  };
  // A mute or background tab can stop the clock before the next downbeat.
  const dropSilentAnswer = () => {
    if (answerPending && !musicAudible()) answerPending = false;
  };
  const unsubscribe = audio.subscribe(dropSilentAnswer);
  document.addEventListener("visibilitychange", dropSilentAnswer);
  window.addEventListener("pointerdown", unlock, { once: true });
  window.addEventListener("keydown", unlock, { once: true });
  return () => {
    unsubscribe();
    document.removeEventListener("visibilitychange", dropSilentAnswer);
    appealOpen = answerPending = false;
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
    audio.setContext({ view: "waiting" });
  };
}

export function setCue(cue: MusicCue, pins = 0, road?: Road, released?: boolean) {
  findings = pins;
  // Only a live change from an open appeal deserves a reply. A saved verdict,
  // a resumed game and subsequent findings must never replay the phrase.
  if (cue !== "ledgers" || !released) answerPending = false;
  else if (appealOpen) answerPending = musicAudible();
  appealOpen = cue === "ledgers" && released === false;
  if (cue !== "silent") audio.setScore("bethlehem-dossier", cue === "lobby" ? lobbyScore : cue === "crossing" && road ? crossings[road] : scores[cue]);
  audio.setContext({ view: cue === "silent" ? "waiting" : "game" });
}

// Previews share the instruments and clock, but have their own playhead.
// Starting a case after auditioning the opening should start at bar one.
export function previewMovement(cue: Movement) {
  findings = 2;
  appealOpen = answerPending = false;
  const score = scores[cue];
  audio.setScore("bethlehem-dossier", { ...score, SCORE: { ...score.SCORE } });
  audio.setContext({ view: "game" });
}
