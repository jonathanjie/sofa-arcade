import { useRef, useState, type PointerEvent } from "react";
import { sfx } from "../../lib/sfx";
import type { LampMark } from "../../../shared/tableWork";
import { PinNote, type LedgerDesk } from "../SharedTableNotes";

const folds = [
  { mark: "lodging", sign: "Door", ledger: "A" },
  { mark: "customs", sign: "Knot", ledger: "D" }
] as const;

export function FoldMark({ mark, label }: { mark: LampMark; label?: string }) {
  return (
    <svg role={label ? "img" : undefined} aria-label={label} aria-hidden={!label} viewBox="0 0 48 40" fill="none" stroke="currentColor" strokeLinecap="round"
      strokeLinejoin="round" className="h-10 w-12">
      {mark === "lodging" ? (
        <g strokeWidth="2">
          <path d="M6 35h36M10 34l1-16a13 13 0 0 1 26 0l1 16M16 34V18a8 8 0 0 1 16 0v16M10 18h6m16 0h5M15 9l4 4m14-4-4 4" />
          <path d="M18 33V18q0-5 5-6l6 4v17z" fill="currentColor" opacity=".3" />
          <path d="M24 11v22M18 21h4m-4 7h4m6-4h1" strokeWidth="1.5" />
        </g>
      ) : (
        <g strokeWidth="3">
          <path d="M4 31C16 34 27 5 36 9s5 23-4 21S15 4 8 12c-5 7 2 14 9 11M44 34q-11 0-16-9" />
          <path d="M9 34q5-1 7-4m11-15 4-4M20 16l6 8m-3-11 6 8" strokeWidth="1.5" />
          <path d="m8 6 4-1m23 32 4-1m-3-30 2 1M13 37l1-1" opacity=".5" />
        </g>
      )}
    </svg>
  );
}

// A clerk can work the lamp across the table without seeing the writing.
function isLit(desk: LedgerDesk, mark: LampMark) {
  return !!desk.work?.marks?.[mark] || !!desk.work?.litMarks?.includes(mark);
}

function LampTrack({ desk }: { desk: LedgerDesk }) {
  const drag = useRef<{ id: number; x: number; y: number; span: number } | null>(null);
  const [offset, setOffset] = useState(0);
  const last = useRef<Partial<Record<LampMark, number>>>({});

  function reveal(mark: LampMark, now: number) {
    if (isLit(desk, mark) || now - (last.current[mark] ?? -Infinity) < 600) return;
    last.current[mark] = now;
    sfx.play("slide");
    desk.send({ type: "TABLE_LIGHT", mark });
  }

  function start(event: PointerEvent<HTMLSpanElement>) {
    if (!event.isPrimary || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    // Each sign sits one third of the paper width from the lamp.
    const span = event.currentTarget.parentElement!.clientWidth / 3;
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, span };
  }

  function move(event: PointerEvent<HTMLSpanElement>) {
    const hold = drag.current;
    if (event.pointerId !== hold?.id) return;
    setOffset(Math.max(-hold.span, Math.min(hold.span, event.clientX - hold.x)));
  }

  function end(event: PointerEvent<HTMLSpanElement>) {
    const hold = drag.current;
    if (event.pointerId !== hold?.id) return;
    drag.current = null;
    setOffset(0);
    const dx = event.clientX - hold.x;
    // Commit on release only. Scrolling, pointer cancellation and recalling
    // the lamp while someone's finger is down must leave both marks alone.
    if (event.type === "pointerup" && Math.abs(dx) > hold.span / 2 && Math.abs(dx) > Math.abs(event.clientY - hold.y)) {
      reveal(dx > 0 ? "customs" : "lodging", event.timeStamp);
    }
  }

  return (
    <div className="relative mt-2 grid grid-cols-3 items-center border-y border-[#70512a]/30 select-none">
      <div aria-hidden="true" className="absolute inset-y-0 left-1/2 w-px bg-[#543816]/20 shadow-[1px_0_#fff8]" />
      {folds.map(({ mark, sign }, i) => (
        <button key={mark} type="button" disabled={isLit(desk, mark)} data-mark={mark}
          className={`row-start-1 flex min-h-20 flex-col items-center justify-center font-bold text-[#723b1d] enabled:active:bg-[#b76c16]/15 focus-visible:outline-2 focus-visible:outline-offset-[-2px] disabled:text-[#8c291c] ${i ? "col-start-3" : "col-start-1"}`}
          aria-label={isLit(desk, mark) ? `${sign} revealed` : `Light the ${sign.toLowerCase()}`}
          onClick={event => reveal(mark, event.timeStamp)}>
          <FoldMark mark={mark} />
          <span className={isLit(desk, mark) ? "line-through" : ""}>{sign}</span>
        </button>
      ))}
      <span data-lamp aria-hidden="true" className="relative col-start-2 row-start-1 flex h-20 touch-pan-y items-center justify-center cursor-grab active:cursor-grabbing"
        onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
        <span className="pointer-events-none absolute flex h-full w-full items-center justify-center"
          style={{ transform: `translateX(${offset}px)`, background: "radial-gradient(ellipse, #fff9bb 12%, #ffbd4944 48%, transparent 73%)" }}>
          <svg viewBox="0 0 80 66" className="w-full max-w-20" fill="none" stroke="#522915" strokeWidth="2" strokeLinejoin="round">
            <ellipse cx="39" cy="55" rx="25" ry="3" fill="#753d20" stroke="none" opacity=".25" />
            <path d="M22 34C17 19 4 27 8 36c2 6 9 6 14 4" strokeWidth="4" />
            <path d="M15 32q10-9 28-3l23-3 4 5Q57 35 54 42c-9 16-34 12-39-10Z" fill="#c77a29" />
            <path d="M17 33q16 11 43 0-3 0-7 7-23 12-36-7" fill="#f6c96e" strokeWidth="1" />
            <ellipse cx="32" cy="31" rx="11" ry="3" fill="#542814" />
            <path d="M62 27q-9-5 4-22c-2 11 10 13 1 22Z" fill="#f39123" stroke="#9f4419" strokeWidth="1.5" className="anim-torch origin-bottom [transform-box:fill-box]" />
            <path d="M64 27q-5-3 1-11 5 9-1 11" fill="#fff5ae" stroke="none" />
          </svg>
        </span>
      </span>
    </div>
  );
}

