import { chestAllowance, evidenceFor } from "./casebook";
import type { ReduceResult } from "./gameEngine";
import type { ClientMessage, RoomState } from "./types";
import { hintSources, requiredItems, type WorkAction, type NoteId, type TableWork } from "./tableWork";
import type { Grant } from "./tableTypes";

export function isWork(action: { type: string }): action is WorkAction {
  return ["TABLE_NOTE", "TABLE_RATE", "TABLE_LIGHT", "TABLE_HOUR", "TABLE_WEIGH",
    "TABLE_SHARE_WEIGHT", "TABLE_APPEAL"].includes(action.type);
}

type Intent = Parameters<typeof requiredItems>[0] & { hands?: Grant[] };
export function hasHands(game: RoomState, actor: string, action: Intent) {
  const table = game.table;
  if (table && action.type === "LOG_HINT_USED") {
    const ref = action.hands?.[0];
    return !!ref && hintSources(action.stage!).includes(ref.id)
      && table.items[ref.id].owner === actor && table.items[ref.id].gen === ref.gen;
  }
  const required = requiredItems(action);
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

// Interpret an old save's fully illuminated page without modifying it on read.
function marksFor(game: RoomState) {
  const work = game.tableWork!;
  return work.lit ? { customs: excerpt(game, "customs"), lodging: excerpt(game, "lodging") } : work.marks;
}

export function recordWork(game: RoomState, actor: string, action: WorkAction): ReduceResult {
  if (!game.table || !game.tableWork || game.phase !== "ACT_2_DOSSIER") invalid();
  const work = { ...game.tableWork };
  const by = game.players[actor].name;
  switch (action.type) {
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
        return { state: game, feedback: {
          playerId: actor, ok: false,
          message: "Subtract the cargo from each weighing. The empty weights must match, and only one may exceed its allowance."
        } };
      }
      work.appeal = { release, detain, by };
      return { state: { ...game, tableWork: work } };
    }
  }
  const table = { ...game.table, items: { ...game.table.items } };
  const source = requiredItems(action)[0];
  const item = table.items[source];
  table.items[source] = { ...item, workRev: item.workRev + 1 };
  return { state: { ...game, table, tableWork: work } };
}

// The common finding validator still grades the answer. A fabricated reading
// or a queued action from a previous holder must not charge a puzzle strike.
export function recordedReading(game: RoomState, action: Omit<Extract<ClientMessage, {type:"PIN_FINDING"}>, "playerId">) {
  const work = game.tableWork!;
  switch (action.tray) {
    case "A": return work.rate === action.evidence;
    case "B": return action.evidence === (game.astrolabeRotationDeg + 30) % 360;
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
    ...(work.weighings && { weighings: work.weighings }),
    ...(work.appeal && { appeal: work.appeal }),
    measured: items.manifest.owner === viewerId ? work.measured : {},
    ...(items.log.owner === viewerId && { marks: marksFor(game), hour: work.hour }),
    ...(items.census.owner === viewerId && { rate: work.rate })
  };
}
