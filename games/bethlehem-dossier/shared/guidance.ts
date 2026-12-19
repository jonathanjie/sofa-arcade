import { assignedSlip } from "./puzzleData";
import { appealAvailable, hintSources } from "./tableWork";
import type { RoomState } from "./types";

// This module is shared with the phone. Only the index and access rules live
// here. Text, evidence joins and solutions stay in the engine.
export const LEVELS = {
  GUIDED: { title: "Guided", note: "See which objects go together." },
  ESCAPE_ROOM: { title: "Escape Room", note: "Find connections. Ask for hints as needed." },
  MASTER_DETECTIVE: { title: "Master Detective", note: "Fewer clues in the margins. Harder shared cases." }
} as const;
export type Guidance = keyof typeof LEVELS;
export function guidance(game: Pick<RoomState, "guidance">): Guidance {
  return game.guidance ?? "GUIDED"; // Original rooms predate the lobby setting.
}
export function guided(game: Pick<RoomState, "guidance">) {
  return guidance(game) === "GUIDED";
}

export const TOPICS = {
  GATE: "Gate report", WAX: "Wax report",
  TRAY_A: "Ledger A", TRAY_B: "Ledger B", TRAY_C: "Arrival hour and stall", TRAY_D: "Ledger D",
  LAMP: "Faded ink", SURVEY: "Ridge survey", TARIFF: "Silver tariff", HOURS: "Night watches", WITNESS: "Amos’s account",
  CIPHER: "the seal press", ROUTE: "the family’s route", SIGNAL: "the scholars’ signal", GIFTS: "the provisions",
  SHELTER: "the baker’s shelter", CACHE: "the relief cache",
  GUILD: "the guild marks", OIL: "the oil account", FLASH: "the flash", APPEAL: "the porters",
  REPAIR_0: "the torn packet", REPAIR_1: "the torn packet", REPAIR_2: "the torn packet",
  REPAIR_3: "the torn packet", REPAIR_4: "the torn packet", REPAIR_5: "the torn packet",
  REPAIR_6: "the torn packet", REPAIR_7: "the torn packet", REPAIR_8: "the torn packet", REPAIR_9: "the torn packet",
  TRACE_0: "the dyer’s invoice", TRACE_1: "the gate receipt", TRACE_2: "the broken mould", TRACE_3: "the porter’s account",
  ACCUSE: "the copied seal",
  WADI: "Reeds post", COAST: "Harbour post", WELL: "Well post"
};
export type HintStage = keyof typeof TOPICS;
export function isHintStage(key: string): key is HintStage {
  return Object.hasOwn(TOPICS, key);
}

// Check again on projection. A returned slip, a completed investigation or
// a changed seat assignment must close an answer even on a reconnect.
export function canReadHint(game: RoomState, actor: string, stage: HintStage) {
  if (game.paused || game.storySlide || !game.players[actor]) return false;
  const { phase, table, dispatchWork: ink, tableWork: work, escapeState: escape } = game;
  const sources = hintSources(stage);
  if (table && sources.length && !sources.some(id => table.items[id].owner === actor)) return false;
  const opening = phase === "ACT_1_ONBOARDING";
  const desks = phase === "ACT_2_DOSSIER";
  const press = phase === "TWIST_CIPHER";
  const crossing = phase === "ACT_3_ESCAPE_MAP";
  switch (stage) {
    case "GATE": case "WAX": {
      const slip = stage === "GATE" ? "gate" : "wax";
      return opening && !game.reports?.[slip] && (!!table || Object.keys(game.players).length === 1 ||
        assignedSlip(game, game.players[actor]) === slip);
    }
    case "TRAY_A": case "TRAY_B": case "TRAY_C": case "TRAY_D": return desks;
    case "LAMP": return desks;
    case "SURVEY": case "TARIFF": case "HOURS": case "WITNESS": return desks && !!table;
    case "CIPHER": return press;
    case "ROUTE": return crossing && !escape.pathLocked;
    case "SIGNAL": return crossing && !escape.magiRerouted;
    case "GIFTS": return crossing && !escape.giftSealLocked;
    case "SHELTER": return (desks || press || crossing) && !game.archive?.shelter;
    case "CACHE": return (desks || press || crossing) && !game.archive?.cache;
    case "GUILD": return desks && !!table && !work?.census;
    case "OIL": return desks && !!table && !work?.register;
    case "FLASH": return desks && !!table && !work?.flash;
    case "APPEAL": return appealAvailable(game) && !work?.appeal;
    case "WADI": case "COAST": case "WELL": return (press || crossing) && !!table && !escape.pathLocked;
    case "ACCUSE": return (opening || desks) && !!table && !!ink && !ink.forger && ink.traces.every(p => p.signed);
    default: {
      if (!table || !ink) return false;
      const index = Number(stage.slice(-1));
      if (stage.startsWith("TRACE_")) return (opening || desks) && !!ink.traces[index] && !ink.traces[index].signed;
      return opening && !!ink.repairs[index] && !ink.repairs[index].signed;
    }
  }
}
