import type { RoomPhase, RoomState } from "./types";

export type Slot = "clue" | "tool";

// Only the index belongs in the browser. Clue contents travel separately.
export const TABLE_ITEMS = {
  gate:       { slot: "clue", title: "Gate watch",       phase: "ACT_1_ONBOARDING" },
  wax:        { slot: "clue", title: "Wax standard",     phase: "ACT_1_ONBOARDING" },
  census:     { slot: "clue", title: "Census roll",      phase: "ACT_2_DOSSIER" },
  chart:      { slot: "clue", title: "Star chart",       phase: "ACT_2_DOSSIER" },
  log:        { slot: "clue", title: "Gate log",         phase: "ACT_2_DOSSIER" },
  manifest:   { slot: "clue", title: "Caravan manifest", phase: "ACT_2_DOSSIER" },
  survey:     { slot: "clue", title: "Ridge survey",     phase: "ACT_2_DOSSIER" },
  tariff:     { slot: "clue", title: "Silver tariff",    phase: "ACT_2_DOSSIER" },
  hours:      { slot: "clue", title: "Night watches",    phase: "ACT_2_DOSSIER" },
  witness:    { slot: "clue", title: "Amos’s account",   phase: "ACT_2_DOSSIER" },
  abacus:     { slot: "tool", title: "Abacus",           phase: "ACT_2_DOSSIER" },
  astrolabe:  { slot: "tool", title: "Astrolabe",        phase: "ACT_2_DOSSIER" },
  lamp:       { slot: "tool", title: "Oil lamp",         phase: "ACT_2_DOSSIER" },
  scales:     { slot: "tool", title: "Scales",           phase: "ACT_2_DOSSIER" },
  ring0:      { slot: "tool", title: "Ring 1",           phase: "TWIST_CIPHER" },
  ring1:      { slot: "tool", title: "Ring 2",           phase: "TWIST_CIPHER" },
  ring2:      { slot: "tool", title: "Ring 3",           phase: "TWIST_CIPHER" },
  ring3:      { slot: "tool", title: "Ring 4",           phase: "TWIST_CIPHER" },
  signal:     { slot: "tool", title: "Signal lamp",      phase: "ACT_3_ESCAPE_MAP" },
  pencil:     { slot: "tool", title: "Route pencil",     phase: "ACT_3_ESCAPE_MAP" },
  provisions: { slot: "tool", title: "Provision scales", phase: "ACT_3_ESCAPE_MAP" }
} as const satisfies Record<string, { slot: Slot; title: string; phase: RoomPhase }>;

export type ItemId = keyof typeof TABLE_ITEMS;
export const ITEM_IDS = Object.freeze(Object.keys(TABLE_ITEMS) as ItemId[]);

export type Grant = { id: ItemId; gen: number };
export type TableItem = { owner: string | null; gen: number; workRev: number };
export type Transfer = {
  id: number;
  item: Grant;
  from: string;
  to: string;
  proposer: string;
  destSlotRev: number;
  expiresAtMs: number;
};

export interface TableState {
  /** Present only on a projection with active handoffs, for clock-independent countdowns. */
  projectedAtMs?: number;
  rulesVersion: "table-1";
  items: Record<ItemId, TableItem>;
  slots: Record<string, Record<Slot, number>>;
  transfers: Transfer[];
  nextTransfer: number;
  nextSlotRev: number;
}

export type TableAction =
  | { type: "TABLE_TAKE"; ref: Grant; destSlotRev: number; swap?: Grant }
  | { type: "TABLE_RETURN"; ref: Grant }
  | { type: "HOST_RECALL"; ref: Grant }
  | { type: "TABLE_ASK"; ref: Grant; destSlotRev: number }
  | { type: "TABLE_OFFER"; ref: Grant; to: string; destSlotRev: number }
  | { type: "TABLE_ACCEPT"; transferId: number }
  | { type: "TABLE_DECLINE"; transferId: number };

export function activeItems(game: Pick<RoomState, "phase" | "reports" | "escapeState">): ItemId[] {
  return ITEM_IDS.filter(id => {
    if (TABLE_ITEMS[id].phase !== game.phase) return false;
    switch (id) {
      case "gate":
      case "wax": return !game.reports?.[id];
      case "signal": return !game.escapeState.magiRerouted;
      case "pencil": return !game.escapeState.pathLocked;
      case "provisions": return !game.escapeState.giftSealLocked;
      default: return true;
    }
  });
}

export function grant(table: TableState, id: ItemId): Grant {
  return { id, gen: table.items[id].gen };
}

export function heldItem(table: TableState, playerId: string, slot: Slot): ItemId | undefined {
  return ITEM_IDS.find(id => TABLE_ITEMS[id].slot === slot && table.items[id].owner === playerId);
}

export function grantsFor(table: TableState, playerId: string): Grant[] {
  return ITEM_IDS.filter(id => table.items[id].owner === playerId).map(id => grant(table, id));
}

// Capture both versions when the player acts, before the network queue runs.
function request(table: TableState, to: string, id: ItemId) {
  return { ref: grant(table, id), destSlotRev: table.slots[to][TABLE_ITEMS[id].slot] };
}

export function takeItem(table: TableState, playerId: string, id: ItemId, swap?: Grant): TableAction {
  return { type: "TABLE_TAKE", ...request(table, playerId, id), ...(swap && { swap }) };
}

export function askItem(table: TableState, playerId: string, id: ItemId): TableAction {
  return { type: "TABLE_ASK", ...request(table, playerId, id) };
}

export function offerItem(table: TableState, to: string, id: ItemId): TableAction {
  return { type: "TABLE_OFFER", ...request(table, to, id), to };
}

export function returnItem(table: TableState, id: ItemId): TableAction {
  return { type: "TABLE_RETURN", ref: grant(table, id) };
}

export function recallItem(table: TableState, id: ItemId): TableAction {
  return { type: "HOST_RECALL", ref: grant(table, id) };
}
