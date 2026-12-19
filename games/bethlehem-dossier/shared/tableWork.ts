import { grant, type Grant, type ItemId } from "./tableTypes";
import type { RoomState, TrayId } from "./types";

export const NOTE_LABELS = {
  survey: "Ridge survey", tariff: "Silver tariff", hours: "Night watches",
  witness: "Amos’s account", customs: "Customs rule", lodging: "Lodging rule", tallow: "Baker’s hour"
} as const;
export type NoteId = keyof typeof NOTE_LABELS;
export type LampMark = "customs" | "lodging";
export type Weighing = { id: string; seal: string; category: string; net: number; gross: number; by: string };
export interface TableWork {
  /** Older saved games lit both margins at once. */
  lit?: boolean;
  marks?: Partial<Record<LampMark, string>>;
  rate?: number;
  hour?: number;
  measured: Record<string, number>;
  notes: Partial<Record<NoteId, { by: string; text: string }>>;
  weighings?: Record<string, Weighing>;
  appeal?: { release: string; detain: string; by: string };
}

export type WorkAction =
  | { type: "TABLE_LIGHT"; mark: LampMark }
  | { type: "TABLE_RATE"; rate: number }
  | { type: "TABLE_HOUR"; hour: number }
  | { type: "TABLE_WEIGH"; chest: string; weight: number }
  | { type: "TABLE_SHARE_WEIGHT"; chest: string }
  | { type: "TABLE_APPEAL"; release: string; detain: string }
  | { type: "TABLE_NOTE"; note: NoteId };

export const PAIRS: Record<TrayId, [ItemId, ItemId]> = {
  A: ["census", "abacus"], B: ["chart", "astrolabe"], C: ["log", "lamp"], D: ["manifest", "scales"]
};
const sources: Record<NoteId, ItemId> = {
  survey: "survey", tariff: "tariff", hours: "hours", witness: "witness", customs: "log", lodging: "log", tallow: "log"
};

export function hintSources(stage: string) {
  return PAIRS[stage.slice(-1) as TrayId];
}

type Interaction = { type: string; stage?: string; tray?: TrayId; note?: NoteId; slip?: "gate" | "wax"; ring?: number };
export function requiredItems(command: Interaction): ItemId[] {
  switch (command.type) {
    case "SUBMIT_ACT1": return [command.slip!];
    case "PIN_FINDING": return PAIRS[command.tray!];
    case "TABLE_NOTE": return [sources[command.note!]];
    case "TABLE_RATE": return PAIRS.A;
    case "PROJECT_BEARING": case "STEP_ASTROLABE": case "SET_ASTROLABE_ROTATION": return PAIRS.B;
    case "TABLE_HOUR": case "TABLE_LIGHT": return PAIRS.C;
    case "TABLE_WEIGH": return PAIRS.D;
    case "TABLE_SHARE_WEIGHT": return ["manifest"];
    case "TURN_RING": return [("ring" + command.ring) as ItemId];
    case "PREVIEW_ESCAPE_PATH": case "SUBMIT_ESCAPE_PATH": return ["pencil"];
    case "SUBMIT_MAGI": return ["signal"];
    case "SUBMIT_GIFT_SEAL": return ["provisions"];
    default: return [];
  }
}

// Bind to the hands seen at the time of the gesture, before the room client's queue.
export function withHands<T extends Interaction>({ game }: {game: RoomState}, actor: string, action: T): T & {hands?: Grant[]} {
  const table = game.table;
  if (!table) return action;
  // A ledger or its instrument is sufficient to reveal a hint.
  if (action.type === "LOG_HINT_USED") {
    const source = hintSources(action.stage!).find(id => table.items[id].owner === actor);
    return { ...action, hands: source ? [grant(table, source)] : [] };
  }
  const required = requiredItems(action);
  if (!required.length) return action;
  return { ...action, hands: required.filter(id => table.items[id].owner === actor).map(id => grant(table, id)) };
}
