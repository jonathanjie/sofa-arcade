import { projectDispatches } from "./dispatchWork";
import { GUILD_FOLIOS, PAIRS, guildMark } from "./tableWork";
import { assignedSlip } from "./puzzleData";
import { evidenceFor, dispatchesFor, cipherFor, type Casebook } from "./casebook";
import { ledgerHint } from "./hints";
import type { RoomState, TrayId } from "./types";
import type { ItemId } from "./tableTypes";

export interface CaseMaterial {
  book: Casebook;
  dispatches: ReturnType<typeof dispatchesFor>;
  cipher: ReturnType<typeof cipherFor>;
  hints: Record<string, string>;
  guildSign?: ReturnType<typeof guildMark>;
  scales?: { id: string; gross: number }[];
}

// Public packets, patrols and archive extracts retain their original windows.
// A table viewer receives only the held pages and deliberately shared readings.
// Legacy clients use all four desks, so preserve that access on classic saves.
export function materialFor(game: RoomState, viewer?: string): CaseMaterial {
  const book = evidenceFor(game);
  const dispatch = game.phase === "ACT_1_ONBOARDING";
  const desks = game.phase === "ACT_2_DOSSIER";
  const cipher = game.phase === "TWIST_CIPHER";
  const escape = game.phase === "ACT_3_ESCAPE_MAP";
  const archive = !!viewer && (desks || cipher || escape);
  const held = (id: ItemId) => !!viewer && (!game.table || game.table.items[id].owner === viewer);
  const assigned = dispatch && viewer && !game.table && Object.keys(game.players).length > 1
    ? assignedSlip(game, game.players[viewer]) : undefined;
  const gate = dispatch && held("gate") && assigned !== "wax";
  const wax = dispatch && held("wax") && assigned !== "gate";
  const hints: Record<string, string> = {};
  if (desks && viewer) {
    for (const key of game.openedHints ?? []) {
      const match = /^TRAY_([ABCD])-([123])$/.exec(key);
      if (!match) continue;
      const tray = match[1] as TrayId;
      if (PAIRS[tray].some(held)) hints[key] = ledgerHint(tray, Number(match[2]) - 1, book, !!game.table);
    }
  }

  const later = escape || game.phase === "DEBRIEF_HISTORICITY";
  const manifest = desks && held("manifest");
  const census = desks && held("census");
  const gates = desks && held("log");
  const roll = census && game.damagedRoll && !game.tableWork?.census
    ? book.census.map(row => GUILD_FOLIOS.includes(row.folio) ? { ...row, trade: "" } : row)
    : book.census;
  return {
    book: {
      edition: book.edition, title: book.title, numeral: book.numeral,
      survey: (desks && held("survey")) || later ? book.survey : 0,
      arrival: later ? book.arrival : 0,
      rate: desks && held("tariff") ? book.rate : 0,
      census: census ? roll : [],
      gates: gates ? book.gates : archive
        ? book.gates.filter(row => row.lamp === "Tallow Lamp")
          .map(({ lamp, hour }) => ({ lamp, hour, id: "", zone: "", bedding: "", animal: "" })) : [],
      chests: manifest && !held("scales") ? book.chests.map(row => ({ ...row, gross: 0 }))
        : manifest || (escape && viewer) ? book.chests : archive
        ? book.chests.map(({ id, gift, category, net }) => ({ id, gift, category, net, gross: 0, seal: "" })) : [],
      roads: escape ? book.roads : [],
      slip: {
        gate: gate ? book.slip.gate : "", hour: gate ? book.slip.hour : "",
        weight: gate ? book.slip.weight : 0,
        wax: wax ? book.slip.wax : "", glyph: wax ? book.slip.glyph : ""
      }
    },
    ...(desks && game.table && viewer && {
      guildSign: guildMark(GUILD_FOLIOS.indexOf(book.census.find(row => row.trade === "Stonemason")!.folio), book.edition)
    }),
    ...(desks && game.table && held("scales") && { scales: book.chests.map(({ id, gross }) => ({ id, gross })) }),
    dispatches: dispatch && (!viewer || game.table)
      ? game.dispatchWork ? projectDispatches(game) : dispatchesFor(game) : [],
    cipher: cipher ? cipherFor(game) : { order: [], ciphertext: "" },
    hints
  };
}
