import { useState } from "react";
import { assignedSlip, PACKET_IDS } from "../../shared/puzzleData";
import { dispatchesFor, evidenceFor } from "../lib/evidence";
import { heldItem } from "../../shared/tableTypes";
import type { RoomState, Slip } from "../../shared/types";
import type { Send } from "../lib/roomClient";
import { sfx } from "../lib/sfx";
import { FoldedEnvelope, GateEtching, WaxSeal } from "./art/Packet";

type Props = { state: RoomState; playerId: string; send: Send };
const title = { gate: "Gate", wax: "Wax" };
const names = new Intl.ListFormat("en");
const fan = ["-rotate-6 translate-y-1", "-rotate-3", "-translate-y-0.5", "rotate-3", "rotate-6 translate-y-1"];

function Envelopes({ slip, send, shared }: { slip: Slip; send: Send; shared: boolean }) {
  const [picks, setPicks] = useState<string[]>([]);
  const ready = picks.length === 2;
  return (
    <div className="text-center">
      <h3 id="dispatch-prompt" className="text-xl leading-6 font-bold text-balance text-[#FFF2D1]">
        {shared ? (slip === "gate" ? "Which two match the gate, watch and weight?" : "Which two match the wax and impression?")
          : slip === "gate"
          ? "On the TV, which two match the gate, watch and weight?"
          : "Which two envelopes on the TV match this seal?"}
      </h3>
      <div role="group" aria-labelledby="dispatch-prompt" className="mt-4 grid grid-cols-5 gap-1 min-[360px]:mt-5">
        {PACKET_IDS.map((id, index) => {
          const selected = picks.includes(id);
          return (
            <button
              key={id}
              type="button"
              aria-label={id}
              aria-pressed={selected}
              disabled={ready && !selected}
              onClick={() => {
                sfx.play(selected ? "click" : "wax");
                setPicks(selected ? picks.filter(pick => pick !== id) : [...picks, id]);
              }}
              className={`min-h-14 min-w-0 touch-manipulation transition duration-200 select-none motion-reduce:transition-none disabled:brightness-75 ${
                selected
                  ? "-translate-y-2 drop-shadow-[0_9px_4px_#020408aa]"
                  : `${fan[index]} drop-shadow-[0_4px_3px_#02040899] enabled:hover:-translate-y-1`
              }`}
            >
              <FoldedEnvelope number={id.slice(5)} sealed={selected} />
            </button>
          );
        })}
      </div>
      <p aria-live="polite" className="my-2 text-base leading-5 text-[#DFCFB3] italic min-[360px]:my-4">
        {ready ? "Tap a seal to remove it." : picks.length ? "Seal one more envelope." : "Tap two envelopes to seal them."}
      </p>
      <button
        type="button"
        aria-label={`File ${title[slip]} Report`}
        disabled={!ready}
        onClick={() => {
          sfx.play("click");
          send({ type: "SUBMIT_ACT1", slip, dispatchIds: [picks[0], picks[1]] });
        }}
        className="wax-btn w-full py-3"
      >
        File {slip} report
      </button>
    </div>
  );
}

// Worn seals retain any legible edge or impression. Never use a default
// glyph in place of a missing mark.
export function DispatchSeal({ wax, glyph, className }: { wax: string; glyph: string; className: string }) {
  if (wax && glyph) return <WaxSeal wax={wax} glyph={glyph} className={className} />;
  if (!wax && !glyph) return <span aria-hidden="true" className={"ink-rubbing " + className} />;
  if (!wax) return <WaxSeal wax="Forest" glyph={glyph} className={"grayscale " + className} />;
  return (
    <span aria-hidden="true" className={"ink-smudge " + className}>
      <WaxSeal wax={wax} glyph="Gate" className="size-full" />
    </span>
  );
}

// The outside of every packet is public. The instructions inside a slip
// appear only while that slip is in this clerk's hand.
function PacketFaces({ state }: { state: RoomState }) {
  return (
    <section className="folio-sheet px-3 py-2" aria-label="Packet faces">
      <h3 className="text-xl font-bold text-[#82271C]">The five dispatches</h3>
      <ol className="divide-y divide-[#764822]/30 text-base leading-tight">
        {dispatchesFor(state).map(packet => (
          <li key={packet.id} className="flex items-center gap-2 py-2">
            <strong className="text-xl tabular-nums text-[#82271C]">{packet.id.slice(5)}</strong>
            <div className="min-w-0 flex-1">
              <p>{packet.gate || "Gate ?"} · {packet.hour.replace(" (Night)", "") || "Hora ?"} · {packet.weight || "?"} drachmae</p>
              <p className="italic">{packet.wax || "?"} wax · {!packet.glyph ? "impression lost" : packet.glyph === "Crescent" ? "crescent"
                : packet.glyph === "Star-6" ? "six-pointed star" : "eight-pointed star"}</p>
            </div>
            <DispatchSeal glyph={packet.glyph} wax={packet.wax} className="size-10 shrink-0" />
          </li>
        ))}
      </ol>
    </section>
  );
}

export function DispatchReport({ state, playerId, send }: Props) {
  const [soloSlip, setSoloSlip] = useState<Slip>("gate");
  const { players, reports = {} } = state;
  const clerks = Object.values(players);
  const solo = clerks.length === 1;
  const filed = reports.gate ? "gate" : reports.wax ? "wax" : null;
  const author = filed && reports[filed];
  const signedBy = filed && (state.reportAuthors?.[filed] ?? (author && players[author]?.name));
  const held = state.table && heldItem(state.table, playerId, "clue");
  const sharedSlip = held === "gate" || held === "wax" ? held : undefined;
  if (state.table && (!sharedSlip || reports[sharedSlip])) {
    return (
      <section className="mx-auto max-w-md space-y-4 font-serif">
        <p role="status" className="text-center text-lg leading-snug text-balance [overflow-wrap:anywhere]">
          {filed
            ? <><strong className="text-[#F7C878]">{title[filed]} report filed</strong>{signedBy && <> by <bdi>{signedBy}</bdi></>}. Check the {filed === "gate" ? "wax" : "gate"} slip against these packets.</>
            : "Each slip fits two packets. Take a slip to file a report, or help compare the marks below."}
        </p>
        <PacketFaces state={state} />
      </section>
    );
  }
  const clue = evidenceFor(state).slip;
  const slip = sharedSlip ?? (solo ? (filed === "gate" ? "wax" : filed === "wax" ? "gate" : soloSlip)
    : assignedSlip(state, players[playerId]));
  const other = slip === "gate" ? "wax" : "gate";
  const partners = !state.table && names.format(clerks.filter(p => assignedSlip(state, p) === other).map(p => p.name));
  const done = Boolean(reports[slip]);

  return (
    <section className="mx-auto max-w-md space-y-3 font-serif [overflow-wrap:anywhere] min-[360px]:space-y-5">
      {!state.table && solo && !filed && (
        <div role="group" aria-label="Choose your report" className="grid grid-cols-2 gap-2">
          {(["gate", "wax"] as const).map(option => (
            <button key={option} type="button" aria-pressed={option === slip}
              className={option === slip ? "brass-btn" : "desk-key"}
              onClick={() => { sfx.play("click"); setSoloSlip(option); }}>
              {title[option]} slip
            </button>
          ))}
        </div>
      )}
      <article className="folio-sheet px-4 pt-5 pb-2 min-[380px]:px-5">
        <WaxSeal
          glyph={slip === "gate" ? "Gate" : clue.glyph}
          wax={slip === "gate" ? "Forest" : clue.wax}
          className="float-right -mt-3 -mr-2 ml-2 w-[29%] max-w-24 rotate-6 drop-shadow-[1px_3px_2px_#57240366]"
        />
        <h2 className="text-[clamp(1.6rem,8vw,2.1rem)] leading-tight font-bold text-[#82271C]">
          {slip === "gate" ? "Gate watch" : "Wax standard"}
        </h2>
        <p className="mt-2 text-lg leading-[1.28] text-[#3A291A]">
          {slip === "gate"
            ? <>The envoys passed through the <strong>{clue.gate}</strong> at <strong>{clue.hour}</strong> of the night. Each packet weighed <strong>{clue.weight} drachmae</strong>.</>
            : <>The eastern envoys use <strong>{clue.wax.toLowerCase()} wax</strong>. Look for <strong>{clue.glyph === "Crescent" ? "a crescent" : clue.glyph === "Star-6" ? "a six-pointed star" : "an eight-pointed star"}</strong> pressed into the seal.</>}
        </p>
        <GateEtching />
      </article>
      {!done && <Envelopes key={slip + (state.table?.items[slip].gen ?? "")} slip={slip} send={send} shared={!!state.table} />}
      {state.table && (
        <details>
          <summary className="min-h-11 cursor-pointer py-2 text-center text-lg italic text-[#F7C878]">
            Compare the five dispatches
          </summary>
          <PacketFaces state={state} />
        </details>
      )}
      <div role="status" className="text-center text-[17px] leading-[1.3] text-pretty text-[#E7D9BC]">
        {filed && (
          <div className="mb-2 flex items-center justify-center gap-2 text-xl text-[#F7C878]">
            <WaxSeal glyph={filed === "gate" ? "Gate" : "Check"} wax="Forest" className="anim-stamp-slam size-10 shrink-0" />
            <p><strong>{title[filed]} report filed</strong>{signedBy && <> by {signedBy}</>}</p>
          </div>
        )}
        {state.table ? (!filed && "One packet fits both reports.")
          : solo
          ? (filed ? <>File the {slip} report to finish.</> : "You’re the only clerk. File one report, then the other.")
          : done
            ? <>Help <strong>{partners}</strong> file the {other} report. Which envelope appears on both lists?</>
            : <>Compare notes with <strong>{partners}</strong>. One envelope matches both slips.</>}
      </div>
    </section>
  );
}
