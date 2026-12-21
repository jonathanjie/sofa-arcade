import { chestAllowance, cipherFor, dispatchesFor, evidenceFor, type Casebook } from "./casebook";
import { clearedWorkshop } from "./dispatchWork";
import { canReadHint, isHintStage, type HintStage } from "./guidance";
import { checkRoute, hora, patrolNodes } from "./patrols";
import { POST, ROADS } from "./roadRoster";
import { roadReading } from "./roadWork";
import { beaconOil, guildMark, GUILD_FOLIOS } from "./tableWork";
import type { RoomState } from "./types";
import { archiveAnswer, findingsFor, giftAmounts, matchingPackets, signalFor, suspect } from "./validation";

// Only one step is sent to the requesting phone. Never project all three
// because a different clerk or an earlier visit opened the same page.
export function requestedHint(game: RoomState, viewer?: string): Record<string, string> {
  const page = viewer && game.hintReads?.[viewer];
  if (!page || !viewer) return {};
  const { key, hand } = page;
  if (hand && game.table?.items[hand.id].gen !== hand.gen) return {};
  const [stage, tier] = key.split("-");
  if (!isHintStage(stage) || !canReadHint(game, viewer, stage)) return {};
  return { [key]: steps(game, stage)[Number(tier) - 1] };
}

type Steps = [nudge: string, connection: string, answer: string];

function impression(glyph: string) {
  return glyph === "Star-8" ? "Eight-pointed star" : glyph === "Star-6" ? "Six-pointed star" : glyph;
}

function oilAccount(book: Casebook) {
  const { stored, received } = beaconOil(book.edition);
  const jars = stored + received - 1;
  return `${stored} + ${received} − 1 = ${jars} sound jars. Open the ${jars >= 4 ? "dusk" : "dawn"} roll.`;
}

function safeRoad(game: RoomState, book: Casebook) {
  const watch = game.escapeState.watch;
  const folio = findingsFor(book).A.code;
  const nodes = patrolNodes(watch, book.arrival);
  // The unaided road is always available, even with no archive passes.
  const paths = ROADS.map(road => ["N0", "N3", ...POST[road].stops, "N9"]);
  const road = paths.find(path => checkRoute(path, false, watch, folio, undefined, book.arrival).ok)!;
  const times = road.map(id => id + " · " + nodes.find(n => n.id === id)!.hora.slice(5));
  return `${folio} passes N3. Travel alone, one hour per leg. ${times.join(" → ")}. No patrol meets you at these hours.`;
}

function appeal(game: RoomState) {
  const work = game.tableWork!;
  const slips = Object.values(work.weighings ?? {});
  const detain = slips.find(c => c.gross - c.net > chestAllowance(c.category));
  const free = slips.find(c => detain && c.gross - c.net === detain.gross - detain.net &&
    c.gross - c.net <= chestAllowance(c.category));
  if (detain && free && work.notes.customs) {
    return `Both boxes weigh six empty. Release ${free.id} (${free.seal}), allowed six for gold. Detain ${detain.id} (${detain.seal}), allowed only four.`;
  }
  if (game.phase === "TWIST_CIPHER") return "The ledgers closed before the evidence was complete. Leave this optional petition unsigned and finish the press.";
  if (!work.notes.customs) return "Light the knot on the oil lamp. Pin the customs note from the gate log. Come back with the signed weighings.";
  if (!free && !slips.some(c => c.category === "Gold")) return "Weigh CHEST-1 and pin its weighing on the manifest. Its gold box weighs six empty. Find another box of that weight.";
  return "Pin the weighings for the resin, tears, oil and balm on the manifest. Compare them to the gold box. Reopen this hint once they’re signed.";
}

