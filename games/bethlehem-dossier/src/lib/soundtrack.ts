import type { SfxKind } from "../../shared/gameEngine";

export type MusicCue = "warroom" | "twist" | "escape" | "dawn" | "silent";

export type ArcadeAudio = {
  setScore(id: string, score: ReturnType<typeof scoreFor>): void;
  setContext(context: { role?: "host" | "player"; view: string }): void;
  setMusic(on: boolean): void;
  setEffects(on: boolean): void;
  setVolume(volume: number): void;
  getSettings(): { music: boolean; effects: boolean; volume: number };
  unlock(): Promise<boolean>;
  effect(kind: SfxKind): void;
};

interface StepConfig {
  tempoMs: number;
  bassNotes: number[];
  arpNotes: number[];
  padChord: number[];
  pulseGain: number;
  bassGain: number;
  arpGain: number;
  padGain: number;
}

const CUES: Record<Exclude<MusicCue, "silent">, StepConfig> = {
  // Subtle Mediterranean oud/lute pluck + soft parchment drone (Dorian D)
  warroom: {
    tempoMs: 620,
    bassNotes: [146.83, 146.83, 130.81, 110.0],
    arpNotes: [293.66, 349.23, 440.0, 523.25, 440.0, 329.63, 392.0, 440.0],
    padChord: [146.83, 220.0, 349.23],
    pulseGain: 0.0,
    bassGain: 0.14,
    arpGain: 0.09,
    padGain: 0.06
  },
  // Tense low brass / rhythmic clock pulse when Herod's secret locks in
  twist: {
    tempoMs: 420,
    bassNotes: [110.0, 110.0, 116.54, 110.0, 98.0, 110.0],
    arpNotes: [220.0, 261.63, 329.63, 349.23, 329.63, 261.63],
    padChord: [110.0, 164.81, 220.0],
    pulseGain: 0.055,
    bassGain: 0.18,
    arpGain: 0.08,
    padGain: 0.08
  },
  // Urgent spy motif: crisp minor-9th pulse + driving plucked ostinato
  escape: {
    tempoMs: 310,
    bassNotes: [146.83, 146.83, 164.81, 174.61, 146.83, 130.81, 116.54, 130.81],
    arpNotes: [293.66, 349.23, 440.0, 587.33, 523.25, 440.0, 392.0, 349.23],
    padChord: [146.83, 220.0, 329.63],
    pulseGain: 0.08,
    bassGain: 0.17,
    arpGain: 0.11,
    padGain: 0.07
  },
  // Warm dawn resolution: open major fifths & fifth-interval chime (D Major / Lydian)
  dawn: {
    tempoMs: 760,
    bassNotes: [146.83, 196.0, 220.0, 146.83],
    arpNotes: [293.66, 369.99, 440.0, 587.33, 659.25, 587.33, 440.0, 369.99],
    padChord: [146.83, 220.0, 369.99, 440.0],
    pulseGain: 0.0,
    bassGain: 0.11,
    arpGain: 0.1,
    padGain: 0.09
  }
};

const pitch = (hz: number) => 69 + 12 * Math.log2(hz / 440);

// Dossier cue notes in hertz and seconds, played by the arcade effects bus.
const cues: Record<SfxKind, [string, number, number, number, number][]> = {
  click: [["pizzicato", 540, 0, 0.06, 0.05]],
  pin: [["pizzicato", 440, 0, 0.12, 0.08], ["sine", 660, 0.08, 0.18, 0.08]],
  wax: [["bass", 180, 0, 0.09, 0.06], ["pizzicato", 240, 0.05, 0.12, 0.05]],
  stamp: [["pizzicato", 125, 0, 0.11, 0.1], ["sine", 260, 0.04, 0.09, 0.07], ["pizzicato", 587.33, 0.11, 0.2, 0.06]],
  slide: [["sine", 330, 0, 0.11, 0.04], ["sine", 440, 0.05, 0.15, 0.035]],
  beacon: [["sine", 523.25, 0, 0.25, 0.07], ["sine", 783.99, 0.12, 0.35, 0.07]],
  twist: [["bass", 220, 0, 0.35, 0.08], ["pizzicato", 207.65, 0.18, 0.45, 0.08], ["sine", 146.83, 0.35, 0.6, 0.09]],
  victory: [["pizzicato", 392.0, 0, 0.25, 0.08], ["pizzicato", 493.88, 0.15, 0.25, 0.08], ["pizzicato", 587.33, 0.3, 0.3, 0.08], ["sine", 783.99, 0.45, 0.55, 0.1]],
  error: [["bass", 190, 0, 0.16, 0.06], ["bass", 155, 0.11, 0.22, 0.06]],
};

function effectNotes(kind: SfxKind, secondsPerBeat: number) {
  if (!Object.hasOwn(cues, kind)) return [];
  return cues[kind].map(([instrument, frequency, start, seconds, level]) => ({
    instrument, pitch: pitch(frequency), beat: start / secondsPerBeat,
    duration: seconds / secondsPerBeat, level
  }));
}

// Keep the original four arrangements and their tempos. The arcade clock
// schedules notes, owns the audio graph and stops voices between scenes.
function scoreFor(cue: MusicCue) {
  const cfg = CUES[cue === "silent" ? "warroom" : cue];
  const seconds = cfg.tempoMs / 1000;
  const bars = Array.from({ length: cfg.bassNotes.length / 2 }, (_, bar) => {
    const notes = cfg.padChord.map(hz => ({
      pitch: pitch(hz), beat: 0, duration: 4, level: cfg.padGain / cfg.padChord.length, instrument: "sine"
    }));
    for (let beat = 0; beat < 4; beat++) {
      const step = bar * 4 + beat;
      notes.push({ pitch: pitch(cfg.arpNotes[step % cfg.arpNotes.length]), beat, duration: 1,
        level: cfg.arpGain, instrument: cue === "dawn" ? "sine" : "pizzicato" });
      if (beat % 2 === 0) {
        notes.push({ pitch: pitch(cfg.bassNotes[step / 2]), beat, duration: 1.9, level: cfg.bassGain, instrument: "bass" });
      } else if (cfg.pulseGain) {
        notes.push({ pitch: pitch(75), beat, duration: 0.1 / seconds, level: cfg.pulseGain, instrument: "sine" });
      }
    }
    return notes;
  });
  return {
    SCORE: { title: "The Bethlehem Dossier", bpm: 60 / seconds, beatsPerBar: 4, bars },
    eventsForBar: (index: number) => bars[index],
    eventsForEffect: (kind: SfxKind) => effectNotes(kind, seconds),
  };
}

let audio: ArcadeAudio;
export const getAudio = () => audio;

export function bindAudio(arcade: ArcadeAudio, mode: "host" | "join") {
  audio = arcade;
  audio.setContext({ role: mode === "host" ? "host" : "player", view: "waiting" });
  audio.setScore("bethlehem-dossier", scoreFor("silent"));
  const unlock = () => {
    if (mode === "host" || audio.getSettings().effects) void audio.unlock();
  };
  window.addEventListener("pointerdown", unlock, { once: true });
  window.addEventListener("keydown", unlock, { once: true });
  return () => {
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
    audio.setContext({view: "waiting"});
  };
}

export function setCue(cue: MusicCue) {
  audio.setScore("bethlehem-dossier", scoreFor(cue));
  audio.setContext({view: cue === "silent" ? "waiting" : "game"});
}
