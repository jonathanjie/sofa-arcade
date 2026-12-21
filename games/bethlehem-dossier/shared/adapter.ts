import { normalizeDispatch, recordDispatch, startDispatch, type DispatchAction } from "./dispatchWork";
import { normalizeRoad, recordRoad, isRoadId, canCarry } from "./roadWork";
import { canReadHint, guidance, isHintStage } from "./guidance";
import { materialFor } from "./projection";
import { createInitialState, reduceRoomMessage } from "./gameEngine";
import { ACT1_DISPATCHES, assignedSlip, CARAVAN_CHESTS, ESCAPE_NODES, MAGI_ROADS, decodeWithDials } from "./puzzleData";
import { cipherFor, nextWatch } from "./casebook";
import type { ClientMessage, HostAction, RoomState, TrayId, Slip, RecordId } from "./types";

import {
  createTable, joinTable, applyTableAction, projectTable, normalizeTableAction, normalizeGrant,
  isTableAction, isTableActionType, reconcileTable, expireGrants
} from "./table";
import { ITEM_IDS, type Grant, type ItemId } from "./tableTypes";
import { hintSources, NOTE_LABELS, requiredItems, type NoteId } from "./tableWork";
import { hasHands, normalizeReading, isWork, projectWork, recordedReading, recordWork } from "./tableEvidence";

const playerIds = Object.freeze(Array.from({ length: 16 }, (_, index) => "p" + (index + 1)));
const classicLimit = 6;
type Viewer = { role: string; playerId?: string };
type Presence = Record<string, { connected: boolean }>;
type State = {
  matchId: string;
  phaseId: string;
  phase: "lobby" | "playing" | "finished";
  game: RoomState;
  attempts: Partial<Record<Slip | TrayId | RecordId | "cipher" | "magi" | "seal" | "route", { count: number; until: number }>>;
};

// The room service alone can issue seats and identify the actor.
type Command = Exclude<ClientMessage, { type: "JOIN_ROOM" }>;
type Payload<T> = T extends Command ? Omit<T, "playerId"> : never;
type Action = Payload<Command> & { matchId: string; phaseId: string; hands?: Grant[] };

function check(valid: unknown, code = "invalid_action"): asserts valid {
  if (!valid) throw Object.assign(new Error(code), { code });
}

function nameOf(value: unknown) {
  check(typeof value === "string" && value.length <= 96);
  const name = value.normalize("NFC").replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, "").trim();
  check(name && [...name].length <= 24);
  return name;
}

function integer(value: unknown, min: number, max: number) {
  check(typeof value === "number" && Number.isInteger(value) && value >= min && value <= max);
  return value;
}

function text(value: unknown, max: number) {
  check(typeof value === "string" && value.length <= max && value.trim());
  return value.trim().toUpperCase();
}

function tray(value: unknown) {
  check(value === "A" || value === "B" || value === "C" || value === "D");
  return value;
}

function chestId(value: unknown) {
  const id = text(value, 12);
  check(CARAVAN_CHESTS.some(chest => chest.id === id));
  return id;
}

const hostActions: readonly HostAction[] = [
  "GUIDED", "ESCAPE_ROOM", "MASTER_DETECTIVE", "TOGGLE_TABLE", "NEXT_WATCH", "START_GAME", "TOGGLE_PAUSE", "ADJUST_TIMER_PLUS5", "ADJUST_TIMER_MINUS5",
  "COURIER_BURST_IN", "TOGGLE_FOG", "ADVANCE_PHASE", "RESET_ROOM", "STORY_NEXT",
  "STORY_PREV", "STORY_DISMISS", "REPLAY_STORY", "DEBRIEF_NEXT", "DEBRIEF_PREV"
];

