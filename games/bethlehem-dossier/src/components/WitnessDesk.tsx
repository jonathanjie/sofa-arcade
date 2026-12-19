import { HintButton } from "./HintDesk";
import { useInquiries } from "./Inquiries";
import { useState } from "react";
import { hora } from "../../shared/patrols";
import type { RoomState } from "../../shared/types";
import type { Send } from "../lib/roomClient";
import { sfx } from "../lib/sfx";
import { DeskDialog } from "./DeskDialog";

type Props = { state: RoomState; send: Send; error?: string };

function showResult(node: HTMLElement | null) {
  node?.scrollIntoView({ block: "nearest", behavior: "instant" });
}

function EastRidge() {
  return (
    <svg viewBox="0 0 132 52" aria-hidden="true" className="w-28 shrink-0">
      <path d="M1 50Q8 3 66 2Q124 3 131 50Z" fill="#192a40" stroke="#9b6232" strokeWidth="2" />
      <path d="M4 47Q24 46 39 34T72 30Q92 40 128 45L130 50H3Z" fill="#b2703d" />
      <path d="M10 49Q70 46 87 34Q110 25 127 44L130 50H10Z" fill="#e5bf7c" />
      <path d="M68 50V34Q74 23 82 33V44H91V33H103V50Z" fill="#442822" />
      <path d="M87 50V44A4 4 0 0 1 95 44V50M72 36H76V40H72Z" fill="#ffda8b" />
      <path d="M49 9L51 19L61 21L51 23L49 33L47 23L37 21L47 19Z" fill="#fff1bb" />
      <path d="M42 14L45 17M56 14L53 17M43 27L45 25M53 25L55 27M80 13H82M65 23H67M94 20H96M28 28H30M111 27H113"
        stroke="#ffe9a2" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

// This slip stays open as the two witnesses' accounts arrive. Their text
// comes exclusively from public pins. The clerk can sketch a guess first.
export function WitnessDesk({ state, send, error }: Props) {
  const { active, show } = useInquiries();
  const open = active === "witness";
  const [choice, setChoice] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const { notes, flash } = state.tableWork!;
  const ready = notes.hours && notes.witness;
  const close = () => { show(null); setSubmitted(false); };
  return (
    <>
      <button type="button" data-open-witness aria-haspopup="dialog" onClick={() => show("witness")}
        className="flex min-h-11 w-full items-center justify-between gap-2 border-b border-[#d6b47455] px-1 py-1 text-left text-lg leading-tight font-semibold text-[#f8eac8]">
        Ridge flash
        <em className="text-right text-base font-normal text-[#f6c27b]">
          {flash ? `${hora(flash.hour)} verified` : ready ? "When did it happen?" : `${Number(!!notes.hours) + Number(!!notes.witness)} of 2 notes`}
        </em>
      </button>
      {open && !state.paused && !state.storySlide && (
        <DeskDialog label="Ridge flash" className="folio-sheet star-record" onClose={close}>
          <article>
            <header>
              <span>East ridge · Testimony</span>
              <HintButton topic="FLASH" />
              <button type="button" onClick={close}>Close</button>
            </header>
            <div className="star-statement">
              <div className="flex items-end justify-between gap-2">
                <h2>Ridge flash</h2>
                <EastRidge />
              </div>
              <p className="mt-3">The gate clerk put two events under one hour. When did Amos see the flash?</p>
              {(["hours", "witness"] as const).map(id => {
                const note = notes[id];
                const title = id === "hours" ? "Night watches" : "Amos’s account";
                const owner = state.table?.items[id].owner;
                return (
                  <div key={id}>
                    <h3>{title}{note && <> · <bdi>{note.by}</bdi></>}</h3>
                    <p>{note ? note.text : owner
                      ? <>Ask <bdi>{state.players[owner].name}</bdi> to pin this slip.</>
                      : "Take this slip from the table and pin it."}</p>
                  </div>
                );
              })}
            </div>
            {flash ? (
              <p data-signed-flash role="status" className="star-signed" ref={showResult}>
                <strong>Flash · {hora(flash.hour)}</strong>
                <em>Verified by <bdi>{flash.by}</bdi></em>
                The lamp keeper can mark the gate arrival one hour later.
              </p>
            ) : (
              <form onSubmit={event => {
                event.preventDefault();
                if (choice && ready) {
                  setSubmitted(true);
                  send({ type: "TABLE_FLASH", hour: choice });
                }
              }}>
                <div role="group" aria-label="Hour of the flash" className="my-3 grid grid-cols-4 gap-px bg-[#8e704e]/35">
                  {Array.from({ length: 12 }, (_, i) => i + 1).map(hour => (
                    <button key={hour} type="button" data-flash-hour={hour} aria-label={hora(hour)}
                      aria-pressed={choice === hour}
                      className="min-h-11 bg-[#f7edd8] text-lg font-semibold aria-pressed:bg-[#812d25] aria-pressed:text-[#fff2d4]"
                      onClick={() => { sfx.play("click"); setSubmitted(false); setChoice(hour); }}>
                      {hora(hour).slice(5)}
                    </button>
                  ))}
                </div>
                {submitted && error && <p className="star-error mb-2" role="alert" ref={showResult}>{error}</p>}
                <button type="submit" data-sign-flash disabled={!choice || !ready}
                  className="wax-btn min-h-11 w-full py-1 disabled:opacity-60">
                  {!ready ? "Both notes needed" : choice ? `Sign the flash at ${hora(choice)}` : "Choose the hour"}
                </button>
              </form>
            )}
          </article>
        </DeskDialog>
      )}
    </>
  );
}
