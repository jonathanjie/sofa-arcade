import { getAudio, isContact, type Contact, type DeskSound } from "./soundtrack";

const lastContact: Partial<Record<Contact, number>> = {};

export const sfx = {
  get muted() { return !getAudio().getSettings().effects; },
  setMuted(muted: boolean) {
    if (!muted) void getAudio().unlock();
    getAudio().setEffects(!muted);
  },
  play(kind: DeskSound) {
    // Coalesce key repeats and duplicate taps without swallowing a result cue.
    if (isContact(kind)) {
      const now = performance.now();
      const gap = kind === "slide" ? 145 : 65;
      if (now - (lastContact[kind] ?? -Infinity) < gap) return;
      lastContact[kind] = now;
    }
    getAudio().effect(kind);
  }
};
