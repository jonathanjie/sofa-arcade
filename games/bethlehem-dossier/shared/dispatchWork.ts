import { dispatchesFor, evidenceFor } from "./casebook";
import type { ReduceResult } from "./gameEngine";
import { patrolNodes } from "./patrols";
import { PACKET_IDS } from "./puzzleData";
import type { RoomState, Slip } from "./types";

type Packet = ReturnType<typeof dispatchesFor>[number];
type Field = Exclude<keyof Packet, "id">;
type Source = "invoice" | "receipt" | "mould" | "witness";
type Paper = {
  title: string;
  text: string;
  choices: string[];
  signed?: { answer: string; by: string };
};
export type Repair = Paper & { packet: string; slip: Slip; field: Field };
export type Trace = Paper & { source: Source; entries: string[] };
export interface DispatchWork {
  repairs: Repair[];
  traces: Trace[];
  workshops: string[];
  forger?: string;
  exposedBy?: string;
  warning?: string;
}
export type DispatchAction =
  | { type: "DISPATCH_REPAIR"; packet: string; slip: Slip; answer: string }
  | { type: "DISPATCH_CHECK"; source: Source; answer: string }
  | { type: "DISPATCH_ACCUSE"; answer: string };

const inks: Record<string, string> = { Crimson: "madder", Cobalt: "lapis", Ochre: "yellow earth" };
const marks: Record<string, string> = {
  Crescent: "two curved strokes meeting at the tips",
  "Star-6": "three straight lines through the centre, each ending in two opposite points",
  "Star-8": "four straight lines through the centre, each ending in two opposite points"
};
const gates: Record<string, string> = {
  "Fish Gate": "nets", "Sheep Gate": "wool", "Valley Gate": "clay"
};
const hours = ["Hora II", "Hora III", "Hora IV"];

function gatePaper(packet: Packet, index: number): Repair {
  const common = { packet: packet.id, slip: "gate" as const };
  // Pre-casebook saves can shuffle Ephraim into this slot. Repair the
  // weight instead when the gate has no toll in the surviving register.
  if (index === 1 && gates[packet.gate]) {
    return { ...common, field: "gate", title: "Gate",
      text: `The courier paid his toll in ${gates[packet.gate]}. The valley takes clay, the shepherds take wool and the fishermen take nets.`,
      choices: Object.keys(gates) };
  }
  if (index === 2 || index === 4) {
    const hour = hours.indexOf(packet.hour.replace(" (Night)", "")) + 2;
    const seals = index === 2 ? hour - 1 : hour + 1;
    return { ...common, field: "hour", title: "Watch",
      text: `The sentry cuts one notch at the start of each hour, starting at Hora I. He counted ${seals} ${seals === 1 ? "notch" : "notches"} one hour ${index === 2 ? "before" : "after"} this packet arrived. When did it arrive?`,
      choices: hours };
  }
  const wrap = index === 0 ? 3 : 6;
  return { ...common, field: "weight", title: "Weight",
    text: `Packet and sleeve together weighed ${packet.weight + wrap} drachmae. ${index === 0 ? "The leather sleeve weighed three." : "Two identical empty sleeves weigh twelve."} What did the packet weigh alone?`,
    choices: ["9", "12", "15"] };
}

function waxPaper(packet: Packet, index: number): Repair {
  const common = { packet: packet.id, slip: "wax" as const };
  if (index === 0 || index === 2) {
    return { ...common, field: "glyph", title: "Impression",
      text: `A rubbing survives on the back of the tax roll. The seal left ${marks[packet.glyph]}. Which mark did it bear?`,
      choices: Object.keys(marks) };
  }
  const dyes = Object.keys(inks);
  const cost = dyes.indexOf(packet.wax) + 2;
  const text = index === 1
    ? `The fold holds grains of ${inks[packet.wax]}. The dyer grinds lapis for cobalt, yellow earth for ochre and madder for crimson. Which wax was used?`
    : index === 3
      ? `The clerk paid ${2 * cost + 1} coins for two identical wax cakes and one coin’s worth of string. A crimson cake costs two, cobalt three and ochre four. Which wax did he buy?`
      : `Three pots, one of each colour. On the shelf are ${dyes.filter(dye => dye !== packet.wax).join(" and ").toLowerCase()}. The porter took the third pot to seal this dispatch. Which colour is missing?`;
  return { ...common, field: "wax", title: "Wax", text, choices: dyes };
}

// Each surviving record clears one workshop. A different set of entries
// survives on each watch. No answers or future patrol hours go to the phones.
const workshops = ["Hadas", "Shalem", "Zur", "Tamar", "Uri"];
const papers = [
  { source: "invoice", title: "Dyer’s invoice",
    text: "The copy used three cakes of wax. Nobody had wax left from yesterday. Each pair on the invoice means two cakes. Who bought too little?",
    entries: ["One pair", "Four cakes", "Two pairs", "Three cakes", "Three pairs"] },
  { source: "receipt", title: "Gate receipt",
    text: "The guard sold a blank pass to the copier at Hora IV. Each workshop made just one gate visit, lasting two hours. Who had already left?",
    entries: ["Arrived at III", "Arrived at I", "Arrived at IV", "Arrived at III", "Arrived at IV"] },
  { source: "mould", title: "Broken mould",
    text: "Half the mould survives. Its radius measures two fingers. A workshop needed a press wide enough for the whole circle. Whose press was too narrow?",
    entries: ["Four fingers", "Six fingers", "Three fingers", "Five fingers", "Four fingers"] },
  { source: "witness", title: "Porter’s account",
    text: "“I carried a stone die down the steps from the upper street. I never crossed the canal.” The upper street lies west of the water. Which workshop can we rule out?",
    entries: ["West bank", "West bank", "West bank", "East bank", "West bank"] }
] as const;

