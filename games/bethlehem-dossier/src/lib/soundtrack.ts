/**
 * Procedural Web Audio soundtrack for the Host TV/Projector view.
 * Zero external audio assets; crossfades smoothly across acts and phases.
 */

export type MusicCue = "warroom" | "twist" | "escape" | "dawn" | "silent";

const STORAGE_MUSIC_MUTED = "bd_music_muted";
const STORAGE_MUSIC_VOL = "bd_music_vol";

interface StepConfig {
  tempoMs: number;
  bassNotes: number[];
  arpNotes: number[];
  padChord: number[];
  filterHz: number;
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
    filterHz: 1150,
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
    filterHz: 950,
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
    filterHz: 1550,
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
    filterHz: 1700,
    pulseGain: 0.0,
    bassGain: 0.11,
    arpGain: 0.1,
    padGain: 0.09
  }
};

function readBoolPref(key: string, fallback: boolean): boolean {
  try {
    const raw = window.localStorage.getItem(key);
    return raw === null ? fallback : raw === "1";
  } catch {
    return fallback;
  }
}

function readNumPref(key: string, fallback: number): number {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? Math.min(1, Math.max(0, parsed)) : fallback;
  } catch {
    return fallback;
  }
}

class SoundtrackEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private cue: MusicCue = "silent";
  private timer: number | null = null;
  private step = 0;
  private padOscs: { osc: OscillatorNode; gain: GainNode }[] = [];
  private visibilityBound = false;

  public muted: boolean = typeof window !== "undefined" ? readBoolPref(STORAGE_MUSIC_MUTED, false) : false;
  public volume: number = typeof window !== "undefined" ? readNumPref(STORAGE_MUSIC_VOL, 0.35) : 0.35;

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended" && !document.hidden) {
      this.ctx.resume().catch(() => {});
    }
    if (!this.visibilityBound) {
      this.visibilityBound = true;
      document.addEventListener("visibilitychange", () => {
        if (!this.ctx) return;
        if (document.hidden) {
          this.ctx.suspend().catch(() => {});
        } else if (!this.muted && this.cue !== "silent") {
          this.ctx.resume().catch(() => {});
        }
      });
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
    if (this.cue !== "silent" && this.timer === null && !this.muted) {
      this.startLoop();
    }
  }

  public setMuted(next: boolean) {
    this.muted = next;
    try {
      window.localStorage.setItem(STORAGE_MUSIC_MUTED, next ? "1" : "0");
    } catch {
      // ignore storage failure
    }
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setTargetAtTime(next ? 0 : this.volume, this.ctx.currentTime, 0.08);
    }
    if (next) {
      this.stopLoop();
    } else if (this.cue !== "silent") {
      this.ensureContext();
      this.startLoop();
    }
  }

  public setVolume(next: number) {
    const clamped = Math.min(1, Math.max(0, next));
    this.volume = clamped;
    try {
      window.localStorage.setItem(STORAGE_MUSIC_VOL, String(clamped));
    } catch {
      // ignore storage failure
    }
    if (this.ctx && this.masterGain && !this.muted) {
      this.masterGain.gain.setTargetAtTime(clamped, this.ctx.currentTime, 0.06);
    }
  }

  public setCue(nextCue: MusicCue) {
    if (this.cue === nextCue) return;
    this.cue = nextCue;
    this.step = 0;
    this.stopLoop();
    if (nextCue !== "silent" && !this.muted) {
      this.ensureContext();
      this.startLoop();
    }
  }

  private clearPads() {
    const ctx = this.ctx;
    this.padOscs.forEach(({ osc, gain }) => {
      try {
        if (ctx) {
          gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.12);
          osc.stop(ctx.currentTime + 0.35);
        } else {
          osc.stop();
        }
      } catch {
        // already stopped
      }
    });
    this.padOscs = [];
  }

  private startPads(cfg: StepConfig) {
    this.clearPads();
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master) return;

    cfg.padChord.forEach((freq) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      filter.type = "lowpass";
      filter.frequency.value = cfg.filterHz;
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.gain.linearRampToValueAtTime(cfg.padGain / cfg.padChord.length, ctx.currentTime + 1.2);
      osc.connect(filter);
      filter.connect(g);
      g.connect(master);
      osc.start();
      this.padOscs.push({ osc, gain: g });
    });
  }

  private playTick(cfg: StepConfig) {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master || ctx.state !== "running" || this.muted) return;

    const now = ctx.currentTime;
    const step = this.step++;

    // Subtle plucked arp on every step
    const arpFreq = cfg.arpNotes[step % cfg.arpNotes.length];
    const arpOsc = ctx.createOscillator();
    const arpFilter = ctx.createBiquadFilter();
    const arpGain = ctx.createGain();
    arpOsc.type = this.cue === "dawn" ? "sine" : "triangle";
    arpOsc.frequency.setValueAtTime(arpFreq, now);
    arpFilter.type = "lowpass";
    arpFilter.frequency.setValueAtTime(cfg.filterHz, now);
    arpGain.gain.setValueAtTime(0.0001, now);
    arpGain.gain.linearRampToValueAtTime(cfg.arpGain, now + 0.02);
    arpGain.gain.exponentialRampToValueAtTime(0.0001, now + cfg.tempoMs / 1000);
    arpOsc.connect(arpFilter);
    arpFilter.connect(arpGain);
    arpGain.connect(master);
    arpOsc.start(now);
    arpOsc.stop(now + cfg.tempoMs / 1000 + 0.04);

    // Warm low root on even beats
    if (step % 2 === 0) {
      const bassFreq = cfg.bassNotes[Math.floor(step / 2) % cfg.bassNotes.length];
      const bassOsc = ctx.createOscillator();
      const bassGain = ctx.createGain();
      bassOsc.type = "triangle";
      bassOsc.frequency.setValueAtTime(bassFreq, now);
      bassGain.gain.setValueAtTime(0.0001, now);
      bassGain.gain.linearRampToValueAtTime(cfg.bassGain, now + 0.03);
      bassGain.gain.exponentialRampToValueAtTime(0.0001, now + (cfg.tempoMs * 1.9) / 1000);
      bassOsc.connect(bassGain);
      bassGain.connect(master);
      bassOsc.start(now);
      bassOsc.stop(now + (cfg.tempoMs * 1.95) / 1000);
    }

    // Soft rhythmic pulse in Twist & Escape
    if (cfg.pulseGain > 0 && step % 2 === 1) {
      const pulseOsc = ctx.createOscillator();
      const pulseGain = ctx.createGain();
      pulseOsc.type = "sine";
      pulseOsc.frequency.setValueAtTime(75, now);
      pulseOsc.frequency.exponentialRampToValueAtTime(42, now + 0.09);
      pulseGain.gain.setValueAtTime(cfg.pulseGain, now);
      pulseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
      pulseOsc.connect(pulseGain);
      pulseGain.connect(master);
      pulseOsc.start(now);
      pulseOsc.stop(now + 0.11);
    }
  }

  private startLoop() {
    if (this.cue === "silent" || this.timer !== null) return;
    const cfg = CUES[this.cue];
    this.startPads(cfg);
    this.playTick(cfg);
    this.timer = window.setInterval(() => {
      if (this.cue !== "silent") {
        this.playTick(CUES[this.cue]);
      }
    }, cfg.tempoMs);
  }

  private stopLoop() {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    this.clearPads();
  }
}

export const soundtrack = new SoundtrackEngine();
export type { SoundtrackEngine };
