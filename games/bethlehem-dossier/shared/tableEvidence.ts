import { guided } from "./guidance";
import { chestAllowance, evidenceFor } from "./casebook";
import { CARAVAN_CHESTS } from "./puzzleData";
import type { ReduceResult } from "./gameEngine";
import type { ClientMessage, RoomState } from "./types";
import {
  GUILD_FOLIOS, beaconOil, hintSources, requiredItems,
  type WorkAction, type NoteId, type TableWork, type LampMark, type Reading
} from "./tableWork";
import type { Grant } from "./tableTypes";

export function bullBearing(game: RoomState) {
  return (game.astrolabeRotationDeg + 30) % 360;
}

export function isWork(action: { type: string }): action is WorkAction {
  return ["TABLE_NOTE", "TABLE_RATE", "TABLE_LIGHT", "TABLE_HOUR", "TABLE_WEIGH",
    "TABLE_SHARE_WEIGHT", "TABLE_APPEAL", "TABLE_READING", "TABLE_REGISTER",
    "TABLE_CENSUS", "TABLE_FLASH"].includes(action.type);
}

type Intent = Parameters<typeof requiredItems>[0] & { hands?: Grant[] };
export function hasHands(game: RoomState, actor: string, action: Intent) {
  const table = game.table;
  if (table && action.type === "LOG_HINT_USED") {
    if (!hintSources(action.stage!).length) return !action.hands;
    const ref = action.hands?.[0];
    return !!ref && hintSources(action.stage!).includes(ref.id)
      && table.items[ref.id].owner === actor && table.items[ref.id].gen === ref.gen;
  }
  const required = requiredItems(action, action.hands);
  if (!table || !required.length) return !action.hands;
  return action.hands?.length === required.length && required.every((id, i) => {
    const item = table.items[id], ref = action.hands![i];
    return ref.id === id && item.owner === actor && item.gen === ref.gen;
  });
}

// Pins contain authored readings from the selected watch. Phones can name a
// passage but cannot send arbitrary text, attribution or a different watch.
function excerpt(game: RoomState, note: NoteId) {
  const book = evidenceFor(game);
  switch (note) {
    case "survey": return "The ridge cairn lies at " + book.survey + "° from the Temple Mount.";
    case "tariff": return "One Tyrian shekel buys " + book.rate + " Roman denarii.";
    case "hours": return "First Watch · I–IV. Middle Watch · V–VIII. Morning Watch · IX–XII.";
    case "witness": return "Amos saw the flash " + ["two hours into", "one hour into", "at the start of"][book.edition] +
      " the Middle Watch. One hour later he followed an olive-oil lantern to barley straw and an unbranded grey donkey.";
    case "tallow": return "The tallow lamp appears at " + book.gates.find(g => g.lamp === "Tallow Lamp")!.hour + ".";
    case "customs": return "Empty cedar chests weigh 4 minas, except gold chests at 6. Extra weight can hide a false bottom.";
    case "lodging": return "The upper inn filled at sunset. Later Galilean arrivals went to the Lower Terrace, Zone S.";
  }
}

function invalid(): never {
  throw Object.assign(new Error("invalid_action"), { code: "invalid_action" });
}

function quantity(value: unknown, min: number, max: number) {
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) invalid();
  return value;
}

export function normalizeReading(raw: Record<string, unknown>): WorkAction {
  const { type, tray, evidence, chest, folio, edition } = raw;
  switch (type) {
    case "TABLE_READING": {
      if (tray === "A" || tray === "C") return { type, tray, evidence: quantity(evidence, 1, 12) };
      if (tray === "B") return { type, tray, evidence: quantity(evidence, 0, 359) };
      if (tray !== "D" || typeof chest !== "string" || chest.length > 12) invalid();
      const id = chest.trim().toUpperCase();
      if (!CARAVAN_CHESTS.some(c => c.id === id)) invalid();
      return { type, tray, evidence: quantity(evidence, 1, 100), chest: id };
    }
    case "TABLE_REGISTER":
      if (edition !== "dawn" && edition !== "dusk") invalid();
      return { type, edition };
    case "TABLE_CENSUS":
      if (typeof folio !== "string" || !GUILD_FOLIOS.includes(folio)) invalid();
      return { type, folio };
    case "TABLE_FLASH": return { type, hour: quantity(raw.hour, 1, 12) };
    default: invalid();
  }
}

