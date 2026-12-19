import type { RoomState } from "../../shared/types";

// The installed client only renders the material projected for this viewer.
// No answer key or cross-watch casebook is needed in the browser bundle.
export function evidenceFor(game: RoomState) {
  return game.material!.book;
}

export function dispatchesFor(game: RoomState) {
  return game.material!.dispatches;
}

export function cipherFor(game: RoomState) {
  return game.material!.cipher;
}
