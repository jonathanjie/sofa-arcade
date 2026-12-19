import { guided } from "../../shared/guidance";
import { pressMark } from "../lib/watchNotes";
import React from "react";
import { cipherFor } from "../lib/evidence";
import { decodeWithDials } from "../../shared/puzzleData";
import { heldItem } from "../../shared/tableTypes";
import type { RoomState } from "../../shared/types";
import { sfx } from "../lib/sfx";
import { Tumbler } from "./CipherPress";

export { CipherPress } from "./CipherPress";

interface Props {
  state: RoomState;
  playerId: string;
  onTurn: (index: number, step: -1 | 1) => void;
  onSubmit: (phrase: string) => void;
}

const TurnKey: React.FC<{ up?: boolean; ring: string; turn: () => void; disabled: boolean }> = ({ up, ring, turn, disabled }) => (
  <button
    type="button"
    aria-label={`${up ? "Increase" : "Decrease"} Ring ${ring}`}
    onClick={turn}
    disabled={disabled}
    className="group flex min-h-11 w-full touch-manipulation items-center justify-center rounded-md focus-visible:outline-2 focus-visible:outline-[#fff7dc] disabled:opacity-30"
  >
    <span className="flex h-8 w-4/5 max-w-16 items-center justify-center rounded-[6px] bg-linear-to-b from-[#344256] to-[#101927] text-[#ffe1a0] shadow-[inset_0_1px_1px_#b2a588,0_2px_0_#070c14,0_3px_2px_#432403] group-hover:brightness-125 group-active:translate-y-[2px] group-active:shadow-[inset_0_2px_5px_#030914]">
      <svg viewBox="0 0 32 14" className={`h-4 w-9 ${up ? "" : "rotate-180"}`} fill="currentColor" aria-hidden="true">
        <path d="M5 12 16 2l11 10-11-4Z" />
        <path d="M0 7h4m24 0h4" stroke="currentColor" opacity=".6" />
      </svg>
    </span>
  </button>
);