// Interpret an old save's fully illuminated page without modifying it on read.
function marksFor(game: RoomState) {
  const work = game.tableWork!;
  return work.lit ? { customs: excerpt(game, "customs"), lodging: excerpt(game, "lodging") } : work.marks;
}

export function recordWork(game: RoomState, actor: string, action: WorkAction): ReduceResult {
  const lateAppeal = game.phase === "TWIST_CIPHER" && action.type === "TABLE_APPEAL";
  if (!game.table || !game.tableWork || (game.phase !== "ACT_2_DOSSIER" && !lateAppeal)) invalid();
  const work = { ...game.tableWork };
  const by = game.players[actor].name;
  const correction = (message: string): ReduceResult => ({
    state: game, feedback: { playerId: actor, ok: false, message }
  });
  switch (action.type) {
    case "TABLE_READING": {
      // A signature records an observation, not a solution. Validate only
      // the physical instrument here. The ledger grades the interpretation.
      const { tray, evidence, chest } = action;
      if (tray !== "D" && game.pinnedFindings[tray]) invalid();
      if (tray === "B" && evidence !== bullBearing(game)) invalid();
      if (tray === "D") {
        const load = evidenceFor(game).chests.find(c => c.id === chest);
        if (!load || load.gross !== evidence) invalid();
        work.measured = { ...work.measured, [load.id]: load.gross };
      }
      // Bounded by 12 tariff rates, 24 astrolabe stops, 12 hours and 6 chests.
      // A later sighting cannot replace an earlier one or take its credit.
      const readings = work.readings ?? [];
      if (readings.some(r => r.tray === tray && r.evidence === evidence && r.chest === chest)) return { state: game };
      work.readings = [...readings, { tray, evidence, ...(chest && { chest }), by }];
      break;
    }
    case "TABLE_REGISTER": {
      if (work.register) invalid();
      const { received, stored } = beaconOil(evidenceFor(game).edition);
      const current = received + stored - 1 >= 4 ? "dusk" : "dawn";
      if (action.edition !== current) return correction(guided(game) ? "Count the jars in store and the delivery, then subtract the broken jar." : "The keeper’s oil count disagrees with that roll.");
      work.register = { edition: action.edition, by };
      return { state: { ...game, tableWork: work } };
    }
    case "TABLE_CENSUS": {
      if (work.census) invalid();
      const row = evidenceFor(game).census.find(entry => entry.folio === action.folio);
      if (row?.trade !== "Stonemason") return correction("Compare the maker’s sign with the stonemason’s mark.");
      work.census = { folio: action.folio, by };
      return { state: { ...game, tableWork: work } };
    }
    case "TABLE_FLASH": {
      if (!work.notes.hours || !work.notes.witness || work.flash) invalid();
      if (action.hour !== evidenceFor(game).arrival - 1) return correction("Find the flash in the Middle Watch, before the walk to the gate.");
      work.flash = { hour: action.hour, by };
      return { state: { ...game, tableWork: work } };
    }
    case "TABLE_NOTE": {
      const { note } = action;
      if (work.notes[note] || ((note === "customs" || note === "lodging") && !marksFor(game)?.[note])) invalid();
      work.notes = { ...work.notes, [note]: { text: excerpt(game, note), by } };
      return { state: { ...game, tableWork: work } };
    }
    case "TABLE_LIGHT": {
      const { mark } = action;
      if (marksFor(game)?.[mark]) return { state: game };
      work.marks = { ...work.marks, [mark]: excerpt(game, mark) };
      break;
    }
    case "TABLE_RATE": work.rate = action.rate; break;
    case "TABLE_HOUR": work.hour = action.hour; break;
    case "TABLE_WEIGH": {
      const chest = evidenceFor(game).chests.find(c => c.id === action.chest);
      if (!chest || chest.gross !== action.weight) invalid();
      work.measured = { ...work.measured, [chest.id]: chest.gross };
      break;
    }
    case "TABLE_SHARE_WEIGHT": {
      const chest = evidenceFor(game).chests.find(c => c.id === action.chest);
      if (!chest || work.measured[chest.id] !== chest.gross || work.weighings?.[chest.id]) invalid();
      const { id, seal, category, net, gross } = chest;
      work.weighings = { ...work.weighings, [id]: { id, seal, category, net, gross, by } };
      return { state: { ...game, tableWork: work } };
    }
    case "TABLE_APPEAL": {
      // Only assess public evidence. An answer must never probe an unshared weight.
      const { release, detain } = action;
      const a = work.weighings?.[release], b = work.weighings?.[detain];
      if (work.appeal || !work.notes.customs || !a || !b || release === detain) invalid();
      const tare = a.gross - a.net;
      if (tare !== b.gross - b.net || tare > chestAllowance(a.category) || tare <= chestAllowance(b.category)) {
        return correction(guided(game) ? "Subtract the cargo from each weighing. The empty weights must match, and only one may exceed its allowance."
          : "The two porters’ statements don’t support that verdict.");
      }
      work.appeal = { release, detain, by };
      return { state: { ...game, tableWork: work } };
    }
  }
  const table = { ...game.table, items: { ...game.table.items } };
  const source = requiredItems(action)[0];
  const item = table.items[source];
  table.items[source] = { ...item, workRev: item.workRev + 1 };
  const sighting = action.type === "TABLE_READING" && action.tray === "B"
    ? { projectedBearingDeg: action.evidence } : {};
  return { state: { ...game, ...sighting, table, tableWork: work } };
}