function normalizeAction(raw: Record<string, unknown>): Action {
  check(raw && Object.getPrototypeOf(raw) === Object.prototype);
  const { type, matchId, phaseId } = raw;
  check(typeof matchId === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(matchId));
  check(typeof phaseId === "string" && /^d[0-9]{1,12}$/.test(phaseId));
  // Build in a fixed order so equivalent encodings have one retry identity.
  const finish = (command: Payload<Command>): Action => {
    let hands: Grant[] | undefined;
    if (Object.hasOwn(raw, "hands")) {
      check(Array.isArray(raw.hands) && raw.hands.length > 0 && raw.hands.length <= 2);
      hands = raw.hands.map(normalizeGrant);
      if (command.type === "LOG_HINT_USED") {
        check(hands.length === 1 && hintSources(command.stage).includes(hands[0].id));
      } else {
        const required = requiredItems(command, hands);
        check(hands.length === required.length && hands.every((ref, i) => ref.id === required[i]));
      }
    }
    const action = { matchId, phaseId, ...command, ...(hands && { hands }) };
    check(Object.keys(raw).every(key => Object.hasOwn(action, key)));
    return action;
  };
  if (isTableActionType(type)) return finish(normalizeTableAction(raw));
  switch (type) {
    case "DISPATCH_REPAIR":
    case "DISPATCH_CHECK":
    case "DISPATCH_ACCUSE": return finish(normalizeDispatch(raw));
    case "ROAD_PIN": return finish(normalizeRoad(raw));
    case "TABLE_READING":
    case "TABLE_CENSUS":
    case "TABLE_REGISTER":
    case "TABLE_FLASH": return finish(normalizeReading(raw));
    case "TABLE_NOTE":
      check(typeof raw.note === "string" && Object.hasOwn(NOTE_LABELS, raw.note));
      return finish({ type, note: raw.note as NoteId });
    case "TABLE_LIGHT":
      check(raw.mark === "customs" || raw.mark === "lodging");
      return finish({ type, mark: raw.mark });
    case "TABLE_RATE": return finish({ type, rate: integer(raw.rate, 1, 12) });
    case "TABLE_HOUR": return finish({ type, hour: integer(raw.hour, 1, 12) });
    case "TABLE_WEIGH": return finish({ type, chest: chestId(raw.chest), weight: integer(raw.weight, 1, 100) });
    case "TABLE_SHARE_WEIGHT": return finish({ type, chest: chestId(raw.chest) });
    case "TABLE_APPEAL": {
      const release = chestId(raw.release), detain = chestId(raw.detain);
      check(release !== detain);
      return finish({ type, release, detain });
    }
    case "HOST_COMMAND":
      check(hostActions.includes(raw.action as HostAction));
      return finish({ type, action: raw.action as HostAction });
    case "HOST_KICK_PLAYER":
      check(typeof raw.targetPlayerId === "string" && playerIds.includes(raw.targetPlayerId));
      return finish({ type, targetPlayerId: raw.targetPlayerId,
        ...(raw.targetJoinedAt !== undefined && { targetJoinedAt: integer(raw.targetJoinedAt, 0, Number.MAX_SAFE_INTEGER) }) });
    case "LEAVE_CASE": return finish({ type });
    case "RENAME_PLAYER":
      return finish({ type, name: nameOf(raw.name) });
    case "CLAIM_TRAY":
    case "RELEASE_TRAY":
      return finish({ type, tray: tray(raw.tray) });
    case "PROJECT_BEARING":
      return finish({ type, bearingDeg: integer(raw.bearingDeg, 0, 359) });
    case "SET_ASTROLABE_ROTATION":
      return finish({ type, rotationDeg: integer(raw.rotationDeg, 0, 359) });
    case "STEP_ASTROLABE":
      check(raw.step === -1 || raw.step === 1);
      return finish({ type, step: raw.step });
    case "TURN_RING": {
      check(raw.step === -1 || raw.step === 1);
      return finish({ type, ring: integer(raw.ring, 0, 3), step: raw.step });
    }
    case "PREVIEW_ESCAPE_PATH":
    case "SUBMIT_ESCAPE_PATH": {
      const nodes = raw.pathNodes;
      check(Array.isArray(nodes) && nodes.length <= 5 && nodes[0] === "N0");
      for (let i = 1; i < nodes.length; i++) {
        check(ESCAPE_NODES.find(n => n.id === nodes[i - 1])?.next.includes(nodes[i]));
      }
      if (type === "PREVIEW_ESCAPE_PATH") return finish({ type, pathNodes: [...nodes] });
      const { escort, letter } = raw;
      if (Object.hasOwn(raw, "escort")) check(escort === "shelter" || escort === "cache");
      if (Object.hasOwn(raw, "letter")) check(isRoadId(letter));
      return finish({ type, pathNodes: [...nodes],
        ...(escort === "shelter" || escort === "cache" ? { escort } : {}),
        ...(isRoadId(letter) && { letter }) });
    }
    case "SUBMIT_ACT1": {
      check(raw.slip === "gate" || raw.slip === "wax");
      check(Array.isArray(raw.dispatchIds) && raw.dispatchIds.length === 2);
      const ids = raw.dispatchIds.map(id => text(id, 16)).sort();
      check(ids[0] !== ids[1] && ids.every(id => ACT1_DISPATCHES.some(d => d.id === id)));
      return finish({ type, slip: raw.slip, dispatchIds: [ids[0], ids[1]] });
    }
    case "RESTORE_RECORD": {
      check(raw.record === "shelter" || raw.record === "cache");
      const answer = text(raw.answer, 12);
      check(raw.record === "shelter" ? /^[PRJD]{5}$/.test(answer) : /^[1-6]{6}$/.test(answer));
      return finish({ type, record: raw.record, answer });
    }
    case "PIN_FINDING": {
      const code = text(raw.code, 16);
      check(/^(?:[A-Z]|CAVE)-\d{2}$/.test(code));
      return finish({ type, tray: tray(raw.tray), code, evidence: integer(raw.evidence, 0, 359) });
    }
    case "SUBMIT_TWIST":
      return finish({ type, phrase: text(raw.phrase, 64) });
    case "SUBMIT_MAGI": {
      const road = text(raw.road, 12), signal = text(raw.signal, 16);
      check(MAGI_ROADS.some(r => r.code === road) && /^(WHITE|AMBER|VIOLET)-\d{1,2}$/.test(signal));
      return finish({ type, road, signal });
    }
    case "SUBMIT_GIFT_SEAL":
      return finish({ type, gold: integer(raw.gold, 0, 9999), frankincense: integer(raw.frankincense, 0, 9999),
        myrrh: integer(raw.myrrh, 0, 9999) });
    case "LOG_HINT_USED": {
      const stage = text(raw.stage, 12);
      check(isHintStage(stage));
      return finish({ type, stage, tier: integer(raw.tier, 1, 3) as 1 | 2 | 3 });
    }
    default: throw new Error("Unknown dossier action");
  }
}

