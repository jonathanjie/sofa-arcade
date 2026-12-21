import { useState } from "react";
import { STORY_DECKS } from "../../shared/puzzleData";
import type { RoomState, StoryDeckId } from "../../shared/types";
import { evidenceFor } from "../lib/evidence";
import { watchPlate } from "../lib/watchNotes";
import { DeskDialog } from "./DeskDialog";

// Reconstruct the unlocked plates from the case, including for late arrivals.
// Only the reader's page number is local. No action enters the room queue.
function historyFor(state: RoomState) {
  const decks: StoryDeckId[] = ["INTRO"];
  const end = state.phase === "DEBRIEF_HISTORICITY";
  const escape = end || state.phase === "ACT_3_ESCAPE_MAP";
  if (state.phase !== "ACT_1_ONBOARDING") decks.push("LEDGERS");
  if (escape || state.phase === "TWIST_CIPHER") decks.push("ACT2_DISCOVERY");
  if (escape) decks.push("TWIST_REVEAL");
  if (escape && state.escapeState.magiRerouted) decks.push("MAGI_SAVED");
  if (end) decks.push("ESCAPE_VICTORY");
  const book = evidenceFor(state);
  return decks.flatMap(deckId => STORY_DECKS[deckId].map((_, index) =>
    watchPlate({ deckId, index, resumePhase: state.phase }, book)));
}

export function StoryBook({ state }: { state: RoomState }) {
  const [page, setPage] = useState<number | null>(null);
  if (state.phase === "LOBBY" || state.storySlide) return null;
  const plates = historyFor(state);
  const current = page === null ? null : plates[page];
  const last = plates.length - 1;
  return <>
    <button type="button" aria-haspopup="dialog" aria-label="Story so far"
      className="min-h-11 font-serif text-base text-[#F1BD6D]" onClick={() => setPage(last)}>Story so far</button>
    {current && page !== null && (
      <DeskDialog label="Story so far" onClose={() => setPage(null)}
        className="desk-plate m-auto max-h-[94dvh] w-[min(94vw,64rem)] overflow-auto p-3 font-serif text-[#F3E8CE]">
        <div onKeyDown={event => {
          event.stopPropagation();
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
          event.preventDefault();
          setPage(Math.max(0, Math.min(last, page + (event.key === "ArrowRight" ? 1 : -1))));
        }}>
          <nav className="flex items-center justify-between gap-1 border-b border-[#d89b2b55] pb-1 text-base">
            {/* Keep focus at either end so the opposite arrow still turns a page. */}
            <button type="button" className="min-h-11 px-1 aria-disabled:opacity-40" aria-disabled={!page}
              onClick={() => setPage(Math.max(0, page - 1))}>Previous</button>
            <span>{page + 1} / {plates.length}</span>
            <button type="button" className="min-h-11 px-1 aria-disabled:opacity-40" aria-disabled={page === last}
              onClick={() => setPage(Math.min(last, page + 1))}>Next</button>
            <button type="button" className="min-h-11 px-1 text-[#F1BD6D]" onClick={() => setPage(null)}>Close</button>
          </nav>
          <article className="mt-3" aria-live="polite">
            <img key={current.image} src={current.image} alt={current.title}
              className="mx-auto aspect-video max-h-[53dvh] w-full object-contain" />
            <h2 className="mt-3 font-display text-xl text-[#F1BD6D] md:text-3xl">{current.title}</h2>
            <p className="mt-1 text-base italic text-[#E3C99B]">{current.location}</p>
            <p className="mt-2 text-lg leading-snug md:text-2xl">{current.caption}</p>
          </article>
        </div>
      </DeskDialog>
    )}
  </>;
}
