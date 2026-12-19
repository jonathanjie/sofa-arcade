import {
  activeItems, heldItem, ITEM_IDS, TABLE_ITEMS,
  type Grant, type ItemId, type TableAction, type TableState, type Transfer
} from "./tableTypes";
import type { RoomState } from "./types";

const HANDOFF_MS = 20_000;
const seatId = /^p(?:[1-9]|1[0-6])$/;
const actionTypes = new Set<TableAction["type"]>([
  "TABLE_TAKE", "TABLE_RETURN", "HOST_RECALL", "TABLE_ASK",
  "TABLE_OFFER", "TABLE_ACCEPT", "TABLE_DECLINE"
]);

function check(ok: unknown): asserts ok {
  if (!ok) throw Object.assign(new Error("invalid_action"), { code: "invalid_action" });
}

function version(value: unknown) {
  check(typeof value === "number" && Number.isSafeInteger(value) && value >= 0);
  return value;
}

function itemId(value: unknown): value is ItemId {
  return typeof value === "string" && Object.hasOwn(TABLE_ITEMS, value);
}

function object(value: unknown): asserts value is Record<string, unknown> {
  check(value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype);
}

export function normalizeGrant(raw: unknown): Grant {
  object(raw);
  check(itemId(raw.id) && Object.keys(raw).length === 2);
  return { id: raw.id, gen: version(raw.gen) };
}

export function isTableActionType(type: unknown): type is TableAction["type"] {
  return actionTypes.has(type as TableAction["type"]);
}

// A discriminator for the adapter's normalized command union.
export function isTableAction(action: { type?: unknown }): action is TableAction {
  return isTableActionType(action.type);
}

export function normalizeTableAction(raw: unknown): TableAction {
  object(raw);
  const { type } = raw;
  check(isTableActionType(type));
  // The adapter validates the match and phase and owns the retry envelope.
  const finish = (action: TableAction) => {
    check(Object.keys(raw).every(k => k === "matchId" || k === "phaseId" || Object.hasOwn(action, k)));
    return action;
  };
  switch (type) {
    case "TABLE_TAKE": {
      const ref = normalizeGrant(raw.ref);
      const destSlotRev = version(raw.destSlotRev);
      if (!Object.hasOwn(raw, "swap")) return finish({ type, ref, destSlotRev });
      const swap = normalizeGrant(raw.swap);
      check(swap.id !== ref.id && TABLE_ITEMS[swap.id].slot === TABLE_ITEMS[ref.id].slot);
      return finish({ type, ref, destSlotRev, swap });
    }
    case "TABLE_RETURN":
    case "HOST_RECALL":
      return finish({ type, ref: normalizeGrant(raw.ref) });
    case "TABLE_ASK":
      return finish({ type, ref: normalizeGrant(raw.ref), destSlotRev: version(raw.destSlotRev) });
    case "TABLE_OFFER":
      check(typeof raw.to === "string" && seatId.test(raw.to));
      return finish({ type, ref: normalizeGrant(raw.ref), to: raw.to, destSlotRev: version(raw.destSlotRev) });
    case "TABLE_ACCEPT":
    case "TABLE_DECLINE": {
      const transferId = version(raw.transferId);
      check(transferId > 0);
      return finish({ type, transferId });
    }
  }
}

// Slot numbers never repeat, even when a new occupant sits down in an old seat.
function seat(table: TableState, playerId: string) {
  check(seatId.test(playerId));
  table.slots[playerId] = { clue: table.nextSlotRev++, tool: table.nextSlotRev++ };
}

export function createTable(playerIds: readonly string[] = []): TableState {
  const items = Object.fromEntries(ITEM_IDS.map(id => [id, { owner: null, gen: 0, workRev: 0 }]));
  const table: TableState = {
    rulesVersion: "table-1", items: items as TableState["items"], slots: {},
    nextSlotRev: 1, transfers: [], nextTransfer: 1
  };
  for (const playerId of playerIds) seat(table, playerId);
  return table;
}

export function joinTable(table: TableState, playerId: string) {
  if (Object.hasOwn(table.slots, playerId)) return table;
  const next = { ...table, slots: { ...table.slots } };
  seat(next, playerId);
  return next;
}

export function owns(table: TableState, actor: string, ref: Grant) {
  const item = table.items[ref.id];
  return item?.owner === actor && item.gen === ref.gen;
}

// Mutations below only run on a private draft. A failure discards the whole
// draft, including the outgoing item on an attempted swap.
function move(table: TableState, id: ItemId, to: string | null) {
  const item = table.items[id];
  const slot = TABLE_ITEMS[id].slot;
  if (item.owner) table.slots[item.owner][slot] = table.nextSlotRev++;
  if (to) table.slots[to][slot] = table.nextSlotRev++;
  item.owner = to;
  item.gen++;
}

function available(table: TableState, to: string, id: ItemId, revision: number) {
  const slot = TABLE_ITEMS[id].slot;
  return table.slots[to]?.[slot] === revision && !heldItem(table, to, slot);
}

