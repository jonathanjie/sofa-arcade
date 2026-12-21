import { useState } from "react";
import { guided } from "../../shared/guidance";
import { assignedSlip, PACKET_IDS } from "../../shared/puzzleData";
import { dispatchesFor, evidenceFor } from "../lib/evidence";
import { heldItem } from "../../shared/tableTypes";
import type { RoomState, Slip } from "../../shared/types";
import type { Send } from "../lib/roomClient";
import { sfx } from "../lib/sfx";
import { FoldedEnvelope, GateEtching, WaxSeal } from "./art/Packet";

type Props = { state: RoomState; playerId: string; send: Send; packets?: boolean };
const title = { gate: "Gate", wax: "Wax" };
const names = new Intl.ListFormat("en");
const fan = ["-rotate-6 translate-y-1", "-rotate-3", "-translate-y-0.5", "rotate-3", "rotate-6 translate-y-1"];

function Envelopes({ slip, send, state, packets }: { slip: Slip; send: Send; state: RoomState; packets?: boolean }) {
  const shared = !!state.table;
  const [picks, setPicks] = useState<string[]>([]);
  const ready = picks.length === 2;
  function toggle(id: string) {
    const selected = picks.includes(id);
    if (!selected && ready) return;
    sfx.play(selected ? "click" : "wax");
    setPicks(selected ? picks.filter(pick => pick !== id) : [...picks, id]);
  }

  const file = (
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
  );
  if (packets) {
    return (
      <>
        <PacketFaces state={state} draft={{ slip, picks, toggle }} />
        {file}
      </>
    );
  }
  return (
    <div className="dispatch-picks text-center">
      <h3 id="dispatch-prompt" className="text-xl leading-6 font-bold text-balance text-[#FFF2D1]">
        {!guided(state) ? (state.guidance === "MASTER_DETECTIVE" ? "Seal two packets." : "Which two packets could be ours?")
          : shared ? (slip === "gate" ? "Which two match the gate, watch and weight?" : "Which two match the wax and impression?")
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
              onClick={() => toggle(id)}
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
        {ready ? "Tap a seal to remove it." : picks.length ? "Seal one more envelope."
          : shared ? "Seal two here or in Packets." : "Tap two envelopes to seal them."}
      </p>
      {file}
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
type PacketDraft = { slip: Slip; picks: string[]; toggle: (id: string) => void };

function impression(glyph: string) {
  if (!glyph) return "impression lost";
  return glyph === "Crescent" ? "crescent" : glyph === "Star-6" ? "six-pointed star" : "eight-pointed star";
}

function PacketFaces({ state, draft }: { state: RoomState; draft?: PacketDraft }) {
  const clue = draft && evidenceFor(state).slip;
  return (
    <section className="folio-sheet packet-faces" aria-label="Packet faces">
      <h3>
        {draft ? `${title[draft.slip]} report` : "The five dispatches"}
        {draft && <small role="status">{draft.picks.length} of 2 sealed</small>}
      </h3>
      {clue && (
        <p className="slip-summary">{draft.slip === "gate"
          ? `${clue.gate} · ${clue.hour.replace(" (Night)", "")} · ${clue.weight} drachmae`
          : `${clue.wax} wax · ${impression(clue.glyph)}`}</p>
      )}
      <ol>
        {dispatchesFor(state).map(packet => {
          const selected = draft?.picks.includes(packet.id);
          const gate = packet.gate || "Gate ?";
          const hour = packet.hour.replace(" (Night)", "") || "Hora ?";
          const weight = packet.weight || "?";
          const wax = packet.wax || "?";
          const mark = impression(packet.glyph);
          const face = (
            <>
              <strong>{packet.id.slice(5)}</strong>
              <span>
                {guided(state) && draft?.slip === "gate" ? (
                  <>{gate} · {hour}<em>{weight} drachmae</em></>
                ) : guided(state) && draft?.slip === "wax" ? (
                  <>{wax} wax<em>{mark}</em></>
                ) : (
                  <>{gate} · {hour} · {weight} dr.<em>{wax} · {mark}</em></>
                )}
              </span>
              <DispatchSeal glyph={packet.glyph} wax={packet.wax} className="size-10 shrink-0" />
            </>
          );
          return (
            <li key={packet.id}>
              {draft ? (
                <button type="button" data-packet={packet.id} className="packet-face" aria-pressed={selected}
                  disabled={draft.picks.length === 2 && !selected} onClick={() => draft.toggle(packet.id)}>
                  {face}
                </button>
              ) : <div className="packet-face">{face}</div>}
            </li>
          );
        })}
      </ol>
      {draft && <p className="packet-tip">{draft.picks.length < 2 ? "Tap a matching packet to seal it." : "Tap a sealed packet to remove it."}</p>}
    </section>
  );
}

export function DispatchReport({ state, playerId, send, packets }: Props) {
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
    return packets ? <PacketFaces state={state} /> : null;
  }
  const clue = evidenceFor(state).slip;
  const slip = sharedSlip ?? (solo ? (filed === "gate" ? "wax" : filed === "wax" ? "gate" : soloSlip)
    : assignedSlip(state, players[playerId]));
  const other = slip === "gate" ? "wax" : "gate";
  const partners = !state.table && names.format(clerks.filter(p => assignedSlip(state, p) === other).map(p => p.name));
  const done = Boolean(reports[slip]);

  return (
    <section className={packets ? "dispatch-compare" : "dispatch-report"}>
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
      <article hidden={packets} className="folio-sheet px-4 pt-5 pb-2 min-[380px]:px-5">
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
      {!done && <Envelopes key={slip + (state.table?.items[slip].gen ?? "")} slip={slip} send={send} state={state} packets={packets} />}
      {!state.table && <div role="status" className="text-center text-[17px] leading-[1.3] text-pretty text-[#E7D9BC]">
        {filed && (
          <div className="mb-2 flex items-center justify-center gap-2 text-xl text-[#F7C878]">
            <WaxSeal glyph={filed === "gate" ? "Gate" : "Check"} wax="Forest" className="anim-stamp-slam size-10 shrink-0" />
            <p><strong>{title[filed]} report filed</strong>{signedBy && <> by {signedBy}</>}</p>
          </div>
        )}
        {solo
          ? (filed ? <>File the {slip} report to finish.</> : "You’re the only clerk. File one report, then the other.")
          : done
            ? <>Help <strong>{partners}</strong> file the {other} report. Which envelope appears on both lists?</>
            : <>Compare notes with <strong>{partners}</strong>. One envelope matches both slips.</>}
      </div>}
    </section>
  );
}