function create({ roomCode, matchId }: { roomCode: string; matchId: string }): State {
  return { matchId, phaseId: "d0", phase: "lobby", game: createInitialState(roomCode), attempts: {} };
}

function hasPlayer(state: State, id: string) {
  return playerIds.includes(id) && Object.hasOwn(state.game.players, id);
}

function seatLimit(state: State) {
  return state.game.table ? playerIds.length : classicLimit;
}

function join(state: State, playerId: string, name: string, now: number): State {
  check(playerIds.slice(0, seatLimit(state)).includes(playerId));
  const result = reduceRoomMessage(state.game, { type: "JOIN_ROOM", role: "player", playerId, name: nameOf(name) }, now);
  const game = result.state;
  if (game.table) game.table = joinTable(game.table, playerId);
  return { ...state, game };
}

function project(state: State, viewer: Viewer, presence?: Presence) {
  if (viewer.role !== "host" && !(viewer.role === "player" && hasPlayer(state, viewer.playerId ?? ""))) return {};
  // Attempts and feedback are server-only. Give each clerk a private copy.
  const game = structuredClone(state.game);
  const playerId = viewer.role === "player" ? viewer.playerId : undefined;
  game.material = structuredClone(materialFor(game, playerId));
  delete game.hintReads;
  delete game.openedHints;
  if (game.table) {
    game.tableWork = projectWork(game, playerId);
    game.table = projectTable(game.table, playerId, Date.now());
  }
  for (const player of Object.values(game.players)) {
    player.connected = presence?.[player.id]?.connected ?? player.connected;
  }
  return { matchId: state.matchId, phaseId: state.phaseId, game };
}

