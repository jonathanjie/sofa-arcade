import { createInitialState, reduceRoomMessage } from "./gameEngine";
import { ACT1_DISPATCHES, assignedSlip, ESCAPE_NODES, MAGI_ROADS, decodeWithDials } from "./puzzleData";
import { cipherFor, nextWatch } from "./casebook";
import type { ClientMessage, HostAction, RoomState, TrayId, Slip, RecordId } from "./types";

const playerIds = Object.freeze(["p1", "p2", "p3", "p4", "p5", "p6"]);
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
type Action = Payload<Command> & { matchId: string; phaseId: string };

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

const hostActions: readonly HostAction[] = [
  "NEXT_WATCH", "START_GAME", "TOGGLE_PAUSE", "ADJUST_TIMER_PLUS5", "ADJUST_TIMER_MINUS5",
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
    const action = { matchId, phaseId, ...command };
    check(Object.keys(raw).every(key => Object.hasOwn(action, key)));
    return action;
  };
  switch (type) {
    case "HOST_COMMAND":
      check(hostActions.includes(raw.action as HostAction));
      return finish({ type, action: raw.action as HostAction });
    case "HOST_KICK_PLAYER":
      check(typeof raw.targetPlayerId === "string" && playerIds.includes(raw.targetPlayerId));
      return finish({ type, targetPlayerId: raw.targetPlayerId });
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
      if (Object.hasOwn(raw, "escort")) {
        check(type === "SUBMIT_ESCAPE_PATH" && (raw.escort === "shelter" || raw.escort === "cache"));
        return finish({ type, pathNodes: [...nodes], escort: raw.escort });
      }
      return finish({ type, pathNodes: [...nodes] });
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
      const stage = text(raw.stage, 8);
      check(/^TRAY_[A-D]$/.test(stage));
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

function join(state: State, playerId: string, name: string, now: number): State {
  check(playerIds.includes(playerId));
  const result = reduceRoomMessage(state.game, { type: "JOIN_ROOM", role: "player", playerId, name: nameOf(name) }, now);
  return { ...state, game: result.state };
}

function project(state: State, viewer: Viewer, presence?: Presence) {
  if (viewer.role !== "host" && !(viewer.role === "player" && hasPlayer(state, viewer.playerId ?? ""))) return {};
  // All seated analysts share the case. Attempts and feedback are server-only.
  const game = structuredClone(state.game);
  for (const player of Object.values(game.players)) {
    player.connected = presence?.[player.id]?.connected ?? player.connected;
  }
  return { matchId: state.matchId, phaseId: state.phaseId, game };
}

function hostCommand(game: RoomState, action: HostAction): HostAction {
  switch (action) {
    case "NEXT_WATCH":
      check(game.phase === "LOBBY");
      break;
    case "START_GAME":
      check(game.phase === "LOBBY" && Object.keys(game.players).length >= 2);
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

function authorize(state: State, actor: string, action: Action): Command {
  const game = state.game;
  if (action.type === "HOST_COMMAND") {
    check(actor === "host");
    return { type: action.type, action: hostCommand(game, action.action) };
  }
  if (action.type === "HOST_KICK_PLAYER") {
    check(actor === "host" && hasPlayer(state, action.targetPlayerId));
    return action;
  }
  check(hasPlayer(state, actor));
  if (action.type !== "RENAME_PLAYER") check(!game.paused && !game.storySlide);
  const escape = game.escapeState;
  switch (action.type) {
    case "RENAME_PLAYER": break;
    case "SUBMIT_ACT1": {
      check(game.phase === "ACT_1_ONBOARDING" && !game.reports?.[action.slip]);
      const assigned = assignedSlip(game, game.players[actor]);
      check(action.slip === assigned || Object.keys(game.players).length === 1);
      break;
    }
    case "RESTORE_RECORD":
      check(["ACT_2_DOSSIER", "TWIST_CIPHER", "ACT_3_ESCAPE_MAP"].includes(game.phase)
        && !game.archive?.[action.record]);
      break;
    case "CLAIM_TRAY":
      check(!game.pinnedFindings[action.tray]);
      check(game.phase === "ACT_2_DOSSIER");
      break;
    case "LOG_HINT_USED":
      check(game.phase === "ACT_2_DOSSIER");
      break;
    case "RELEASE_TRAY":
    case "PIN_FINDING":
      check(game.phase === "ACT_2_DOSSIER" && game.trayOwners[action.tray] === actor);
      if (action.type === "PIN_FINDING") check(!game.pinnedFindings[action.tray]);
      break;
    case "PROJECT_BEARING":
    case "SET_ASTROLABE_ROTATION":
    case "STEP_ASTROLABE":
      check(game.phase === "ACT_2_DOSSIER" && !game.pinnedFindings.B && game.trayOwners.B === actor);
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
  return action.type === "HOST_COMMAND" || action.type === "HOST_KICK_PLAYER";
}

function resetsMatch(action: Action) {
  return action.type === "HOST_COMMAND" && action.action === "RESET_ROOM";
}

function apply(state: State, actor: string, action: Action, { now, matchId }: { now: number; matchId?: string }) {
  check(action.matchId === state.matchId, "stale_match");
  check(action.phaseId === state.phaseId, "stale_phase");
  const message = authorize(state, actor, action);
  // Reset here so a new match and its active seats are always committed together.
  if (resetsMatch(action)) {
    check(matchId && matchId !== state.matchId);
    const fresh = create({ roomCode: state.game.roomCode, matchId });
    fresh.game.players = structuredClone(state.game.players);
    fresh.game.escapeState.watch = nextWatch(state.game.escapeState.watch);
    return { state: fresh };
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
  const { state: game, feedback } = reduceRoomMessage(state.game, message, now);
  if (key && feedback && !feedback.ok) {
    const count = (prior?.count ?? 0) + 1;
    if (count === 3) {
      feedback.cooldownMs = 15_000;
      feedback.message += " Take 15 seconds to compare notes.";
    }
    attempts[key] = count === 3 ? { count: 0, until: now + 15_000 } : { count, until: 0 };
  }
  const phase = game.phase === "LOBBY" ? "lobby" : game.phase === "DEBRIEF_HISTORICITY" ? "finished" : "playing";
  const boundary = game.escapeState.watch !== state.game.escapeState.watch
    || game.phase !== state.game.phase || game.paused !== state.game.paused || game.storySlide !== state.game.storySlide;
  const phaseId = boundary ? `d${Number(state.phaseId.slice(1)) + 1}` : state.phaseId;
  const next: State = { matchId: state.matchId, phaseId, phase, game, attempts };
  return { state: next, feedback };
}

export const bethlehemEngine = Object.freeze({
  group: true, playerIds, create, join, hasPlayer, project, normalizeAction, canRebaseAction, isHostAction, resetsMatch, apply,
  actionKey: (action: Action) => JSON.stringify(action)
});
