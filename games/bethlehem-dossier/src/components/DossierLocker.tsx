import React, { useRef } from "react";
import { DeskDialog } from "./DeskDialog";
import { CARAVAN_CHESTS } from "../../shared/puzzleData";
import type { RoomState, TrayId } from "../../shared/types";
import { GiftChestIcon, TrayEmblemIcon } from "./art/PhoneAssets";

interface Props {
  state: RoomState;
  open: boolean;
  onClose: () => void;
}

const ledgers: TrayId[] = ["A", "B", "C", "D"];

export const DossierLocker: React.FC<Props> = ({ state, open, onClose }) => {
  const pages = useRef<HTMLDivElement>(null);
  const manifest = useRef<HTMLElement>(null);

  if (!open) return null;
  const seal = state.pinnedFindings.D?.code;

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
                    {pin && tray === "A" && <p>Check the folio band at the first gate. The ridge lies at 195°.</p>}
                    {pin && tray === "C" && <p>The family leaves N0 at this hour.</p>}
                  </dd>
                </div>
              );
            })}
          </dl>

          <section ref={manifest} tabIndex={-1} className="mt-3 border-t-2 border-[#80262B] pt-4">
            <h3 className="text-2xl font-bold text-[#80262B]">Caravan manifest</h3>
            <p className="mt-1">Ledger D records the weight of each gift in minas. Tare is the weight of its empty chest.</p>
            <ol className="mt-2 divide-y divide-[#433220]/25 tabular-nums">
              {CARAVAN_CHESTS.map(chest => {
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
              Add the net weights of gold and myrrh separately. For frankincense, copy the digits from the tampered seal.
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
