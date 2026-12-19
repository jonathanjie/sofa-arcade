import { ACT1_DISPATCHES, CARAVAN_CHESTS, CENSUS_ROWS, GATE_LOG_ROWS, MAGI_ROADS } from "./puzzleData";
import type { RoomState, TrayId, Watch } from "./types";

export function chestAllowance(category: string) {
  return category === "Gold" ? 6 : 4;
}

// The same manifest supplies the balance, the relief sacks and the border
// papers. A seal identifies its cargo by initial and declared net weight.
function manifest(weights: [number, number, number, number, number, number], falseBottom: number) {
  return CARAVAN_CHESTS.map((chest, i) => {
    const net = weights[i];
    const tare = chestAllowance(chest.category);
    return { ...chest, net, gross: net + tare + (i + 1 === falseBottom ? 2 : 0), seal: chest.category[0] + "-" + net };
  });
}

// Keep a plausible upper-inn entry for the same tariff. A single clue from
// another desk shouldn't give away which member of the census to log.
function census(shekels: number) {
  return CENSUS_ROWS.map(row => {
    if (row.folio === "F-63") return { ...row, head: "Joseph bar-Azor", arrears: "4 Tyrian Shekels" };
    return ["F-12", "F-24", "F-31"].includes(row.folio) ? { ...row, arrears: shekels + " Tyrian Shekels" } : row;
  });
}

function gateLog(hour: string) {
  return GATE_LOG_ROWS.map(row => {
    // The tallow lamp is an independent time reference in the baker's roster.
    if (hour === "Hora VI") {
      if (row.id === "CAVE-02") return { ...row, lamp: "Olive-Oil Lantern" };
      if (row.id === "CAVE-06") return { ...row, hour, lamp: "Tallow Lamp" };
    }
    return row.id === "CAVE-08" || row.id === "CAVE-11" ? { ...row, hour } : row;
  });
}

export interface Casebook {
  edition: Watch;
  title: string;
  numeral: string;
  rate: number;
  survey: number;
  arrival: number;
  census: typeof CENSUS_ROWS;
  gates: typeof GATE_LOG_ROWS;
  chests: typeof CARAVAN_CHESTS;
  roads: typeof MAGI_ROADS;
  slip: { gate: string; hour: string; weight: number; wax: string; glyph: string };
}

const books: Casebook[] = [
  {
    edition: 0, title: "The Star Reader", numeral: "I",
    rate: 4, survey: 195, arrival: 8,
    census: CENSUS_ROWS, gates: GATE_LOG_ROWS, chests: CARAVAN_CHESTS, roads: MAGI_ROADS,
    slip: { gate: "Fish Gate", hour: "Hora III", weight: 12, wax: "Crimson", glyph: "Star-8" }
  },
  {
    edition: 1, title: "The Linen Thread", numeral: "II",
    rate: 3, survey: 210, arrival: 7,
    census: census(8), gates: gateLog("Hora VII"), chests: manifest([18, 14, 13, 17, 16, 12], 6), roads: MAGI_ROADS,
    slip: { gate: "Sheep Gate", hour: "Hora IV", weight: 9, wax: "Cobalt", glyph: "Crescent" }
  },
  {
    edition: 2, title: "The Clay Sparrow", numeral: "III",
    rate: 6, survey: 180, arrival: 6,
    census: census(4), gates: gateLog("Hora VI"), chests: manifest([18, 14, 15, 19, 16, 17], 2),
    roads: MAGI_ROADS.map(r => r.code === "RD-2"
      ? { ...r, name: "Salt Sea Track", bearing: "090°", status: "Clear", beacon: "B-24" } : r),
    slip: { gate: "Valley Gate", hour: "Hora II", weight: 15, wax: "Ochre", glyph: "Star-6" }
  }
];

export function nextWatch(watch: Watch = 0): Watch {
  return watch === 2 ? 0 : watch === 1 ? 2 : 1;
}

// Older saves shuffled packets, patrols and ring order only. Keep their
// original evidence until the host starts a fresh case.
export function evidenceFor(state: RoomState): Casebook {
  return books[state.casebookVersion === 1 ? state.escapeState.watch ?? 0 : 0];
}

// The issuing numbers stay in order. A slip matches two packets even when
// the gate, recorded weight and impression change on the next watch.
const packetOrders = [[0, 1, 2, 3, 4], [4, 3, 0, 1, 2], [2, 0, 4, 1, 3]];
export function dispatchesFor(state: RoomState) {
  const { slip, edition } = evidenceFor(state);
  return packetOrders[state.escapeState.watch ?? 0].map((source, index) => {
    const packet = ACT1_DISPATCHES[source];
    const id = ACT1_DISPATCHES[index].id;
    if (!edition) return { ...packet, id };
    // Each of the three gate decoys misses one detail. Checking two
    // fields still leaves three candidates for the two spaces on the slip.
    return {
      id,
      gate: source === 0 ? "Fish Gate" : slip.gate,
      hour: (source === 1 ? "Hora III" : slip.hour) + " (Night)",
      weight: source === 2 ? 12 : slip.weight,
      wax: source === 1 ? "Crimson" : source === 4 ? (edition === 1 ? "Ochre" : "Cobalt") : slip.wax,
      glyph: source === 0 ? "Star-8" : source === 1 ? "Star-6" : slip.glyph
    };
  });
}

const annexes: { ciphertext: string; order: TrayId[]; legacy?: string }[] = [
  { ciphertext: "ZFOCL DNLSE GW KBCQ", order: ["A", "B", "C", "D"] },
  { ciphertext: "WGQHI EPQPF IB HCEV", order: ["C", "D", "B", "A"], legacy: "YHJGK FIPRG BA JDXU" },
  { ciphertext: "WHKDI FJMPG CX HDYR", order: ["D", "A", "C", "B"], legacy: "VLOAH JNJOK GU GHCO" }
];

export function cipherFor(state: RoomState) {
  const { order, ciphertext, legacy } = annexes[state.escapeState.watch ?? 0];
  return { order, ciphertext: !state.casebookVersion && legacy ? legacy : ciphertext };
}