function hostCommand(game: RoomState, action: HostAction): HostAction {
  switch (action) {
    case "TOGGLE_TABLE":
      check(game.phase === "LOBBY" && (!game.table || Object.keys(game.players).every(id => playerIds.indexOf(id) < classicLimit)));
      break;
    case "GUIDED":
    case "ESCAPE_ROOM":
    case "MASTER_DETECTIVE":
    case "NEXT_WATCH":
      check(game.phase === "LOBBY");
      break;
    case "START_GAME":
      check(game.phase === "LOBBY" && Object.keys(game.players).length >= (game.table ? 1 : 2));
      break;
    case "RESET_ROOM": break;
    case "STORY_NEXT":
    case "STORY_PREV":
    case "STORY_DISMISS":
      check(game.storySlide);
      break;
    case "REPLAY_STORY":
      check(!game.storySlide && game.phase !== "LOBBY");
      break;
    case "DEBRIEF_NEXT":
    case "DEBRIEF_PREV":
      check(!game.storySlide && game.phase === "DEBRIEF_HISTORICITY");
      break;
    case "COURIER_BURST_IN":
      check(game.phase === "ACT_2_DOSSIER");
      break;
    case "TOGGLE_FOG":
      check(game.phase === "ACT_3_ESCAPE_MAP");
      break;
    case "ADVANCE_PHASE":
      // A forced jump still needs the four findings to make the cipher playable.
      if (game.phase === "ACT_2_DOSSIER") return "COURIER_BURST_IN";
      // fall through
    default:
      check(game.phase !== "LOBBY" && game.phase !== "DEBRIEF_HISTORICITY");
  }
  return action;
}

function isDispatch(command: { type: string }): command is DispatchAction {
  return command.type === "DISPATCH_REPAIR" || command.type === "DISPATCH_CHECK" || command.type === "DISPATCH_ACCUSE";
}

function authorize(state: State, actor: string, action: Action): Command {
  const game = state.game;
  if (action.type === "HOST_COMMAND") {
    check(actor === "host");
    return { type: action.type, action: hostCommand(game, action.action) };
  }
  if (action.type === "HOST_KICK_PLAYER") {
    check(actor === "host" && hasPlayer(state, action.targetPlayerId));
    check(action.targetJoinedAt === undefined || game.players[action.targetPlayerId].joinedAt === action.targetJoinedAt);
    return action;
  }
  if (isTableAction(action)) {
    check(game.table && (action.type === "HOST_RECALL" ? actor === "host" : hasPlayer(state, actor)));
    check(!game.paused && !game.storySlide);
    return action;
  }
  check(hasPlayer(state, actor));
  if (action.type === "LEAVE_CASE") return { type: "HOST_KICK_PLAYER", targetPlayerId: actor };
  check(hasHands(game, actor, action));
  if (action.type !== "RENAME_PLAYER") check(!game.paused && !game.storySlide);
  if (isDispatch(action) || action.type === "ROAD_PIN") {
    check(game.table);
    return action;
  }
  if (isWork(action)) {
    check(game.table && (game.phase === "ACT_2_DOSSIER"
      || (action.type === "TABLE_APPEAL" && game.phase === "TWIST_CIPHER")));
    return action;
  }
  const escape = game.escapeState;
  switch (action.type) {
    case "RENAME_PLAYER": break;
    case "SUBMIT_ACT1": {
      check(game.phase === "ACT_1_ONBOARDING" && !game.reports?.[action.slip]);
      const assigned = assignedSlip(game, game.players[actor]);
      check(game.table || action.slip === assigned || Object.keys(game.players).length === 1);
      break;
    }
    case "RESTORE_RECORD":
      check(["ACT_2_DOSSIER", "TWIST_CIPHER", "ACT_3_ESCAPE_MAP"].includes(game.phase)
        && !game.archive?.[action.record]);
      break;
    case "CLAIM_TRAY":
      check(!game.table && !game.pinnedFindings[action.tray]);
      check(game.phase === "ACT_2_DOSSIER");
      break;
    case "LOG_HINT_USED":
      check(canReadHint(game, actor, action.stage));
      break;
    case "RELEASE_TRAY":
      check(!game.table && game.phase === "ACT_2_DOSSIER" && game.trayOwners[action.tray] === actor);
      break;
    case "PIN_FINDING":
      check(game.phase === "ACT_2_DOSSIER" && !game.pinnedFindings[action.tray]);
      check(game.table ? recordedReading(game, action) : game.trayOwners[action.tray] === actor);
      break;
    case "PROJECT_BEARING":
    case "SET_ASTROLABE_ROTATION":
    case "STEP_ASTROLABE":
      check(game.phase === "ACT_2_DOSSIER" && !game.pinnedFindings.B && (game.table || game.trayOwners.B === actor));
      break;
    case "TURN_RING":
    case "SUBMIT_TWIST":
      check(game.phase === "TWIST_CIPHER");
      if (action.type === "SUBMIT_TWIST") {
        check(action.phrase === decodeWithDials(cipherFor(game).ciphertext, game.cipherDials));
      }
      break;
    case "SUBMIT_MAGI":
      check(game.phase === "ACT_3_ESCAPE_MAP" && !escape.magiRerouted);
      break;
    case "SUBMIT_ESCAPE_PATH":
    case "PREVIEW_ESCAPE_PATH":
      check(game.phase === "ACT_3_ESCAPE_MAP" && !escape.pathLocked);
      if (action.type === "SUBMIT_ESCAPE_PATH") {
        if (action.escort) check(game.archive?.[action.escort]);
        if (action.letter) check(game.table && canCarry(game, action.pathNodes, action.letter));
        // Queued actions can receive a new room revision just before delivery.
        // A direct submission may complete the preview, never replace a leg.
        check((escape.previewPathNodes ?? []).every((node, index) => node === action.pathNodes[index]));
      }
      break;
    case "SUBMIT_GIFT_SEAL":
      check(game.phase === "ACT_3_ESCAPE_MAP" && !escape.giftSealLocked);
      break;
  }
  return { ...action, playerId: actor };
}

