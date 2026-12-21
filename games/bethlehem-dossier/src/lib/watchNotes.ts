import { STORY_DECKS, type StorySlide } from "../../shared/puzzleData";
import type { Casebook } from "../../shared/casebook";
import { guided } from "../../shared/guidance";
import { hora } from "../../shared/patrols";
import type { RoomState, StorySlideState } from "../../shared/types";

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
  if (!guided(state)) return state.guidance === "MASTER_DETECTIVE"
    ? "The border admits goods by net weight. Forfeit goods travel by seal alone."
    : "Count each gift by its net weight. Where a seal was tampered with, its two figures stand for the whole kind.";
  return sealGift(state) === "Myrrh"
    ? "Total the net weights of gold and frankincense separately. For myrrh, copy the two digits from the tampered seal."
    : "Total the net weights of gold and myrrh separately. For frankincense, copy the two digits from the tampered seal.";
}

export function pressMark(state: RoomState) {
  return state.guidance === "MASTER_DETECTIVE" ? "The tail alone takes ink." : "Test impressions · R-42 → 2   K-70 → 0";
}
