import type { SfxKind } from "../../shared/gameEngine";
import { getAudio } from "./soundtrack";

export const sfx = {
  get muted() { return !getAudio().getSettings().effects; },
  setMuted(muted: boolean) {
    if (!muted) void getAudio().unlock();
    getAudio().setEffects(!muted);
  },
  play(kind: SfxKind) { getAudio().effect(kind); }
};
