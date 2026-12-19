import { grant, type Grant, type ItemId } from "./tableTypes";
import type { RoomState, TrayId, Watch } from "./types";

export const NOTE_LABELS = {
  survey: "Ridge survey", tariff: "Silver tariff", hours: "Night watches",
  witness: "Amos’s account", customs: "Customs rule", lodging: "Lodging rule", tallow: "Baker’s hour"
} as const;
export type NoteId = keyof typeof NOTE_LABELS;
export type LampMark = "customs" | "lodging";
export type Weighing = { id: string; seal: string; category: string; net: number; gross: number; by: string };
export type Reading = { tray: TrayId; evidence: number; chest?: string; by: string };
// Public inventory shared by the illustrated records and their validators.
export const GUILD_FOLIOS = ["F-12", "F-24", "F-47", "F-58"];
// Each mark has a fork and one or two crosscuts. The guild changes its signs each season.
export function guildMark(index: number, edition: Watch) {
  const mark = (index + edition) % GUILD_FOLIOS.length;
  return { left: mark % 2 === 0, double: mark >= 2 };
}

export function beaconOil(watch: Watch) {
  return { received: [4, 4, 3][watch], stored: [1, 0, 2][watch] };
}

type Register = "dusk" | "dawn";
export interface TableWork {
  /** Older saved games lit both margins at once. */
  lit?: boolean;
  marks?: Partial<Record<LampMark, string>>;
  /** Lamp operator's projected progress. Only the page carries the text. */
  litMarks?: LampMark[];
  rate?: number;
  hour?: number;
  measured: Record<string, number>;
  notes: Partial<Record<NoteId, { by: string; text: string }>>;
  readings?: Reading[];
  register?: { edition: Register; by: string };
  census?: { folio: string; by: string };
  flash?: { hour: number; by: string };
  weighings?: Record<string, Weighing>;
  appeal?: { release: string; detain: string; by: string };
}

export type WorkAction =
  | ({ type: "TABLE_READING" } & Omit<Reading, "by">)
  | { type: "TABLE_REGISTER"; edition: Register }
  | { type: "TABLE_CENSUS"; folio: string }
  | { type: "TABLE_FLASH"; hour: number }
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
// The TV and phone use the same independent tool shelf outside Guided.
export const TOOL_ORDER: TrayId[] = ["B", "D", "A", "C"];

const sources: Record<NoteId, ItemId> = {
  survey: "survey", tariff: "tariff", hours: "hours", witness: "witness", customs: "log", lodging: "log", tallow: "log"
};

const hintItems: Record<string, ItemId[]> = {
  GATE: ["gate"], WAX: ["wax"],
  TRAY_A: PAIRS.A, TRAY_B: PAIRS.B, TRAY_C: PAIRS.C, TRAY_D: PAIRS.D,
  LAMP: PAIRS.C, SURVEY: ["survey"], TARIFF: ["tariff"], HOURS: ["hours"], WITNESS: ["witness"],
  CIPHER: ["ring0", "ring1", "ring2", "ring3"], ROUTE: ["pencil"], SIGNAL: ["signal"], GIFTS: ["provisions"]
};
export function appealAvailable(game: RoomState) {
  const work = game.tableWork;
  return !!work && (game.phase === "ACT_2_DOSSIER" ||
    (game.phase === "TWIST_CIPHER" && !!work.notes.customs && Object.keys(work.weighings ?? {}).length >= 2));
}

export function hintSources(stage: string) {
  return hintItems[stage] ?? [];
}

type Interaction = { type: string; stage?: string; tray?: TrayId; note?: NoteId; slip?: "gate" | "wax"; ring?: number };
// A two-grant gesture remains bound to BOTH grants, even if the same action
// could be started with just one. Never downgrade a stale pair on receipt.
export function requiredItems(command: Interaction, hands?: Grant[]): ItemId[] {
  const single = hands?.length === 1;
  switch (command.type) {
    case "SUBMIT_ACT1": return [command.slip!];
    case "PIN_FINDING": return single ? [PAIRS[command.tray!][0]] : PAIRS[command.tray!];
    case "TABLE_READING": return [PAIRS[command.tray!][1]];
    case "TABLE_NOTE": return [sources[command.note!]];
    case "TABLE_RATE": return PAIRS.A;
    case "PROJECT_BEARING": case "STEP_ASTROLABE": case "SET_ASTROLABE_ROTATION":
      return single ? ["astrolabe"] : PAIRS.B;
    case "TABLE_HOUR": return PAIRS.C;
    case "TABLE_LIGHT": return single ? ["lamp"] : PAIRS.C;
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
  if (action.type === "LOG_HINT_USED") {
    const sources = hintSources(action.stage!);
    if (!sources.length) return action;
    const source = sources.find(id => table.items[id].owner === actor);
    return { ...action, hands: source ? [grant(table, source)] : [] };
  }
  const required = requiredItems(action);
  if (!required.length) return action;
  return { ...action, hands: required.filter(id => table.items[id].owner === actor).map(id => grant(table, id)) };
}
