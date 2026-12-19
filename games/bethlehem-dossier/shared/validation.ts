import { chestAllowance, dispatchesFor, evidenceFor, type Casebook } from "./casebook";
import { ASTROLABE_BEACONS } from "./puzzleData";
import { hora } from "./patrols";
import type { RecordId, RoomState, Slip, TrayId } from "./types";

// Only the server grades an instrument. Host assistance must supply the
// same findings the current clues would yield to a player.
function suspect(book: Casebook) {
  return book.chests.find(c => c.gross - c.net > chestAllowance(c.category))!;
}

export function findingsFor(book: Casebook) {
  const family = book.census.find(row => row.trade === "Carpenter" && row.origin === "Nazareth"
    && row.zone.startsWith("Zone S") && row.arrears === (24 / book.rate) + " Tyrian Shekels")!;
  const beacon = ASTROLABE_BEACONS.find(b => b.deg === book.survey - 90)!;
  const stall = book.gates.find(g => g.hour === hora(book.arrival) && g.lamp === "Olive-Oil Lantern"
    && g.bedding === "Barley Straw" && g.animal === "Grey Donkey (Unbranded)")!;
  const chest = suspect(book);
  return {
    A: { code: family.folio, evidence: book.rate, label: `Folio ${family.folio} · ${family.head} (Zone S)` },
    B: { code: beacon.code, evidence: beacon.deg, label: `Beacon ${beacon.code} · Azimuth ${beacon.deg}° (TA-2)` },
    C: { code: stall.id, evidence: book.arrival, label: `${stall.id} · ${stall.hour} (Lower Terrace)` },
    D: { code: chest.seal, evidence: chest.gross, label: `Seal ${chest.seal} · ${chest.id} (${chest.category}, +2m)` }
  };
}

export function validateReport(slip: Slip, dispatchIds: string[], state: RoomState) {
  const packets = dispatchesFor(state);
  const clue = evidenceFor(state).slip;
  const gate = packets.filter(d => d.gate === clue.gate && d.hour === clue.hour + " (Night)" && d.weight === clue.weight);
  const wax = packets.filter(d => d.wax === clue.wax && d.glyph === clue.glyph);
  const matches = slip === "gate" ? gate : wax;
  const genuine = gate.find(d => wax.includes(d))!;
  if (!matches.every(d => dispatchIds.includes(d.id))) {
    return { ok: false, message: slip === "gate"
      ? "Recheck gate, watch and weight. Both packets must match every line of your slip."
      : "Recheck the colour and impression of each seal. Both packets must match." };
  }
  return { ok: true, message: slip === "gate" ? "Gate report filed." : "Wax report filed.", genuine: genuine.id };
}

const evidencePrompts = {
  A: "Recheck your abacus against the moneychanger’s stamp in Ledger D.",
  B: "Sight TA-2 with the ring aligned to the ridge on Ledger A. The beacon must sit on that bearing.",
  C: "Mark the arrival hour on the watch strip. Allow time for the walk after the sighting.",
  D: "Balance the chest bearing that seal. Compare its empty weight to the customs note in Ledger C."
};

export function validateTrayPin(tray: TrayId, code: string, evidence: number, rotation: number, book: Casebook) {
  const meta = findingsFor(book)[tray];
  const aligned = tray !== "B" || evidence === (rotation + 30) % 360;
  return code === meta.code && evidence === meta.evidence && aligned
    ? { ok: true, message: `Logged · ${meta.label}`, label: meta.label }
    : { ok: false, message: evidencePrompts[tray] };
}

// The archive is optional. Its two independent records can be recovered
// concurrently while other players operate the four main instruments.
export function validateRecord(record: RecordId, answer: string, book: Casebook) {
  if (record === "shelter") {
    return answer === ["PRJDJ", "DPJRD", "JRDPP"][book.edition]
      ? { ok: true, message: "The baker turns the key. Four couriers have shelter until dawn." }
      : { ok: false, message: "Check the relay order, then count from the hour of the tallow lamp." };
  }
  return answer === ["132645", "342516", "135624"][book.edition]
    ? { ok: true, message: "Three stores receive equal rations. The night crews can eat." }
    : { ok: false, message: "Check both the load totals and the marks each store accepts." };
}

export function validateTwist(rawPhrase: string): { ok: boolean; message: string } {
  const normalized = rawPhrase.trim().toUpperCase().replace(/[^A-Z]/g, "");
  if (normalized === "SEIZECHILDATDAWN") {
    return { ok: true, message: "Red Seal broken: SEIZE CHILD AT DAWN." };
  }
  return {
    ok: false,
    message: "Cipher garbled — match each ring to the last digit on the ledger stamped above it."
  };
}

export function validateMagiReroute(road: string, signal: string, book: Casebook): { ok: boolean; message: string } {
  const r = road.trim().toUpperCase();
  const s = signal.trim().toUpperCase().replace(/\s+/g, "");
  if (!r || !s || s.startsWith("-") || s.endsWith("-")) {
    return { ok: false, message: "Choose a clear return road, beacon flame color, and 2-digit seal pulse first." };
  }
  const trail = book.roads.find(route => route.code === r && route.status === "Clear");
  const chest = suspect(book);
  const colour = chest.category === "Myrrh" ? "VIOLET" : "AMBER";
  if (trail?.beacon === findingsFor(book).B.code && s === colour + chest.seal.slice(1)) {
    return { ok: true, message: `Beacon lit. The scholars take the ${trail.name} (${r} / ${s}).` };
  }
  return {
    ok: false,
    message: "Signal rejected — match the clear road to the beacon from Ledger B, then use the gift and seal in Ledger D."
  };
}

export function validateGiftSeal(gold: number, frankincense: number, myrrh: number, book: Casebook): { ok: boolean; message: string } {
  if (!Number.isFinite(gold) || !Number.isFinite(frankincense) || !Number.isFinite(myrrh)) {
    return { ok: false, message: "Enter numeric values for Gold, Frankincense, and Myrrh from the Evidence Locker." };
  }
  const chest = suspect(book);
  const total = (gift: string) => chest.category === gift
    ? Number(chest.seal.slice(2))
    : book.chests.reduce((sum, c) => sum + (c.category === gift ? c.net : 0), 0);
  if (gold === total("Gold") && frankincense === total("Frankincense") && myrrh === total("Myrrh")) {
    return { ok: true, message: `Provision seal ${gold}-${frankincense}-${myrrh} cleared. The border is open.` };
  }
  return {
    ok: false,
    message: `Copy the two digits on the ${chest.category.toLowerCase()} seal. Add the net weights for each other gift.`
  };
}