function current(table: TableState, transfer: Transfer, now: number) {
  return transfer.expiresAtMs > now && Object.hasOwn(table.slots, transfer.from)
    && owns(table, transfer.from, transfer.item)
    && available(table, transfer.to, transfer.item.id, transfer.destSlotRev);
}

function prune(table: TableState, now: number) {
  table.transfers = table.transfers.filter(request => current(table, request, now));
  return table;
}

function unseat(table: TableState, playerId: string) {
  for (const id of ITEM_IDS) if (table.items[id].owner === playerId) move(table, id, null);
  delete table.slots[playerId];
}

export function leaveTable(table: TableState, playerId: string) {
  if (!Object.hasOwn(table.slots, playerId)) return table;
  const next = structuredClone(table);
  unseat(next, playerId);
  return prune(next, 0);
}

type TableGame = RoomState & { table?: TableState };

// A pause or story cancels consent without erasing work or returning items
// still in this chapter. Completed slips and escape instruments retire early.
export function reconcileTable(game: TableGame, clearTransfers = false, now = 0): TableState {
  check(game.table);
  const next = structuredClone(game.table);
  for (const playerId of Object.keys(next.slots)) {
    if (!Object.hasOwn(game.players, playerId)) unseat(next, playerId);
  }
  for (const playerId of Object.keys(game.players)) {
    if (!Object.hasOwn(next.slots, playerId)) seat(next, playerId);
  }
  const active = activeItems(game);
  for (const id of ITEM_IDS) if (next.items[id].owner && !active.includes(id)) move(next, id, null);
  if (clearTransfers || game.paused || game.storySlide) next.transfers = [];
  return prune(next, now);
}

type DueGrant = { id: string; gen: number; playerId?: string };

// The room service owns deadlines. An old timer cannot recall a newer grant.
export function expireGrants(table: TableState, refs: readonly DueGrant[], now = 0): TableState {
  const next = structuredClone(table);
  let changed = false;
  for (const { id, gen, playerId } of refs) {
    if (!itemId(id)) continue;
    const item = next.items[id];
    if (!item.owner || item.gen !== gen || (playerId !== undefined && playerId !== item.owner)) continue;
    move(next, id, null);
    changed = true;
  }
  prune(next, now);
  return changed || next.transfers.length !== table.transfers.length ? next : table;
}

export function projectTable(table: TableState, viewerId?: string, now = 0): TableState {
  const proposals = table.transfers.filter(request =>
    (request.from === viewerId || request.to === viewerId) && current(table, request, now)
  );
  return structuredClone({ ...table, transfers: proposals, ...(proposals.length ? { projectedAtMs: now } : {}) });
}

export function applyTableAction(game: TableGame, actor: string, action: TableAction, now: number): TableState {
  check(game.table && !game.paused && !game.storySlide && Number.isFinite(now));
  const active = activeItems(game);
  const next = prune(structuredClone(game.table), now);
  const seated = (player: string) => Object.hasOwn(game.players, player) && Object.hasOwn(next.slots, player);
  check(action.type === "HOST_RECALL" ? actor === "host" : seated(actor));

  if (action.type === "TABLE_ACCEPT" || action.type === "TABLE_DECLINE") {
    const request = next.transfers.find(entry => entry.id === action.transferId);
    check(request && active.includes(request.item.id) && seated(request.from) && seated(request.to));
    check(actor === request.from || actor === request.to);
    if (action.type === "TABLE_DECLINE") {
      next.transfers = next.transfers.filter(entry => entry !== request);
    } else {
      check(actor !== request.proposer);
      move(next, request.item.id, request.to);
    }
    return prune(next, now);
  }

  const { id, gen } = action.ref;
  const item = next.items[id];
  check(active.includes(id) && gen === item.gen);
  switch (action.type) {
    case "TABLE_TAKE": {
      const slot = TABLE_ITEMS[id].slot;
      check(item.owner === null && next.slots[actor][slot] === action.destSlotRev);
      const outgoing = heldItem(next, actor, slot);
      check(outgoing === action.swap?.id);
      if (action.swap) {
        check(owns(next, actor, action.swap));
        move(next, action.swap.id, null);
      }
      move(next, id, actor);
      break;
    }
    case "TABLE_RETURN":
    case "HOST_RECALL":
      check(item.owner && (actor === "host" || item.owner === actor));
      move(next, id, null);
      break;
    case "TABLE_ASK":
    case "TABLE_OFFER": {
      const to = action.type === "TABLE_ASK" ? actor : action.to;
      check(item.owner && seated(item.owner) && item.owner !== to && seated(to));
      check(action.type === "TABLE_ASK" || item.owner === actor);
      check(available(next, to, id, action.destSlotRev));
      check(!next.transfers.some(entry => entry.proposer === actor));
      next.transfers.push({
        id: next.nextTransfer++, item: { id, gen }, from: item.owner, to, proposer: actor,
        destSlotRev: action.destSlotRev, expiresAtMs: now + HANDOFF_MS
      });
      break;
    }
  }
  return prune(next, now);
}
