import React, { useEffect, useRef, useState } from "react";
import { STORY_DECKS } from "../../shared/puzzleData";
import type { StorySlideState } from "../../shared/types";
import { sfx } from "../lib/sfx";
import { SlideAtmosphereOverlay } from "./art/SlideAtmosphereOverlay";

interface Props {
  slideState: StorySlideState;
  onPrev: () => void;
  onNext: () => void;
  onDismiss: () => void;
}

export const ComicSlideshow: React.FC<Props> = ({ slideState, onPrev, onNext, onDismiss }) => {
  const slides = STORY_DECKS[slideState.deckId];
  const current = slides[Math.min(slideState.index, slides.length - 1)];
  const isLast = slideState.index >= slides.length - 1;
  const [imgFailed, setImgFailed] = useState(false);
  const slideKeyRef = useRef(`${slideState.deckId}:${slideState.index}`);

  useEffect(() => {
    setImgFailed(false);
  }, [current.image]);

  useEffect(() => {
    const nextKey = `${slideState.deckId}:${slideState.index}`;
    if (slideKeyRef.current !== nextKey) {
      slideKeyRef.current = nextKey;
      sfx.play("slide");
    }
  }, [slideState.deckId, slideState.index]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === "Enter") {
        e.preventDefault();
        onNext();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        onPrev();
      } else if (e.key === "Escape") {
        e.preventDefault();
        onDismiss();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onNext, onPrev, onDismiss]);

  return (
    <div className="panel-reveal mx-auto flex max-w-4xl flex-col gap-2.5">
      <div
        onClick={onNext}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === " " || e.key === "Enter") {
            e.preventDefault();
            onNext();
          }
        }}
        title="Click plate to advance"
        className="desk-plate group relative aspect-video w-full cursor-pointer overflow-hidden border border-[#D89B2B]/55 bg-[#060C16]"
      >
        {!imgFailed ? (
          <img
            key={current.image}
            src={current.image}
            alt={current.title}
            onError={() => setImgFailed(true)}
            className="comic-ken-burns h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-[#091426] p-8 text-center">
            <div className="border border-[#D89B2B]/60 bg-[#060D18] px-4 py-1 font-mono text-xs uppercase tracking-[0.22em] text-[#D89B2B]">
              {current.title}
            </div>
            <p className="mt-4 max-w-xl font-serif text-xl italic text-[#F3E8CE]/90">
              {current.caption}
            </p>
          </div>
        )}

        {/* Transparent animated SVG atmosphere + subtle risograph print grain */}
        <SlideAtmosphereOverlay imagePath={current.image} />
        <div className="riso-grain pointer-events-none absolute inset-0" />

        {/* Graphic bottom gradient scrim */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060C16] via-[#060C16]/72 via-35% to-[#060C16]/25" />

        {/* Top-left crisp archival plate marker */}
        <div
          key={`loc-${slideState.deckId}-${slideState.index}`}
          className="anim-caption-rise pointer-events-none absolute left-4 top-3.5"
        >
          <span className="border border-[#D89B2B]/70 bg-[#060C16]/92 px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.24em] text-[#F3E8CE]">
            {current.location}
          </span>
        </div>

        {/* Top-right plate sequence bars */}
        <div className="pointer-events-none absolute right-4 top-3.5 flex items-center gap-1.5 border border-[#D89B2B]/35 bg-[#060C16]/85 px-2.5 py-1.5">
          {slides.map((_, idx) => (
            <span
              key={idx}
              className={`h-1 transition-all ${
                idx === slideState.index ? "w-6 bg-[#D89B2B]" : "w-2.5 bg-[#F3E8CE]/30"
              }`}
            />
          ))}
        </div>

        {/* Bottom editorial narration band */}
        <div
          key={`cap-${slideState.deckId}-${slideState.index}`}
          className="anim-caption-rise pointer-events-none absolute inset-x-4 bottom-4 border-l-2 border-[#A62127] bg-[#060C16]/94 px-5 py-3.5 shadow-[0_10px_28px_rgba(4,9,18,0.92)] backdrop-blur-sm"
        >
          <div className="flex items-center justify-between gap-3">
            <span className="font-display text-xs font-bold uppercase tracking-[0.2em] text-[#D89B2B]">
              {current.title}
            </span>
            <span className="font-serif text-[11px] italic text-[#DFCFAF]/80">
              Read aloud · Click plate to advance
            </span>
          </div>
          <p className="mt-1 font-serif text-lg leading-snug text-[#F3E8CE] md:text-xl">
            {current.caption}
          </p>
        </div>
      </div>

      {/* Archival Plate Control Strip */}
      <div className="desk-plate flex items-center justify-between px-4 py-2.5">
        <button
          type="button"
          onClick={onPrev}
          disabled={slideState.index === 0}
          className="border border-[#EFE3C8]/25 px-3.5 py-1.5 font-mono text-xs uppercase tracking-[0.14em] text-[#EFE3C8] hover:border-[#D89B2B] disabled:opacity-30"
        >
          ← Previous
        </button>

        <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#D89B2B] tabular-nums">
          Plate {slideState.index + 1} of {slides.length}
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onDismiss}
            className="px-3 py-1.5 font-mono text-xs uppercase tracking-[0.14em] text-[#DFCFAF] hover:text-[#F3E8CE]"
          >
            Skip
          </button>
          <button
            type="button"
            onClick={onNext}
            className="brass-btn px-4 py-1.5 font-mono text-xs font-bold uppercase tracking-[0.14em]"
          >
            {isLast ? "Continue →" : "Next Plate →"}
          </button>
        </div>
      </div>
    </div>
  );
};
