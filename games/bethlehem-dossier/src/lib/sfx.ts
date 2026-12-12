import type { SfxKind } from "../../shared/gameEngine";

const STORAGE_SFX_MUTED = "bd_sfx_muted";
const STORAGE_SFX_VOL = "bd_sfx_vol";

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

class SoundEngine {
  private ctx: AudioContext | null = null;
  muted: boolean = typeof window !== "undefined" ? readBoolPref(STORAGE_SFX_MUTED, false) : false;
  volume: number = typeof window !== "undefined" ? readNumPref(STORAGE_SFX_VOL, 0.8) : 0.8;

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  setMuted(next: boolean) {
    this.muted = next;
    try {
      window.localStorage.setItem(STORAGE_SFX_MUTED, next ? "1" : "0");
    } catch {
      // ignore storage error
    }
  }

  setVolume(next: number) {
    const clamped = Math.min(1, Math.max(0, next));
    this.volume = clamped;
    try {
      window.localStorage.setItem(STORAGE_SFX_VOL, String(clamped));
    } catch {
      // ignore storage error
    }
  }

  private tone(freq: number, duration: number, type: OscillatorType, gainVal: number, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    const scaledGain = Math.max(0.0002, gainVal * this.volume);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(scaledGain, t0 + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  play(kind: SfxKind) {
    if (this.muted || this.volume <= 0) return;
    if (kind === "click") {
      this.tone(540, 0.06, "triangle", 0.05);
    } else if (kind === "pin") {
      this.tone(440, 0.12, "triangle", 0.08, 0);
      this.tone(660, 0.18, "sine", 0.08, 0.08);
    } else if (kind === "wax") {
      this.tone(180, 0.09, "sawtooth", 0.06, 0);
      this.tone(240, 0.12, "triangle", 0.05, 0.05);
    } else if (kind === "stamp") {
      this.tone(125, 0.11, "triangle", 0.1, 0);
      this.tone(260, 0.09, "sine", 0.07, 0.04);
      this.tone(587.33, 0.2, "triangle", 0.06, 0.11);
    } else if (kind === "slide") {
      this.tone(330, 0.11, "sine", 0.04, 0);
      this.tone(440, 0.15, "sine", 0.035, 0.05);
    } else if (kind === "beacon") {
      this.tone(523.25, 0.25, "sine", 0.07, 0);
      this.tone(783.99, 0.35, "sine", 0.07, 0.12);
    } else if (kind === "twist") {
      this.tone(220, 0.35, "sawtooth", 0.08, 0);
      this.tone(207.65, 0.45, "triangle", 0.08, 0.18);
      this.tone(146.83, 0.6, "sine", 0.09, 0.35);
    } else if (kind === "victory") {
      this.tone(392.0, 0.25, "triangle", 0.08, 0);
      this.tone(493.88, 0.25, "triangle", 0.08, 0.15);
      this.tone(587.33, 0.3, "triangle", 0.08, 0.3);
      this.tone(783.99, 0.55, "sine", 0.1, 0.45);
    } else if (kind === "error") {
      this.tone(190, 0.16, "sawtooth", 0.06, 0);
      this.tone(155, 0.22, "sawtooth", 0.06, 0.11);
    }
  }
}

export const sfx = new SoundEngine();
