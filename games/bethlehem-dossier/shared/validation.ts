import { CARAVAN_CHESTS, dispatchesFor } from "./puzzleData";
import type { RecordId, Slip, TrayId } from "./types";

// Only the server evaluates answers.
export const FINDINGS: Record<TrayId, { code: string; label: string }> = {
  A: { code: "F-47", label: "Folio F-47 · Joseph bar-Hillel (Zone S)" },
  B: { code: "B-31", label: "Beacon B-31 · Azimuth 105° (TA-2)" },
  C: { code: "CAVE-06", label: "CAVE-06 · Hora VIII (Lower Terrace)" },
  D: { code: "F-13", label: "Seal F-13 · CHEST-5 (Frankincense, +2m)" },
};

export function validateReport(slip: Slip, dispatchIds: string[], watch: number) {
  const packets = dispatchesFor(watch);
  const gate = packets.filter(d => d.gate === "Fish Gate" && d.hour === "Hora III (Night)" && d.weight === 12);
  const wax = packets.filter(d => d.wax === "Crimson" && d.glyph === "Star-8");
  const matches = slip === "gate" ? gate : wax;
  const genuine = gate.find(d => wax.includes(d))!;
  if (!matches.every(d => dispatchIds.includes(d.id))) {
    return { ok: false, message: slip === "gate"
      ? "Recheck gate, watch and weight. Both packets must match every line of your slip."
      : "Recheck the wax and count the points of each seal. Both packets must match." };
  }
  return { ok: true, message: slip === "gate" ? "Gate report filed." : "Wax report filed.", genuine: genuine.id };
}

const evidencePrompts = {
  A: "Recheck your abacus against the moneychanger’s stamp in Ledger D.",
  B: "Sight TA-2 with the ring aligned to the ridge on Ledger A. The beacon must sit on that bearing.",
  C: "Mark the arrival hour on the watch strip. Allow time for the walk after the sighting.",
  D: "Balance the chest bearing that seal. Compare its empty weight to the customs note in Ledger C."
};

export function validateTrayPin(tray: TrayId, code: string, evidence: number, rotation: number) {
  const meta = FINDINGS[tray];
  const readings = {
    A: evidence === 4,
    B: evidence === (rotation + 30) % 360 && evidence === 105,
    C: evidence === 8,
    D: CARAVAN_CHESTS.some(c => c.seal === code && c.gross === evidence)
  };
  return code === meta.code && readings[tray]
    ? { ok: true, message: `Logged · ${meta.label}`, label: meta.label }
    : { ok: false, message: evidencePrompts[tray] };
}

// The archive is optional. Its two independent records can be recovered
// concurrently while other players operate the four main instruments.
export function validateRecord(record: RecordId, answer: string) {
  if (record === "shelter") {
    return answer === "PRJDJ"
      ? { ok: true, message: "The baker turns the key. Four couriers have shelter until dawn." }
      : { ok: false, message: "Check the relay order, then count one hour past the tallow lamp." };
  }
  return answer === "132645"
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

export function validateMagiReroute(road: string, signal: string): { ok: boolean; message: string } {
  const r = road.trim().toUpperCase();
  const s = signal.trim().toUpperCase().replace(/\s+/g, "");
  if (!r || !s || s.startsWith("-") || s.endsWith("-")) {
    return { ok: false, message: "Choose a clear return road, beacon flame color, and 2-digit seal pulse first." };
  }
  if (r === "RD-3" && s === "AMBER-13") {
    return { ok: true, message: "Beacon lit: Parthian caravan diverted onto Tekoa–En-Gedi (RD-3 / AMBER-13)." };
  }
  return {
    ok: false,
    message: "Signal rejected — match the clear road to the beacon from Ledger B, then use the gift and seal in Ledger D."
  };
}

export function validateGiftSeal(gold: number, frankincense: number, myrrh: number): { ok: boolean; message: string } {
  if (!Number.isFinite(gold) || !Number.isFinite(frankincense) || !Number.isFinite(myrrh)) {
    return { ok: false, message: "Enter numeric values for Gold, Frankincense, and Myrrh from the Evidence Locker." };
  }
  if (gold === 34 && frankincense === 13 && myrrh === 26) {
    return { ok: true, message: "Provision Seal cleared (34-13-26): the border crossing is open." };
  }
  return {
    ok: false,
    message: "Totals rejected — check the Case File to sum Net Gold minas, the tampered Frankincense seal digits, and Net Myrrh minas."
  };
}
