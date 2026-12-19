import type { Casebook } from "./casebook";
import { hora } from "./patrols";
import type { TrayId } from "./types";

export function ledgerHint(tray: TrayId, tier: number, book: Casebook, shared = false) {
  const { rate, edition, survey, arrival } = book;
  const delay = arrival - 6;
  const prompts = {
    A: [
      shared ? "Check the Silver tariff and the note in the gate log. Use the guild roll to restore missing trades."
        : "Ask the manifest clerk for the tariff. The gate clerk knows where late arrivals slept.",
      "Set the rate on the abacus. Look for a carpenter from Nazareth in the lower quarter who owes the number of shekels shown.",
      `24 ÷ ${rate} = ${24 / rate} shekels. The upper inn was full. Only ${["F-47", "F-58", "F-63"][edition]} matches the debt, the trade and Zone S.`
    ],
    B: [
      shared ? "Take the Ridge survey. Which bearing marks the cairn?"
        : "Find the survey of Bethlehem Ridge in the margin of the census roll.",
      `Turn the Lion to ${survey}°. Read the Bull a quarter turn counterclockwise from there.`,
      `${survey}° − 90° = ${survey - 90}°. The beacon ${shared ? "in the register" : "above TA-2"} is ${["B-31", "B-38", "B-24"][edition]}.`
    ],
    C: [
      shared ? "Compare the Night watches slip with Amos’s account. When did the Middle Watch begin?"
        : "Ask the star reader when the Middle Watch starts. The conversion is on the back of the dial.",
      "Count from Hora V to the flash, then add an hour for the walk to the South Gate.",
      `Hora V + ${delay} + 1 = ${hora(arrival)}. The lantern, barley straw and unbranded grey donkey identify ${["CAVE-06", "CAVE-04", "CAVE-02"][edition]}.`
    ],
    D: [
      "Ask the gate clerk to light the customs note. Which chests should weigh more when empty?",
      "Subtract net from gross. A gold chest weighs six minas empty. For any other gift, expect only four.",
      [
        "CHEST-5 weighs 19 − 13 = 6 minas empty. The extra two are under the frankincense. Log F-13.",
        "CHEST-6 weighs 18 − 12 = 6 minas empty. The extra two are under the myrrh. Log M-12.",
        "CHEST-2 weighs 20 − 14 = 6 minas empty. The extra two are under the frankincense. Log F-14."
      ][edition]
    ]
  };
  return prompts[tray][tier];
}
