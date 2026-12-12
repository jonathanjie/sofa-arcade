import type { TrayId } from "./types";
import { TRAY_META, TWIST_CIPHER } from "./puzzleData";

export function decodeWithDials(ciphertext: string, dials: [number, number, number, number]): string {
  let idx = 0;
  return ciphertext
    .split("")
    .map((ch) => {
      if (ch < "A" || ch > "Z") return ch;
      const shift = dials[idx % 4] ?? 0;
      idx += 1;
      const code = ((ch.charCodeAt(0) - 65 - shift) % 26 + 26) % 26;
      return String.fromCharCode(65 + code);
    })
    .join("");
}

export function validateAct1(dispatchId: string): { ok: boolean; message: string } {
  const code = dispatchId.trim().toUpperCase();
  if (!code) {
    return { ok: false, message: "Select a Dispatch ID from the Desk Blotter before pinning." };
  }
  if (code === "DISP-53") {
    return { ok: true, message: "Logged DISP-53: Fish Gate, crimson wax, Hora III, 12 drachmae, Star-8." };
  }
  return {
    ok: false,
    message: "Dispatch rejected — verify Gate, Wax, Watch Hour, Weight, and Seal Mark across both shift sheets."
  };
}

export function validateTrayPin(tray: TrayId, rawCode: string): { ok: boolean; message: string; label?: string } {
  const code = rawCode.trim().toUpperCase();
  if (!code) {
    return { ok: false, message: `Select or enter a finding code for Tray ${tray} before pinning.` };
  }
  const meta = TRAY_META[tray];
  if (code === meta.expectedCode) {
    return { ok: true, message: `Logged: ${meta.pinnedLabel}`, label: meta.pinnedLabel };
  }
  const hints: Record<TrayId, string> = {
    A: "Folio mismatch — reconcile the 24-Denarii warrant (Ledger D) and post-sunset billeting (Ledger C).",
    B: "Beacon mismatch — sight 90° counter-clockwise from LE-5 set to Bethlehem's 195° bearing (Ledger A).",
    C: "Watch mismatch — check when Hebrew Watch 2 begins on Ledger B's backplate, add 2h + 1h walk, and verify gear.",
    D: "Seal mismatch — compare Gross − Net on the scale against Ledger C's tare weights (6m Gold, 4m cedar)."
  };
  return { ok: false, message: hints[tray] };
}

export function validateTwist(rawPhrase: string): { ok: boolean; message: string } {
  const normalized = rawPhrase.trim().toUpperCase().replace(/[^A-Z]/g, "");
  const expected = TWIST_CIPHER.expectedPlaintext.replace(/[^A-Z]/g, "");
  if (normalized === expected) {
    return { ok: true, message: "Red Seal broken: SEIZE CHILD AT DAWN." };
  }
  return {
    ok: false,
    message: "Cipher garbled — dial the final digit of Ledgers A, B, C, and D in sequence."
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
    message: "Signal rejected — match the clear road for Beacon B-31 (105°) with the Flame and 2-digit Seal from Ledger D."
  };
}

export function validateEscapePath(pathNodes: string[], fogActive: boolean): { ok: boolean; message: string } {
  const joined = pathNodes.join("->");
  if (joined === "N0->N3->N5->N8->N9") {
    return { ok: true, message: "Route cleared: Bethlehem → Adullam → Marisa → Wadi Besor → Brook of Egypt." };
  }
  if (fogActive && (joined === "N0->N3->N6->N8->N9" || joined === "N0->N3->N5->N7->N9")) {
    return { ok: true, message: "Under cover of mist, the family cleared patrol lines to the Brook of Egypt." };
  }
  if (pathNodes[1] && pathNodes[1] !== "N3") {
    return { ok: false, message: `Checkpoint at ${pathNodes[1]} refused Folio F-47 — check Layer-1 Folio Bands.` };
  }
  return {
    ok: false,
    message: "Patrol ahead — depart N0 at Hora VIII, advance one hour per stage, and cross outside watch hours."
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
