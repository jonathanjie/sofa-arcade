import React, { useRef } from "react";
import { passes, roadStory } from "../lib/roads";
import { DeskDialog } from "./DeskDialog";
import { escortRoad } from "../../shared/patrols";
import { evidenceFor } from "../../shared/casebook";
import { provisionNote } from "../lib/watchNotes";
import type { RecordId, RoomState, TrayId } from "../../shared/types";
import { GiftChestIcon, TrayEmblemIcon } from "./art/PhoneAssets";

interface Props {
  state: RoomState;
  open: boolean;
  onClose: () => void;
}

const ledgers: TrayId[] = ["A", "B", "C", "D"];

function PassMark({ record }: { record: RecordId }) {
  const dove = record === "shelter";
  return (
    <svg viewBox="0 0 72 72" aria-hidden="true" fill="currentColor"
      className={dove ? "w-full -rotate-12 text-[#922B2D]" : "w-full rotate-6 text-[#21504F]"}>
      <g fill="none" stroke="currentColor">
        <circle cx="36" cy="36" r="33" strokeWidth="2.7" strokeDasharray="94 1 47 1.5 56 1 6 1" />
        <circle cx="36" cy="36" r="29.5" strokeWidth="1.5" />
        <path d="M15 25A24 24 0 0 1 57 25M15 47A24 24 0 0 0 57 47" strokeWidth="3.5" strokeDasharray="1.5 3.5" />
      </g>
      {dove ? (
        <>
          <path d="M14 34l13 2Q17 27 19 19l10 10q-5-8-4-12l9 11-3-12q8 6 9 17l6-5q5-3 9 2l5 4-7 1q-4 13-21 11L17 53l5-10-9-5 12 2z" />
          <path d="M24 26l10 9-2-5 6 6m-5 6q12 2 15-5M51 31h-2" fill="none" stroke="#F4E6C5" strokeWidth="1.7" />
          <path d="M58 36q-4 11-15 15 3-1 3-8l2 5q3-1 4-8l1 5 7-5-8 8-12 5z" />
        </>
      ) : (
        <>
          <path d="M13 31h34l-4 12H19zm2-3q3-11 12-4l3-6-2-3 7 1-2 3 5 5q7-4 9 4z" />
          <path d="M42 41l17-8m-5 2 1 5M18 46h25" stroke="currentColor" strokeWidth="3" />
          <circle cx="30" cy="45" r="10.5" stroke="#F4E6C5" strokeWidth="1.5" />
          <g stroke="#F4E6C5" fill="none" strokeWidth="1.5">
            <circle cx="30" cy="45" r="6.5" />
            <path d="M23 45h14m-7-7v14m-5-12 10 10m-10 0 10-10M18 35h25" />
          </g>
        </>
      )}
    </svg>
  );
}

export function RoadPasses({ state }: { state: RoomState }) {
  return (
    <section className="mt-3 border-t-2 border-[#80262B] pt-3">
      <h3 className="text-xl font-bold text-[#80262B]">Passes for tonight</h3>
      <p className="mt-1">After the folio gate, plot both stops on a pass. Use it at the border to slip past patrols.</p>
      {(["shelter", "cache"] as const).map(record => {
        const stops = escortRoad(record, state.escapeState.watch);
        const clerk = state.archive?.[record];
        return (
          <div key={record} className="mt-3 flex items-start gap-2">
            <span className="w-11 shrink-0"><PassMark record={record} /></span>
            <div className="min-w-0 flex-1">
              <h4 className="flex flex-wrap justify-between gap-x-1 font-bold">
                {passes[record].name} <span>{stops.join(" → ")}</span>
              </h4>
              <p className="text-[#80262B] [overflow-wrap:anywhere]">
                {clerk ? `Pass secured by ${clerk}.` : `Restore “${passes[record].source}” in the Archive.`}
              </p>
              <p className="mt-1 italic">{roadStory(stops).promise}</p>
            </div>
          </div>
        );
      })}
    </section>
  );
}

export function EscortPass({ record, watch, onSubmit }: { record: RecordId; watch: number; onSubmit: () => void }) {
  const action = passes[record].action;
  return (
    <button type="button" aria-label={action} aria-describedby="pass-promise" onClick={onSubmit}
      className="folio-sheet flex w-full scroll-mb-24 items-center gap-3 px-3 py-2.5 text-left active:translate-y-0.5">
      <span className="w-16 shrink-0 text-center font-bold">
        <PassMark record={record} />
        <span className="block whitespace-nowrap">{escortRoad(record, watch).join(" → ")}</span>
      </span>
      <span className="border-l border-dashed border-[#644622]/60 pl-3">
        <span className="block text-xl font-bold leading-tight text-[#80262B] underline underline-offset-4">{action}</span>
        <span id="pass-promise" className="mt-1 block">
          {record === "shelter" ? "Send the family past the patrols with the baker’s runners."
            : "Send the family past the patrols among the sacks of grain."}
        </span>
      </span>
    </button>
  );
}

