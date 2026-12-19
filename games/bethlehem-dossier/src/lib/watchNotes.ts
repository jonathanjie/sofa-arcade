import { STORY_DECKS, type StorySlide } from "../../shared/puzzleData";
import type { Casebook } from "../../shared/casebook";
import { hora } from "../../shared/patrols";
import type { RoomState, StorySlideState, TrayId } from "../../shared/types";

// The story plates, durations and controls are shared by TV and phone.
// A detail glimpsed in the first scene turns up again in a witness's letter.
export function watchPlate(slide: StorySlideState, book: Casebook): StorySlide {
  const { deckId, index } = slide;
  const plates = STORY_DECKS[deckId];
  const original = plates[Math.min(index, plates.length - 1)];
  if (!book.edition) return original;
  const linen = book.edition === 1;
  if (deckId === "INTRO" && index === 0) {
    return { ...original, caption: linen
      ? "A weaver is winding the last of her linen when the eastern riders call up to the watch. Where, they ask, is the newborn King of the Jews?"
      : "A potter’s daughter whistles through a little clay bird. The riders stop. They have followed a star to Jerusalem in search of the newborn King of the Jews." };
  }
  if (deckId === "ACT2_DISCOVERY") {
    return { ...original, caption: linen
      ? "In the lower room, a shepherd finds the child beside a stone manger. The weaver is stitching Joseph’s torn sandal with the last thread from her loom."
      : "The shepherds find the child on the lower terrace. Beside the stone manger lies a clay sparrow, still warm from a little girl’s hand." };
  }
  if (deckId === "MAGI_SAVED") {
    return { ...original, title: linen ? "Fire Above Ziph" : "Fire at the Salt Sea",
      location: "JUDEAN HILLS · BEARING " + (book.survey - 90) + "°",
      caption: linen
        ? "A violet pulse rises from B-38. The last camel turns toward the wilderness of Ziph just as the king’s riders reach the fork."
        : "On the ridge, B-24 answers in amber. The scholars turn due east, down the long track to the Salt Sea." };
  }
  if (deckId === "ESCAPE_VICTORY" && index === 0) {
    return { ...original, location: "SOUTHERN CANYON · " + hora(book.arrival + 3).toUpperCase(),
      caption: linen
        ? "One stitch comes loose on the stony descent. Joseph winds the thread around his heel and leads the donkey down."
        : "The clay bird knocks against a cup in Joseph’s pack. He wraps it in his cloak. Above them a sentry’s torch moves on." };
  }
  return original;
}

// This rule is only shown after the manifest has been opened.
export function sealGift(state: RoomState) {
  return state.pinnedFindings.D?.code.startsWith("M-") ? "Myrrh" : "Frankincense";
}

export function provisionNote(state: RoomState) {
  return sealGift(state) === "Myrrh"
    ? "Total the net weights of gold and frankincense separately. For myrrh, copy the two digits from the tampered seal."
    : "Total the net weights of gold and myrrh separately. For frankincense, copy the two digits from the tampered seal.";
}

export function ledgerHint(tray: TrayId, tier: number, book: Casebook) {
  const { rate, edition, survey, arrival } = book;
  const delay = arrival - 6;
  const prompts = {
    A: [
      "Ask the manifest clerk for the tariff. The gate clerk knows where late arrivals slept.",
      "Set the rate on the abacus. Look for a carpenter from Nazareth in the lower quarter who owes the number of shekels shown.",
      `24 ÷ ${rate} = ${24 / rate} shekels. The upper inn was full. Only ${["F-47", "F-58", "F-63"][edition]} matches the debt, the trade and Zone S.`
    ],
    B: [
      "Find the survey of Bethlehem Ridge in the margin of the census roll.",
      `Turn the Lion to ${survey}°. Read the Bull a quarter turn counterclockwise from there.`,
      `${survey}° − 90° = ${survey - 90}°. The beacon above TA-2 is ${["B-31", "B-38", "B-24"][edition]}.`
    ],
    C: [
      "Ask the star reader when the Middle Watch starts. The conversion is on the back of the dial.",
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
