import { ESCAPE_NODES, type EscapeNode } from "./puzzleData";
import type { RecordId } from "./types";

// Repeat cases change the sentries' shifts, never the roads or travel times.
// A quiet first gate can still turn a traveller back for the wrong folio.
const shifts: Record<number, Record<string, string[]>> = {
  1: { N1: ["Hora X"], N5: ["Hora X"], N6: ["Hora XI"] },
  2: { N2: ["Hora X"], N7: ["Hora X"], N8: ["Hora XI"] }
};

const hours = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

export function hora(number: number) {
  return "Hora " + hours[number - 1];
}

// The printed patrol shifts are relative to the departure recorded in the
// gate log. Both guards and travellers keep the same interval between stops.
export function patrolNodes(watch = 0, departure = 8): EscapeNode[] {
  const changes = shifts[watch];
  if (!changes && departure === 8) return ESCAPE_NODES;
  return ESCAPE_NODES.map(node => ({
    ...node,
    hora: hora(departure + node.layer),
    patrolledHoras: (changes?.[node.id] ?? node.patrolledHoras).map(time =>
      hora(hours.indexOf(time.slice(5)) + 1 + departure - 8))
  }));
}

export function patrolSchedule(watch = 0, departure = 8) {
  return patrolNodes(watch, departure).filter(node => node.layer > 0).map(node => ({
    nodeId: node.id,
    location: node.name,
    patrolHours: node.patrolledHoras.join(", ") || "None before dawn",
    note: node.patrolNote
  }));
}

// Exactly one road is unpatrolled on each watch. If that is the couriers'
// coast road or the grain carts' well road, that escort takes the wadi instead.
export function escortRoad(record: RecordId, watch = 0): string[] {
  const preferred = record === "shelter" ? ["N5", "N7"] : ["N6", "N8"];
  const guarded = patrolNodes(watch).some(node =>
    preferred.includes(node.id) && node.patrolledHoras.includes(node.hora)
  );
  return guarded ? preferred : ["N5", "N8"];
}

export function escortFor(pathNodes: string[], watch = 0): RecordId | undefined {
  if (pathNodes.length !== 5 || pathNodes[0] !== "N0" || pathNodes[1] !== "N3" || pathNodes[4] !== "N9") {
    return undefined;
  }
  return (["shelter", "cache"] as const).find(record => {
    const [stop, crossing] = escortRoad(record, watch);
    return pathNodes[2] === stop && pathNodes[3] === crossing;
  });
}

function admits(band: string, folio: string) {
  const range = /^F-(\d+)–F-(\d+)$/.exec(band);
  const number = Number(/^F-(\d+)$/.exec(folio)?.[1]);
  return Boolean(range && Number(range[1]) <= number && number <= Number(range[2]));
}

/** The server checks each leg using the same map and rota shown to players. */
export function checkRoute(pathNodes: string[], fogActive: boolean, watch = 0, folio = "F-47", escort?: RecordId, departure = 8, guided = true) {
  const nodes = patrolNodes(watch, departure);
  const start = nodes.find(node => node.layer === 0)!;
  const border = nodes.find(node => !node.next.length)!;
  if (pathNodes.length !== border.layer + 1 || pathNodes[0] !== start.id || pathNodes[border.layer] !== border.id) {
    return { ok: false, message: `Plot every leg from ${start.id} to ${border.id} before sending the route.` };
  }
  const guides = escort === "shelter" ? "couriers" : "grain carts";
  if (escort !== undefined && escortFor(pathNodes, watch) !== escort) {
    return { ok: false, message: `The ${guides} don’t travel that road. Check their route in the archive.` };
  }

  let current = start;
  let hiddenFrom: string | undefined;
  for (let leg = 1; leg < pathNodes.length; leg++) {
    const next = nodes.find(node => node.id === pathNodes[leg]);
    if (!next || !current.next.includes(next.id) || next.layer !== leg) {
      return { ok: false, message: `Follow a marked road out of ${current.id}.` };
    }
    if (next.band && !admits(next.band, folio)) {
      return { ok: false, message: `${next.id} refused folio ${folio}.` + (guided ? " Match Ledger A to the band at the first gate." : "") };
    }
    // Each layer is exactly one hour from the last, starting at the gate log entry.
    if (!escort && next.patrolledHoras.includes(next.hora)) {
      if (!fogActive || hiddenFrom) {
        const hint = hiddenFrom
          ? `The mist already hid you at ${hiddenFrom}. It covers only one crossing.`
          : "Compare your arrival at each stop with the patrol schedule.";
        return { ok: false, message: `Patrol at ${next.id} during ${next.hora}.` + (guided || hiddenFrom ? " " + hint : "") };
      }
      hiddenFrom = next.id;
    }
    current = next;
  }
  if (escort) {
    return { ok: true, message: `The family reached the ${border.name} with the ${guides} at ${border.hora}.` };
  }
  return {
    ok: true,
    message: hiddenFrom
      ? `The mist hid the family at ${hiddenFrom}. They reached the ${border.name} safely.`
      : `The family reached the ${border.name} at ${border.hora} without meeting a patrol.`
  };
}
