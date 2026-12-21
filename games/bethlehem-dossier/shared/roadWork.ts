import { guided } from "./guidance";
import { evidenceFor } from "./casebook";
import type { ReduceResult } from "./gameEngine";
import { escortFor, patrolNodes } from "./patrols";
import { LEADS, POST, ROADS, onDuty, roadAt, roadChoices, type RoadId, type RoadLead } from "./roadRoster";
import type { RoomState } from "./types";

export type { RoadId } from "./roadRoster";

export type RoadAction = { type: "ROAD_PIN"; road: RoadId; lead: RoadLead; choice: string };
export type Draft = Partial<Record<RoadLead, { value: string; by: string }>>;
export interface RoadWork {
  drafts?: Partial<Record<RoadId, Draft>>;
  /** Committed atomically with the first accepted route. */
  letter?: RoadId;
}

function invalid(): never {
  throw Object.assign(new Error("invalid_action"), { code: "invalid_action" });
}

export function isRoadId(id: unknown): id is RoadId {
  return ROADS.some(road => road === id);
}

export function normalizeRoad(raw: Record<string, unknown>): RoadAction {
  const { type, road, choice } = raw;
  const lead = LEADS.find(id => id === raw.lead);
  if (type !== "ROAD_PIN" || !isRoadId(road) || !lead || typeof choice !== "string" ||
      !roadChoices(road, lead).includes(choice)) invalid();
  return { type, road, lead, choice };
}

export function roadReading(game: RoomState, road: RoadId, lead: RoadLead) {
  const { watch } = game.escapeState;
  const { stops, leg } = POST[road];
  const departure = evidenceFor(game).arrival;
  switch (lead) {
    case "trail": return stops.join("-");
    case "recipient": return onDuty(road).find(entry => entry.hour === departure + leg)!.name;
    case "guide": return escortFor(["N0", "N3", ...stops, "N9"], watch) ?? "alone";
    case "patrol": {
      const guards = patrolNodes(watch, departure).filter(node =>
        stops.some(stop => node.id === stop) && node.patrolledHoras.includes(node.hora));
      return guards.length > 1 ? "both" : guards[0]?.id ?? "clear";
    }
  }
}

const corrections = {
  trail: "Match both landmarks in the runner’s account, in order.",
  recipient: "Start at the hour in Ledger C. Count one hour for each leg to the post.",
  patrol: "Compare the hour you reach each stop with its patrol hour. Count both stops.",
  guide: "A guide must pass through both stops in order. Check the two schedules."
};

export function recordRoad(game: RoomState, actor: string, action: RoadAction): ReduceResult {
  if (!game.table || game.escapeState.pathLocked ||
      (game.phase !== "TWIST_CIPHER" && game.phase !== "ACT_3_ESCAPE_MAP")) invalid();
  const { road, lead, choice } = action;
  const drafts = game.roadWork?.drafts;
  const draft = drafts?.[road];
  if (draft?.[lead]) return { state: game }; // A faster reader already signed this line.
  const value = roadReading(game, road, lead);
  if (choice !== value) {
    return { state: game, feedback: { playerId: actor, ok: false, message: guided(game) ? corrections[lead] : "The runner’s account disagrees with this entry." } };
  }
  const updated = { ...draft, [lead]: { value, by: game.players[actor].name } };
  return { state: { ...game, roadWork: { drafts: { ...drafts, [road]: updated } } } };
}

// A proposal needs an address and a recipient. A patrol or escort note
// helps choose a road but can never grant a pass or bypass checkRoute.
export function canCarry(game: RoomState, path: string[], road: RoadId) {
  const draft = game.roadWork?.drafts?.[road];
  return !!(game.table && draft?.recipient && draft.trail &&
    path.length === 5 && roadAt(path) === road);
}
