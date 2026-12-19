import { useState } from "react";
import { grantsFor, type ItemId } from "../../shared/tableTypes";
import type { RoomState } from "../../shared/types";
import { sfx } from "../lib/sfx";

export type Screen = "table" | "desk" | "leads" | "notes" | "packets";
export type TableView = ReturnType<typeof useTableView>;

// Navigation belongs to this phone. Only an acknowledged pickup or a
// change of scene opens another screen. A push from a teammate doesn't.
export function useTableView(state: RoomState, playerId: string) {
  const held = state.table ? grantsFor(state.table, playerId) : [];
  const phase = state.phase;
  const signature = held.map(g => "/" + g.id + g.gen).join("");
  const [view, setView] = useState(() => ({
    phase, signature, held, active: held[0]?.id as ItemId | undefined,
    screen: (held.length ? "desk" : "table") as Screen
  }));
  if (view.phase !== phase || signature !== view.signature) {
    const next = held.find(g => !view.held.some(old => g.id === old.id && g.gen === old.gen));
    const active = next?.id ?? held.find(g => g.id === view.active)?.id ?? held[0]?.id;
    // Stay on the shelf when returning one of two items. Never close
    // notes or an investigation when the host recalls a borrowed item.
    const screen = next ? "desk" : view.phase !== phase || (!active && (view.screen === "desk" || view.screen === "packets")) ? "table" : view.screen;
    setView({ phase, signature, held, active, screen });
  } else if (phase === "ACT_3_ESCAPE_MAP" && state.escapeState.pathLocked && view.screen === "leads") {
    setView({ ...view, screen: "table" });
  }

  function open(screen: Screen, active = view.active) {
    if (screen !== view.screen || active !== view.active) sfx.play("slide");
    setView({ ...view, screen, active });
  }
  return { ...view, open };
}