function SwipeDrum({ value, turn }: { value: number; turn: (step: -1 | 1) => void }) {
  const drag = React.useRef<{ pointer: number; startX: number; y: number; remaining: number } | null>(null);
  const limit = 3;
  const pitch = 26;

  function roll(event: React.PointerEvent<HTMLDivElement>) {
    const held = drag.current;
    if (!held || event.pointerId !== held.pointer || !held.remaining) return;
    const travel = held.y - event.clientY;
    if (held.remaining === limit && Math.abs(event.clientX - held.startX) > Math.abs(travel)) return;
    // A single fast swipe can cross several notches between pointer events.
    // Send relative steps so another clerk's turn never gets overwritten.
    const steps = Math.min(held.remaining, Math.floor(Math.abs(travel) / pitch));
    const direction = travel > 0 ? 1 : -1;
    held.y -= direction * steps * pitch;
    held.remaining -= steps;
    for (let i = 0; i < steps; i++) turn(direction);
  }

  function release(event: React.PointerEvent<HTMLDivElement>) {
    if (drag.current?.pointer === event.pointerId) drag.current = null;
  }

  return (
    <div aria-hidden="true" className="w-full max-w-[84px] cursor-grab touch-none select-none active:cursor-grabbing"
      onPointerDown={event => {
        if (drag.current || event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = { pointer: event.pointerId, startX: event.clientX, y: event.clientY, remaining: limit };
      }}
      onPointerMove={roll}
      onPointerUp={event => { roll(event); release(event); }}
      onPointerCancel={release}
      onLostPointerCapture={release}>
      <Tumbler value={value} />
    </div>
  );
}

const drums = ["ring0", "ring1", "ring2", "ring3"] as const;

export const TwistCipher: React.FC<Props> = ({ state, playerId, onTurn, onSubmit }) => {
  const dials = state.cipherDials ?? [0, 0, 0, 0];
  const { ciphertext, order } = cipherFor(state);
  const decoded = decodeWithDials(ciphertext, dials);
  const held = state.table && heldItem(state.table, playerId, "tool");

  const stepDial = (idx: number, delta: -1 | 1) => {
    sfx.play("detent");
    onTurn(idx, delta);
  };

  return (
    <section className="cipher-console mx-auto max-w-[26rem] text-center font-serif text-[#f7ead0]">
      <h2 className="text-2xl font-bold leading-7">The Four-Ring Cipher</h2>
      <p className="mx-auto mt-1 max-w-[21rem] text-balance text-base leading-5 text-[#e3d1af]">
        {!guided(state) ? <>
          {state.table && !held ? "Take a ring at the table." : "Swipe a drum or tap the arrows."}
          <em className="block">{pressMark(state)}</em>
        </> : state.table
          ? held ? "Swipe your drum or tap its arrows. Match the last digit above the ring."
            : "Take a drum to turn it. Each ring keeps its setting when you put it down."
          : "Match the last digit above each ring. Swipe a drum or tap the arrows."}
      </p>

      <div className="cipher-drums relative mt-3 rounded-2xl bg-[linear-gradient(110deg,#9a6226,#ebc886_21%,#b88443_52%,#ebc381_75%,#94602a)] px-3 pt-2.5 pb-3 text-[#2e1c0b] shadow-[inset_0_2px_1px_#fff0bd,inset_0_-3px_2px_#593010,0_4px_0_#382316,0_9px_16px_#0009]">
        {["left-2 top-2", "right-2 top-2", "bottom-2 left-2", "bottom-2 right-2"].map((corner) => (
          <svg key={corner} viewBox="0 0 12 12" aria-hidden="true" className={`absolute size-2.5 ${corner}`}>
            <circle cx="6" cy="6.5" r="5.3" fill="#ffdf94" />
            <circle cx="6" cy="5.5" r="4.8" fill="#b78746" stroke="#523219" strokeWidth="1.4" />
            <path d="m3 8 6-5" stroke="#3c230d" strokeWidth="1.5" />
          </svg>
        ))}
        <div className="relative grid grid-cols-4">
          {/* One continuous recessed channel connects all four drums. */}
          <div aria-hidden="true" className={`absolute inset-x-0 top-21 ${state.table ? "bottom-16" : "bottom-11"} flex items-center rounded-lg bg-[#1d1512] shadow-[inset_0_5px_8px_#000,0_1px_1px_#ffe1a3]`}>
            <span className="h-5 w-full bg-[linear-gradient(#40240e,#d3aa68_34%,#6f4720_68%,#2a1609)]" />
          </div>
          {order.map((ring, idx) => {
            const code = state.pinnedFindings[ring]?.code ?? "—";
            const item = state.table?.items[drums[idx]];
            const canTurn = !state.table || held === drums[idx];
            return (
              <div key={ring} className="relative flex min-w-0 flex-col items-center" role="group" aria-label={`Ring ${ring}, ledger ${code}`}>
                <div className="h-10 whitespace-nowrap [text-shadow:0_1px_#ffebb677]">
                  <div className="text-base font-bold leading-5">{state.table ? `${idx + 1} · ${ring}` : `Ring ${ring}`}</div>
                  <div className="font-mono text-[13px] font-semibold leading-5">
                    {guided(state) ? <>{code.slice(0, -1)}<strong className="text-[15px] text-[#711614]">{code.slice(-1)}</strong></> : code}
                  </div>
                </div>
                <TurnKey up disabled={!canTurn} ring={ring} turn={() => stepDial(idx, 1)} />
                <span className="sr-only" aria-live="polite" aria-atomic="true">Ring {ring} reads {dials[idx]}</span>
                {canTurn
                  ? <SwipeDrum key={item?.gen} value={dials[idx]} turn={step => stepDial(idx, step)} />
                  : <div aria-hidden="true" className="w-full max-w-[84px]"><Tumbler value={dials[idx]} /></div>}
                <TurnKey disabled={!canTurn} ring={ring} turn={() => stepDial(idx, -1)} />
                {item && (
                  <span className="max-w-full truncate px-1 text-sm font-semibold">
                    {canTurn ? "Yours" : item.owner ? state.players[item.owner]?.name ?? "Held" : "Free"}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="cipher-slot relative mx-6 -mt-2 h-1.5 rounded-full bg-[#25160c] shadow-[0_1px_1px_#f9d78f,inset_0_2px_2px_#000]" />
      <div className="cipher-paper relative mx-7 -mt-1 drop-shadow-[0_4px_3px_#0008]">
        <div className="bg-[linear-gradient(#998368,#ede1c2_13%,#fff5d9_62%,#ebd9b5)] px-1 pt-3 pb-2.5 font-mono text-[clamp(15px,5vw,22px)] font-bold tracking-[0.055em] text-[#242332] [clip-path:polygon(0_0,100%_0,100%_94%,94%_98%,90%_94%,86%_100%,81%_96%,75%_99%,70%_94%,62%_98%,56%_92%,50%_99%,42%_95%,36%_98%,30%_93%,18%_99%,14%_95%,8%_98%,0_94%)]">
          <span className="sr-only">Decoded message </span>{decoded}
        </div>
      </div>

      <button
        type="button"
        onClick={() => onSubmit(decoded)}
        className="wax-btn mt-3 inline-flex min-h-12 w-full items-center justify-center gap-2 py-2 font-serif text-lg font-semibold"
      >
        <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <path d="M12 2C16 3 18 2 20 6s3 6 1 10-5 6-10 6c-4 0-8-3-9-8S4 6 6 4s4-2 6-2Z" />
          <path d="M10 5a7 7 0 0 0-2 13m6-12a7 7 0 0 1 2 12M15 2l-5 10h4l-4 10" />
        </svg>
        <span>Break Red Seal<span className="sr-only"> ({decoded})</span></span>
      </button>
    </section>
  );
};