function steps(game: RoomState, stage: HintStage): Steps {
  const book = evidenceFor(game);
  const { rate, survey, arrival, slip, edition } = book;
  const shared = !!game.table;
  const found = findingsFor(book);
  const flash = `Hora V + ${arrival - 6} = ${hora(arrival - 1)}`;
  const lodging = shared ? "Light the door with the oil lamp, then read the gate log." : "Light the faded ink in Ledger C.";
  const census = `24 ÷ ${rate} = ${24 / rate} shekels. The inn was full. The Nazareth carpenter in Zone S with that debt is ${found.A.code}.`;
  const sighting = `Lion ${survey}° − 90° = Bull ${survey - 90}°. ${shared ? oilAccount(book) + " " : ""}File ${found.B.code}.`;
  const stall = `${flash}. Another hour on foot gives ${hora(arrival)}. The olive-oil lantern, barley straw and unbranded grey donkey identify ${found.C.code}.`;
  switch (stage) {
    case "GATE": case "WAX": {
      const gate = stage === "GATE";
      const ids = matchingPackets(game)[gate ? "gate" : "wax"].map(d => d.id.slice(5));
      const torn = game.dispatchWork?.repairs.some(p => p.slip === (gate ? "gate" : "wax") && !p.signed);
      const marks = gate ? `${slip.gate}, ${slip.hour}, ${slip.weight} drachmae` : `${slip.wax.toLowerCase()} wax with ${slip.glyph === "Star-8" ? "an" : "a"} ${impression(slip.glyph).toLowerCase()}`;
      return [
        gate ? "An envelope can reach the right gate at the wrong time. Which details did the watchman record?" :
          "A dyer could copy a colour. What else would a forger need?",
        (gate ? "Keep only envelopes with the same gate, hour and weight." : "Keep only seals that match both colour and impression.") +
          (torn ? " Open the damaged dispatches on the Table to restore torn entries." : shared ? " Compare them in Packets." : " Compare them on the TV."),
        `Seal ${ids.join(" and ")}. Both show ${marks}. File this report.`
      ];
    }
    case "TRAY_A": return [
      "Look closely at the units beside the two sums. Would the same debt look different to a Roman clerk?",
      (shared ? "The silver tariff in Loose slips gives the rate for the abacus. " : "Use the tariff in Ledger D on the abacus. ") +
        lodging + " Compare town, trade and lodging.",
      census + (game.damagedRoll && !game.tableWork?.census ? " The guild roll under Leads restores the missing trades." : "")
    ];
    case "TRAY_B": return [
      "The mane and the horns are different landmarks. Which one stays above the cairn?",
      (shared ? "Find the ridge survey in Loose slips. " : "Find the ridge survey in Ledger A. ") +
        "Set the Lion to its bearing on the astrolabe. Read the Bull 90° counterclockwise." +
        (shared ? " Check that angle in Leads → Beacon register." : ""),
      sighting
    ];
    case "TRAY_C": return [
      "Amos saw the light from a distance. Would a gate clerk have recorded that same moment?",
      (shared ? "In Loose slips, compare Amos’s account with Night watches. " : "Read Night watches on the back of Ledger B’s dial. ") +
        "Count from Hora V to the flash. Add an hour for the walk. " +
        (shared ? "Mark the arrival on the oil lamp’s Hour tab, then compare stalls."
          : "Mark the arrival on the Hour tab, then compare stalls."),
      stall
    ];
    case "TRAY_D": {
      const box = suspect(book);
      return [
        "A porter carries something the merchant never sells. Is it included in both weights?",
        (shared ? "Light the knot with the lamp. Read the rule in the gate log. " : "Reveal the customs rule in Ledger C. ") +
          "Subtract net cargo from the loaded weight on the scales. Compare the difference to that gift’s allowance.",
        `${box.id} weighs ${box.gross} − ${box.net} = ${box.gross - box.net} minas empty. ${box.category} allows only ${chestAllowance(box.category)}. Log ${box.seal}.`
      ];
    }
    case "LAMP": return [
      "Soot obscures two marks. Where have you seen the same door and knot?",
      shared ? "Light each mark with the oil lamp. Read the fold in the gate log. Both passages stay legible after you put the lamp down."
        : "Pin the lamp open in Ledger C. Match the door and knot with the other ledgers.",
      "The door tells you to use Zone S for late arrivals in the census. The knot allows six minas for an empty gold chest and four for the others." +
        (shared ? " Pin both passages in the gate log." : "")
    ];
    case "SURVEY": return [
      game.damagedRoll ? "Count the stones in each stack. The milepost stands alone." : "Who else mentions a cairn? The angle describes a landmark as seen from Jerusalem.",
      (game.damagedRoll ? "Look for three stones together. " : "") +
        "Pin the survey. The star chart’s mane is the Lion on the astrolabe. Align it with the cairn.",
      `Align the Lion at ${survey}°. Read the Bull at ${survey - 90}°. The beacon register turns that bearing into a chart entry.`
    ];
    case "TARIFF": return [
      "Read the names of both currencies. Where have you seen one written beside an unpaid sum?",
      "Pin the rate for the census. Set that many denarii to the shekel on the abacus. " + lodging,
      `Use ${rate} on the abacus. A 24 denarii debt is ${24 / rate} shekels. Check the census for that debt and compare the lodging rule.`
    ];
    case "HOURS": case "WITNESS": return [
      stage === "HOURS" ? "Which witness tells time by the name of a watch?" : "Amos and the clerk count the night in different ways.",
      "Pin Night watches and Amos’s account. Count from the start of the Middle Watch. The oil lamp’s Hour tab records the arrival, one hour after the flash.",
      `${flash}. Add the one-hour walk to reach ${hora(arrival)}. Mark that arrival on the oil lamp’s hour strip.`
    ];
    case "CIPHER": {
      const settings = cipherFor(game).order.map(tray => `${tray} · ${found[tray].code} → ${found[tray].code.slice(-1)}`);
      return [
        "A long file number leaves room for only one mark on a ring. Which end of the number survives?",
        "Set each ring to the last digit of the code above it. Read the letters on this press from left to right.",
        settings.join("   /   ") + ". Turn the rings, then open the order."
      ];
    }
    case "ROUTE": return [
      "The first guard checks papers. Which number would you show him?",
      "Find the band containing Ledger A’s folio. Depart at Ledger C’s hour. Add one hour per leg. A patrol blocks a stop only if you arrive at the same hour.",
      safeRoad(game, book)
    ];
    case "SIGNAL": {
      const { trail, chest, colour } = signalFor(book);
      return [
        "Several roads are clear. Look for an old friend among the beacon marks.",
        "Choose the clear road matching Ledger B. Ledger D’s gift determines the flame and its seal gives the two pulse digits.",
        `${trail.beacon} marks ${trail.name} (${trail.code}). ${chest.category} calls for ${colour}. Pulse ${chest.seal.slice(2)} from ${chest.seal}.`
      ];
    }
    case "GIFTS": return [
      "The customs officer seized one kind of gift. Would the border clerk still have it to weigh?",
      "Add net weights for each kind. For the gift flagged in Ledger D, use the two seal digits in place of the entire sum.",
      ["Gold", "Frankincense", "Myrrh"].map(gift => {
        const { amounts, sealed, total } = giftAmounts(book, gift);
        return gift + (sealed ? ` · seal ${found.D.code}` : " · " + amounts.join(" + ")) + " = " + total;
      }).join(". ") + "."
    ];
    case "SHELTER": {
      const names: Record<string, string> = { P: "Palm", J: "Jar", R: "Reed", D: "Dove" };
      const answer = [...archiveAnswer("shelter", book)].map(mark => names[mark]);
      const tallow = book.gates.find(row => row.lamp === "Tallow Lamp")!.hour;
      return [
        ["If Reed signed before Dove, can Dove be first?", "How much room must there be before Jar?", "Fold the roster between lines two and three. Which marks should touch?"][edition],
        ["Dove must be last. Leave a space between Palm and Jar.", "Jar and Reed occupy the last two lines. Leave a space between Palm and Reed.", "Jar and Palm are mirror images. Reed must fit immediately after Jar."][edition] +
          " Label the lines V to VIII. Count from the tallow lamp to the key.",
        answer.slice(0, 4).join(" → ") + `. Tallow at ${tallow}. ${["One hour later", "One hour earlier", "Two hours later"][edition]} the key goes to ${answer[4]}.`
      ];
    }
    case "CACHE": {
      const load = book.chests.reduce((sum, c) => sum + c.net, 0) / 3;
      const pairs = archiveAnswer("cache", book).match(/../g)!;
      return [
        "All three crews are equally hungry. How much grain should reach each one?",
        "Divide the total by three. Pair the heaviest sack first. The Mill gets Myrrh Oil and the Well refuses gold.",
        `${load * 3} ÷ 3 = ${load} minas each. ` + pairs.map((pair, i) => ["Mill", "Well", "Oven"][i] + " · " + [...pair].join(" & ")).join(". ") + "."
      ];
    }
    case "GUILD": {
      const mason = book.census.find(c => c.trade === "Stonemason")!;
      const sign = guildMark(GUILD_FOLIOS.indexOf(mason.folio), edition);
      return [
        "The lintel and the chisel belonged to the same man. Each preserves only part of his mark.",
        "Keep the two forks pointing the right way. Count the crossbars to distinguish them.",
        `The branch goes ${sign.left ? "left" : "right"} with ${sign.double ? "two crossbars" : "one crossbar"}. The mason signed ${mason.folio}.`
      ];
    }
    case "OIL": return [
      "Which jars could still hold oil at sunset?",
      "Add the delivery to the stock, then take away the broken jar. Four or more sound jars means dusk.",
      oilAccount(book)
    ];
    case "FLASH": return [
      "The witness saw the sky light up before he took a single step.",
      "Pin Night watches and Amos’s account from Loose slips. Start at Hora V. Leave the walk out of this report.",
      game.tableWork?.notes.hours && game.tableWork.notes.witness
        ? `${flash}. Mark ${hora(arrival - 1)} for the flash.`
        : "You need two signed notes before you can file. Pin Night watches and Amos’s account from Loose slips. The hour will be here when both arrive."
    ];
    case "APPEAL": return [
      "What would the two porters carry if the goods were unloaded?",
      "Pin the knot’s rule from the gate log and sign the weighings from the manifest. Find equal empty weights with different allowances.",
      appeal(game)
    ];
    case "WADI": case "COAST": case "WELL": {
      const road = stage === "WADI" ? "wadi" : stage === "COAST" ? "coast" : "well";
      const post = POST[road];
      const guard = roadReading(game, road, "patrol");
      const guide = roadReading(game, road, "guide");
      return [
        "The runner passed two landmarks. Their order fixes the address. Where along that road does the letter change hands?",
        `Match both landmarks. Start at the stall hour and count ${post.leg} legs to the post. Check patrols and escorts at both stops.`,
        `${post.stops.join(" → ")}. ${hora(arrival)} + ${post.leg} = ${hora(arrival + post.leg)}. Give it to ${roadReading(game, road, "recipient")}. Patrol · ${guard}. Travel ${guide === "shelter" ? "with couriers" : guide === "cache" ? "with grain carts" : "alone"}.`
      ];
    }
    case "ACCUSE": {
      const work = game.dispatchWork!;
      const last = work.workshops.find(name => !work.traces.some(t => t.signed?.answer === name));
      return [
        "The four witnesses have been clearing people. Whose name never came up?",
        "Cross out the workshop named on each of the four signed statements.",
        `Accuse ${last}. Every other workshop has a signed alibi.`
      ];
    }
    default: {
      const i = Number(stage.slice(-1));
      if (stage.startsWith("TRACE_")) {
        const name = clearedWorkshop(game, i);
        return [
          "Find the one workshop that could not have made the copy.",
          ["Count each pair as two cakes. The copy took three.", "Count two hours after each arrival. Who left before Hora IV?",
            "The seal must fit from edge to edge. Double the radius.", "The porter stayed on the west side."][i],
          `Clear ${name}. ` + ["One pair gives only two cakes.", "A visit starting at I ended at III.",
            "Three fingers cannot hold a four-finger seal.", "The porter never reached the east bank."][i]
        ];
      }
      const repair = game.dispatchWork!.repairs[i];
      const packet = dispatchesFor(game).find(p => p.id === repair.packet)!;
      const value = repair.field === "glyph" ? impression(packet.glyph) : String(packet[repair.field]).replace(" (Night)", "");
      const approach = {
        gate: "Match the toll to the trade of the people at that gate.",
        weight: "Subtract the weight of a single sleeve from the combined load.",
        hour: "The notch count gives the hour the sentry checked. Move one hour toward the arrival.",
        glyph: "Each straight stroke leaves two points. Curved strokes meet to form a crescent.",
        wax: i === 7 ? "Take off one coin for string. Divide the rest between two cakes." :
          i === 9 ? "Cross out the two pots still on the shelf." : "Match the trapped pigment to the dyer’s colour."
      }[repair.field];
      return [
        `Read the surviving fragment for packet ${repair.packet.slice(5)}. Which detail can you reconstruct?`,
        approach,
        `Restore ${repair.title.toLowerCase()} on ${repair.packet.slice(5)} · ${value}${repair.field === "weight" ? " drachmae" : ""}.`
      ];
    }
  }
}
