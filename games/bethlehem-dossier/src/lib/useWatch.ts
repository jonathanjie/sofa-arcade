import { useEffect, useState } from "react";
import type { RoomState } from "../../shared/types";

// Tick at the end of each shared watch second, independent of when a phone
// joined. On a backgrounded tab, recalculate from the deadline on wake.
export function useWatch({ paused, phase, timerEndsAt, remainingMsWhenPaused }: RoomState) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (paused || timerEndsAt == null) return;
    const deadline = timerEndsAt;
    let timer: ReturnType<typeof setTimeout>;
    function tick() {
      clearTimeout(timer);
      const time = Date.now();
      setNow(time);
      const remaining = deadline - time;
      if (remaining > 0) timer = setTimeout(tick, (remaining % 1000 || 1000) + 1);
    }
    tick();
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [paused, timerEndsAt]);

  const ms = paused || timerEndsAt == null ? remainingMsWhenPaused : timerEndsAt - now;
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  const inGraceTime = phase !== "LOBBY" && phase !== "DEBRIEF_HISTORICITY" && !paused && !seconds;
  const clock = phase === "DEBRIEF_HISTORICITY" ? "CLOSED" : paused ? "PAUSED"
    : [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, "0")).join(":");
  return { clock, inGraceTime };
}