export function LampFold({ desk, guidedMode }: { desk: LedgerDesk; guidedMode: boolean }) {
  const marks = desk.work?.marks;
  const remaining = folds.filter(({ mark }) => !isLit(desk, mark));
  const reader = desk.state.table?.items.log.owner;
  return (
    <section className="folio-sheet p-4 font-serif" aria-label={guidedMode || desk.hasPage || remaining.length < 2 ? "Gate log margin" : "Soot marks"}>
      <h3 className="flex items-baseline justify-between gap-2 text-xl leading-tight font-bold text-[#812d25]">
        Along the fold
        <small className="font-mono text-xs font-normal tracking-wide uppercase">{2 - remaining.length} of 2 lit</small>
      </h3>
      {remaining.length > 0 && (desk.hasTool ? (
        <>
          <p className="mt-1 text-base leading-snug italic">Slide the lamp or tap {remaining.length === 2 ? "either mark" : `the ${remaining[0].sign.toLowerCase()}`}.</p>
          <LampTrack desk={desk} />
        </>
      ) : (
        <p className="mt-1 text-base leading-snug italic">
          {!guidedMode && <span className="faded-marks">
            {remaining.map(({ sign, mark }) => <FoldMark key={mark} mark={mark} label={sign} />)}
          </span>}
          {remaining.length === 2 ? "Two marks lie under the soot." : `The ${remaining[0].sign.toLowerCase()} is still faint.`}
          {guidedMode && " Ask the lamp keeper to light the fold, or take the oil lamp."}
        </p>
      ))}
      <div aria-live="polite">
        {!desk.hasPage && (
          <p className="mt-2 text-base leading-snug [overflow-wrap:anywhere]">
            {!guidedMode && remaining.length === 2 ? "“Carry this flame to the ink lost under soot.”" : reader
              ? <>The ink appears in <bdi>{desk.state.players[reader].name}</bdi>’s gate log. Ask them to pin each passage.</>
              : "The ink stays visible in the gate log. Anyone who takes the log can pin the passages."}
          </p>
        )}
        {folds.map(({ mark, sign, ledger }) => marks?.[mark] && (
          <article key={mark} className="pt-3 text-[17px] leading-snug">
            <h4 className="mb-1 flex items-center gap-2 font-bold text-[#812d25]">{!guidedMode && <FoldMark mark={mark} />}{sign}{guidedMode && ` · Ledger ${ledger}`}</h4>
            <p>{marks[mark]}</p>
            <PinNote desk={desk} note={mark} />
          </article>
        ))}
      </div>
    </section>
  );
}
