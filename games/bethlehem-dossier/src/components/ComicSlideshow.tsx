import React, { useEffect, useRef, useState } from "react";
import { STORY_DECKS, type StorySlide } from "../../shared/puzzleData";
import type { Casebook } from "../../shared/casebook";
import { watchPlate } from "../lib/watchNotes";
import type { StorySlideState } from "../../shared/types";
import { sfx } from "../lib/sfx";
import { SlideAtmosphereOverlay } from "./art/SlideAtmosphereOverlay";

interface Props {
  slideState: StorySlideState;
  book: Casebook;
  onPrev: () => void;
  onNext: () => void;
  onDismiss: () => void;
}

// A little two-ink skyline above the chapter heading. The notch in the wall
// and the long lower ray echo the Fish Gate in the first woodcut.
function ChapterMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 208 48" className="mx-auto h-10 w-auto max-w-full xl:h-12">
      <g fill="#863024">
        <path d="M1 45h206v1H1zm15-1 39-8v8zm39 0V28h8v-4h8v20zm18 0V16h4v3h3v-3h4v28zm13 0V29h4v3h4v-3h4v3h4v-3h4v3h4v-3h4v3h4v-3h4v15h-9v-3a9 9 0 0 0-18 0v3z" />
        <path d="M124 44V20h4v3h3v-3h4v24zm13 0V29h13v15zm0-17a6.5 6.5 0 0 1 13 0zm15 17v-9l11-3v12zm13 0v-6l28 6z" />
        <path d="M47 42q-4-8 0-20 4 12 0 20zm-7 0q-3-7 0-14 3 7 0 14zm131 0q-4-9 0-20 4 11 0 20z" />
      </g>
      <path fill="#F6E6C4" d="M76 24h2v5h-2zm51 6h2v5h-2zm13 3h2v4h-2zm-80-1h2v4h-2zm6 0h2v4h-2z" />
      <path fill="#A66620" d="m104 0 2.2 10 6.6-4.8-4.6 6.6 11.8 2.1-11.8 1.7 4.6 6.8-6.6-4.9-2.2 10.9-2.1-10.9-6.8 4.9 4.8-6.8-12-1.7 12-2.1-4.8-6.6 6.8 4.8z" />
    </svg>
  );
}

function ComicPlate({ current }: { current: StorySlide }) {
  const [imgFailed, setImgFailed] = useState(false);
  if (imgFailed) return (
    <span className="grid h-full place-items-center px-6 text-center font-display text-2xl font-bold text-[#F5DCAB]">
      {current.title}
    </span>
  );
  return (
    <span className="panel-reveal absolute inset-0">
      <img src={current.image} alt={current.title} onError={() => setImgFailed(true)}
        className="comic-ken-burns h-full w-full object-cover" />
      <SlideAtmosphereOverlay imagePath={current.image} />
    </span>
  );
}

export const ComicSlideshow: React.FC<Props> = ({ slideState, book, onPrev, onNext, onDismiss }) => {
  const slides = STORY_DECKS[slideState.deckId];
  const current = watchPlate(slideState, book);
  const isLast = slideState.index >= slides.length - 1;
  const slideKeyRef = useRef(`${slideState.deckId}:${slideState.index}`);

  useEffect(() => {
    const nextKey = `${slideState.deckId}:${slideState.index}`;
    if (slideKeyRef.current !== nextKey) {
      slideKeyRef.current = nextKey;
      sfx.play("slide");
    }
  }, [slideState.deckId, slideState.index]);

  return (
    <section aria-label="Story plates"
      className="relative isolate mx-auto w-full max-w-[min(85rem,180dvh)] rounded-[5px] bg-[#691F1B] p-1.5 font-serif shadow-[inset_0_1px_#C06D42,0_4px_#36111A,0_16px_32px_#02050BBB]">
      <div className="folio-sheet grid md:grid-cols-[minmax(0,2.22fr)_minmax(20rem,1fr)] lg:grid-cols-[minmax(0,2.22fr)_minmax(21rem,1fr)]">
        {/* Keep the button mounted between page turns so keyboard focus stays on the art. */}
        <div className="relative flex min-w-0 items-center p-2.5 md:pr-5">
          <button type="button" title="Click plate to advance" onClick={onNext}
            className="relative block aspect-video w-full overflow-hidden bg-[#0D1C2B] shadow-[0_0_0_1px_#36241b]">
            <ComicPlate key={current.image} current={current} />
          </button>
          <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 -right-5 z-10 hidden w-10 bg-[linear-gradient(90deg,transparent,#61340F33_38%,#502A0F77_49%,#FEEDC4AA_53%,#58391522_62%,transparent)] md:block" />
        </div>

        <div className="flex min-w-0 flex-col px-4 pt-2 pb-4 lg:px-[clamp(1.375rem,2vw,2rem)] lg:pt-5 lg:pb-6">
          <div aria-live="polite" aria-atomic="true" className="flex flex-1 flex-col justify-center">
            <div key={current.image} className="anim-caption-rise">
              <div className="hidden lg:block"><ChapterMark /></div>
              <p className="mt-1 text-center text-[13px] leading-tight font-semibold tracking-[0.08em] text-balance text-[#833028] lg:mt-3 xl:text-sm">
                {current.location}
              </p>
              <h2 className="mt-2 text-center text-[clamp(1.75rem,2.65vw,2.5rem)] leading-none font-bold text-balance">
                {current.title}
              </h2>
              <p className="mx-auto mt-4 max-w-[48ch] text-[clamp(1.2rem,1.76vw,1.625rem)] leading-[1.28] text-pretty first-letter:float-left first-letter:mt-[0.07em] first-letter:mr-1 first-letter:text-[2.9em] first-letter:leading-[0.8] first-letter:font-bold first-letter:text-[#8C281F]">
                {current.caption}
              </p>
            </div>
          </div>

          <nav aria-label="Turn the page" className="mt-3">
            <div className="flex items-center justify-center gap-3 text-base text-[#704425] italic">
              <span className="h-px flex-1 bg-[#906339]/50" />
              Plate {slideState.index + 1} of {slides.length}
              <span className="h-px flex-1 bg-[#906339]/50" />
            </div>
            <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-2 font-semibold">
              <button type="button" onClick={onPrev} disabled={slideState.index === 0}
                className="min-h-11 text-lg enabled:hover:underline disabled:text-[#82735F]">
                ← Previous
              </button>
              <button type="button" onClick={onDismiss}
                className="min-h-11 min-w-11 text-lg font-normal text-[#603E2D] italic hover:underline">
                Skip
              </button>
              <button type="button" onClick={onNext} className="wax-btn min-w-[8.25rem] px-3">
                {isLast ? "Continue →" : "Next Plate →"}
              </button>
            </div>
          </nav>
        </div>
      </div>
    </section>
  );
};