function canRebaseAction(state: State, actor: string, action: Action) {
  if (action.matchId !== state.matchId || action.phaseId !== state.phaseId || !hasPlayer(state, actor)) return false;
  if (action.type === "LEAVE_CASE") return true;
  if (state.game.table) {
    // Check the item and both hands on a draft. Only apply uses the authoritative clock.
    if (isTableAction(action)) {
      try { applyTableAction(state.game, actor, action, 0); return true; }
      catch { return false; }
    }
    if (!hasHands(state.game, actor, action)) return false;
    const work = state.game.tableWork;
    if (action.type === "TABLE_APPEAL") return !work?.appeal;
    if (action.type === "TABLE_REGISTER") return !work?.register;
    if (action.type === "TABLE_CENSUS") return !work?.census;
    if (action.type === "TABLE_FLASH") return !work?.flash;
    if (isDispatch(action) || action.type === "ROAD_PIN" || isWork(action) || action.type === "PREVIEW_ESCAPE_PATH") return true;
  }
  // Independent desk submissions can race. Never overwrite a new owner, a
  // newer path preview or locked submission. Relative ring turns commute.
  if (action.type === "CLAIM_TRAY") return state.game.trayOwners[action.tray] === null;
  if (action.type === "SUBMIT_ESCAPE_PATH") {
    const { pathLocked, previewPathNodes } = state.game.escapeState;
    return !pathLocked && previewPathNodes?.length === action.pathNodes.length
      && previewPathNodes.every((node, index) => node === action.pathNodes[index]);
  }
  return ["RESTORE_RECORD", "TURN_RING", "STEP_ASTROLABE", "PIN_FINDING", "RELEASE_TRAY", "LOG_HINT_USED", "SUBMIT_ACT1", "SUBMIT_MAGI",
    "SUBMIT_GIFT_SEAL", "SET_ASTROLABE_ROTATION", "PROJECT_BEARING"].includes(action.type);
}

function isHostAction(action: Action) {
  return action.type === "HOST_COMMAND" || action.type === "HOST_KICK_PLAYER" || action.type === "HOST_RECALL";
}

function resetsMatch(action: Action) {
  return action.type === "HOST_COMMAND" && action.action === "RESET_ROOM";
}

function toggleTable(game: RoomState): RoomState {
  const next = { ...game };
  if (game.table) {
    delete next.table;
    delete next.tableWork;
  } else {
    next.table = createTable(Object.keys(game.players));
    next.tableWork = { measured: {}, notes: {} };
  }
  return next;
}