function offset(game: RoomState) {
  return 2 * evidenceFor(game).edition;
}

export function clearedWorkshop(game: RoomState, index: number) {
  return workshops[(index + offset(game)) % workshops.length];
}

export function startDispatch(game: RoomState): DispatchWork {
  // Freeze the difficulty on opening. A late join or a lost seat must never
  // erase a packet that someone has already started comparing.
  const count = Math.max(game.guidance === "MASTER_DETECTIVE" ? 4 : 0, Object.keys(game.players).length - 2);
  const repairs = dispatchesFor(game).flatMap((packet, i) =>
    [gatePaper(packet, i), waxPaper(packet, i)]).slice(0, count);
  const traces = papers.map(({ source, title, text, entries }) => ({
    source, title, text, choices: workshops,
    entries: workshops.map((_, i) => entries[(i + workshops.length - offset(game)) % workshops.length])
  }));
  return { repairs, traces, workshops };
}

export function projectDispatches(game: RoomState): Packet[] {
  if (game.phase !== "ACT_1_ONBOARDING") return [];
  const packets = dispatchesFor(game);
  for (const paper of game.dispatchWork?.repairs ?? []) {
    if (paper.signed) continue;
    // The torn strip can obscure adjacent details. Damage follows the
    // physical layout of the packet, never whether it fits a private slip.
    const index = packets.findIndex(p => p.id === paper.packet);
    const packet = packets[index];
    if (paper.slip === "gate") {
      if (index < 3) packet.gate = "";
      if (index !== 0) packet.hour = "";
      if (index !== 2) packet.weight = 0;
    } else {
      if (paper.field === "wax") packet.wax = "";
      if (index !== 4) packet.glyph = "";
    }
  }
  return packets;
}

function check(value: unknown): asserts value {
  if (!value) throw Object.assign(new Error("invalid_action"), { code: "invalid_action" });
}

export function normalizeDispatch(raw: Record<string, unknown>): DispatchAction {
  const { type, packet, slip, source } = raw;
  check(typeof raw.answer === "string" && raw.answer.length <= 32);
  const answer = raw.answer.trim();
  check(answer);
  if (type === "DISPATCH_REPAIR") {
    check(typeof packet === "string" && PACKET_IDS.includes(packet));
    check(slip === "gate" || slip === "wax");
    return { type, packet, slip, answer };
  }
  check(workshops.includes(answer));
  if (type === "DISPATCH_CHECK") {
    check(source === "invoice" || source === "receipt" || source === "mould" || source === "witness");
    return { type, source, answer };
  }
  check(type === "DISPATCH_ACCUSE");
  return { type, answer };
}

export function recordDispatch(game: RoomState, actor: string, action: DispatchAction): ReduceResult {
  const work = game.dispatchWork;
  const opening = game.phase === "ACT_1_ONBOARDING";
  check(game.table && work && (opening || game.phase === "ACT_2_DOSSIER"));
  const by = game.players[actor].name;
  const { answer } = action;
  const decline = (message: string) => ({ state: game, feedback: { playerId: actor, ok: false, message } });
  const update = (patch: Partial<DispatchWork>) => ({ state: { ...game, dispatchWork: { ...work, ...patch } } });
  if (action.type === "DISPATCH_REPAIR") {
    const paper = work.repairs.find(p => p.packet === action.packet && p.slip === action.slip);
    check(opening && paper && !paper.signed && paper.choices.includes(answer));
    const packet = dispatchesFor(game).find(p => p.id === paper.packet)!;
    if (String(packet[paper.field]).replace(" (Night)", "") !== answer) {
      return decline("The mark doesn’t fit the record. Check the fragment again.");
    }
    return update({ repairs: work.repairs.map(p => p === paper ? { ...p, signed: { answer, by } } : p) });
  }
  check(!work.forger);
  if (action.type === "DISPATCH_CHECK") {
    const index = work.traces.findIndex(p => p.source === action.source);
    check(index >= 0 && !work.traces[index].signed);
    if (answer !== clearedWorkshop(game, index)) {
      return decline("That workshop still fits the evidence. Find the one you can rule out.");
    }
    return update({ traces: work.traces.map((p, i) => i === index ? { ...p, signed: { answer, by } } : p) });
  }
  check(work.traces.every(p => p.signed));
  if (work.traces.some(p => p.signed!.answer === answer)) return decline("A witness has already cleared that workshop.");
  const patrol = patrolNodes(game.escapeState.watch, evidenceFor(game).arrival)
    .find(node => (node.id === "N5" || node.id === "N6") && node.patrolledHoras.includes(node.hora))!;
  return update({ forger: answer, exposedBy: by,
    warning: `At ${patrol.hora} the guard at ${patrol.name} will turn back travellers without an escort.` });
}