export const DossierLocker: React.FC<Props> = ({ state, open, onClose }) => {
  const pages = useRef<HTMLDivElement>(null);
  const manifest = useRef<HTMLElement>(null);

  if (!open) return null;
  const seal = state.pinnedFindings.D?.code;
  const book = evidenceFor(state);

  return (
    <DeskDialog label="Case file" onClose={onClose}
      className="folio-sheet fixed inset-0 m-auto max-h-[92dvh] w-[calc(100%-1.25rem)] max-w-md overflow-hidden p-0 font-serif backdrop:bg-[#030811]/85"
    >
      <div className="flex max-h-[91dvh] flex-col">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b-2 border-[#80262B] px-4 py-3">
          <h2 className="text-[26px] leading-none font-bold text-[#80262B]">Case file</h2>
          <button type="button" onClick={onClose} className="desk-key px-5">Close</button>
        </header>

        <div ref={pages} tabIndex={0} role="region" aria-label="Filed records"
          className="min-h-0 overflow-y-auto overscroll-contain px-4 pb-5 text-base leading-5">
          <div className="flex items-center justify-between gap-2 pt-2">
            <h3 className="text-xl font-bold">Findings</h3>
            <button type="button" className="min-h-11 font-semibold text-[#80262B] underline underline-offset-4"
              onClick={() => { manifest.current?.scrollIntoView({ block: "start" }); manifest.current?.focus({ preventScroll: true }); }}>
              See gifts ↓
            </button>
          </div>
          <dl className="divide-y divide-[#433220]/25">
            {ledgers.map(tray => {
              const pin = state.pinnedFindings[tray];
              return (
                <div key={tray} className="py-2">
                  <dt className="flex items-center gap-2 text-lg font-semibold text-[#80262B]">
                    <TrayEmblemIcon tray={tray} className="h-6 w-6 shrink-0" />
                    Ledger {tray}
                  </dt>
                  <dd className="mt-1">
                    {pin?.label ?? "Not yet filed"}
                    {pin && tray === "A" && <p>Check the folio band at the first gate. The ridge lies at {book.survey}°.</p>}
                    {pin && tray === "C" && <p>The family leaves N0 at this hour.</p>}
                  </dd>
                </div>
              );
            })}
          </dl>

          {state.phase === "ACT_3_ESCAPE_MAP" && !state.escapeState.pathLocked && <RoadPasses state={state} />}

          <section ref={manifest} tabIndex={-1} className="mt-3 border-t-2 border-[#80262B] pt-4">
            <h3 className="text-2xl font-bold text-[#80262B]">Caravan manifest</h3>
            <p className="mt-1">Ledger D records the weight of each gift in minas. Tare is the weight of its empty chest.</p>
            <ol className="mt-2 divide-y divide-[#433220]/25 tabular-nums">
              {book.chests.map(chest => {
                const tampered = chest.seal === seal;
                return (
                  <li key={chest.id} className="py-3">
                    <div className="flex items-center gap-2">
                      <GiftChestIcon category={chest.category} className="h-10 w-10 shrink-0" />
                      <div className="min-w-0">
                        <h4 className="text-lg leading-5 font-bold">{chest.gift}</h4>
                        <p className="text-[#533D2F]">{chest.id} · Seal {chest.seal}</p>
                        {tampered && <p className="font-bold text-[#932328]">Tampered seal</p>}
                      </div>
                    </div>
                    <p className="mt-1 flex flex-wrap justify-between gap-x-2">
                      <strong>Net {chest.net}m</strong>
                      <span>Gross {chest.gross}m</span>
                      <span>Tare {chest.gross - chest.net}m</span>
                    </p>
                  </li>
                );
              })}
            </ol>
            <p className="border-t border-[#433220]/30 pt-3 italic">
              {provisionNote(state)}
            </p>
            <button type="button" className="mt-2 min-h-11 font-semibold text-[#80262B] underline underline-offset-4"
              onClick={() => { pages.current?.scrollTo(0, 0); pages.current?.focus({ preventScroll: true }); }}>
              Back to findings ↑
            </button>
          </section>
        </div>
      </div>
    </DeskDialog>
  );
};