function apply(state: State, actor: string, action: Action, { now, matchId }: { now: number; matchId?: string }) {
  check(action.matchId === state.matchId, "stale_match");
  check(action.phaseId === state.phaseId, "stale_phase");
  const message = authorize(state, actor, action);
  // Reset here so a new match and its active seats are always committed together.
  if (resetsMatch(action)) {
    check(matchId && matchId !== state.matchId);
    const fresh = create({ roomCode: state.game.roomCode, matchId });
    fresh.game.guidance = guidance(state.game);
    fresh.game.players = structuredClone(state.game.players);
    fresh.game.escapeState.watch = nextWatch(state.game.escapeState.watch);
    if (state.game.table) fresh.game = toggleTable(fresh.game);
    return { state: fresh };
  }
  if (isTableAction(message)) {
    const table = applyTableAction(state.game, actor, message, now);
    return { state: { ...state, game: { ...state.game, table } } };
  }
  if (isDispatch(message) || message.type === "ROAD_PIN" || isWork(message)) {
    const { state: game, feedback } = isDispatch(message) ? recordDispatch(state.game, actor, message)
      : message.type === "ROAD_PIN" ? recordRoad(state.game, actor, message)
      : recordWork(state.game, actor, message);
    return { state: game === state.game ? state : { ...state, game }, feedback };
  }
  // Preserve the desk's three-strike cooldown with the match, including on
  // host restart. The room service deduplicates retries before this transition.
  const key = message.type === "SUBMIT_ACT1" ? message.slip
    : message.type === "PIN_FINDING" ? message.tray
    : message.type === "RESTORE_RECORD" ? message.record
    : message.type === "SUBMIT_TWIST" ? "cipher"
    : message.type === "SUBMIT_MAGI" ? "magi"
    : message.type === "SUBMIT_GIFT_SEAL" ? "seal"
    : message.type === "SUBMIT_ESCAPE_PATH" ? "route" : null;
  const attempts = { ...state.attempts };
  const prior = key ? attempts[key] : undefined;
  if (prior && prior.until > now) {
    return { state, feedback: { playerId: actor, ok: false, message: `Review this clue for ${Math.ceil((prior.until - now) / 1000)}s before trying again.`, cooldownMs: prior.until - now } };
  }
  const toggle = message.type === "HOST_COMMAND" && message.action === "TOGGLE_TABLE";
  const result = reduceRoomMessage(state.game, message, now);
  const feedback = result.feedback;
  let game = toggle ? toggleTable(state.game) : result.state;
  if (game.table && message.type === "HOST_COMMAND" && message.action === "START_GAME") {
    game = { ...game, dispatchWork: startDispatch(game), damagedRoll: game.guidance === "MASTER_DETECTIVE" || Object.keys(game.players).length >= 4 };
  }
  // Seal the chosen letter in the same transaction as the accepted route.
  if (message.type === "SUBMIT_ESCAPE_PATH" && message.letter && game.escapeState.pathLocked) {
    game = { ...game, roadWork: { ...game.roadWork, letter: message.letter } };
  }
  if (key && feedback && !feedback.ok) {
    const count = (prior?.count ?? 0) + 1;
    if (count === 3) {
      feedback.cooldownMs = 15_000;
      feedback.message += " Take 15 seconds to compare notes.";
    }
    attempts[key] = count === 3 ? { count: 0, until: now + 15_000 } : { count, until: 0 };
  }
  const phase = game.phase === "LOBBY" ? "lobby" : game.phase === "DEBRIEF_HISTORICITY" ? "finished" : "playing";
  const boundary = toggle || game.guidance !== state.game.guidance || game.escapeState.watch !== state.game.escapeState.watch
    || game.phase !== state.game.phase || game.paused !== state.game.paused || game.storySlide !== state.game.storySlide;
  if (game.table) game = { ...game, table: reconcileTable(game, boundary, now) };
  const phaseId = boundary ? `d${Number(state.phaseId.slice(1)) + 1}` : state.phaseId;
  const next: State = { matchId: state.matchId, phaseId, phase, game, attempts };
  return { state: next, feedback };
}

function leases({ game }: State) {
  const table = game.table;
  if (!table) return null;
  const grants = ITEM_IDS.flatMap(id => {
    const { owner, gen } = table.items[id];
    return owner ? [{ id, gen, playerId: owner }] : [];
  });
  return { suspended: game.paused || !!game.storySlide, grants };
}

function expireLeases(state: State, grants: Array<{ id: ItemId; gen: number; playerId: string }>, now: number) {
  if (!state.game.table || state.game.paused || state.game.storySlide) return state;
  const table = expireGrants(state.game.table, grants, now);
  if (table === state.game.table) return state;
  return { ...state, game: { ...state.game, table } };
}

export const bethlehemEngine = Object.freeze({
  seatLimit, leases, expireLeases,
  group: true, playerIds, create, join, hasPlayer, project, normalizeAction, canRebaseAction, isHostAction, resetsMatch, apply,
  actionKey: (action: Action) => JSON.stringify(action)
});