type Finding = Omit<Extract<ClientMessage, { type: "PIN_FINDING" }>, "playerId">;

// The server associates the named seal with a chest. Two chests may have
// identical gross weights, and an operator never needs to know the seal.
export function readingFor(game: RoomState, { tray, evidence, code }: Finding): Reading | undefined {
  const work = game.tableWork;
  if (!work) return;
  const chest = tray === "D" ? evidenceFor(game).chests.find(c => c.seal === code)?.id : undefined;
  const signed = work.readings?.find(r => r.tray === tray && r.evidence === evidence && r.chest === chest);
  if (signed) return signed;
  const weighing = chest && work.weighings?.[chest];
  if (weighing && weighing.gross === evidence) return { tray, evidence, chest, by: weighing.by };
}

// Unpublished observations still require both hands. A fabricated reading
// or a queued action from a previous holder must not charge a puzzle strike.
export function recordedReading(game: RoomState, action: Finding & { hands?: Grant[] }) {
  if (readingFor(game, action)) return true;
  if (action.hands?.length !== 2) return false;
  const work = game.tableWork!;
  switch (action.tray) {
    case "A": return work.rate === action.evidence;
    case "B": return action.evidence === bullBearing(game);
    case "C": return work.hour === action.evidence;
    case "D": return evidenceFor(game).chests.some(c =>
      c.seal === action.code && work.measured[c.id] === action.evidence);
  }
}

export function projectWork(game: RoomState, viewerId?: string): TableWork {
  const { items } = game.table!;
  const work = game.tableWork!;
  return {
    notes: work.notes,
    ...(work.readings && { readings: work.readings }),
    ...(work.register && { register: work.register }),
    ...(work.census && { census: work.census }),
    ...(work.flash && { flash: work.flash }),
    ...(work.weighings && { weighings: work.weighings }),
    ...(work.appeal && { appeal: work.appeal }),
    measured: items.manifest.owner === viewerId ? work.measured : {},
    ...(items.lamp.owner === viewerId && { litMarks: Object.keys(marksFor(game) ?? {}) as LampMark[] }),
    ...(items.log.owner === viewerId && { marks: marksFor(game), hour: work.hour }),
    ...(items.census.owner === viewerId && { rate: work.rate })
  };
}
