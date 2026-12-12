import React from "react";
import { CARAVAN_CHESTS, TRAY_META } from "../../shared/puzzleData";
import type { RoomState, TrayId } from "../../shared/types";
import { GiftChestIcon, TrayEmblemIcon } from "./art/PhoneAssets";

interface Props {
  state: RoomState;
  open: boolean;
  onClose: () => void;
}

export const DossierLocker: React.FC<Props> = ({ state, open, onClose }) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex flex-col justify-end bg-[#060C16]/85 backdrop-blur-sm">
      <div className="desk-plate reg-corners max-h-[82vh] overflow-y-auto border-t-2 border-[#D89B2B] p-4 text-xs text-[#EFE3C8] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#D89B2B]/30 pb-2.5">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-[#D89B2B]">
              Filed Records
            </p>
            <h3 className="font-display text-base font-bold uppercase tracking-[0.06em] text-[#F3E8CE]">
              Case File &amp; Manifest
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="border border-[#EFE3C8]/30 px-3 py-1 font-mono text-[11px] uppercase text-[#F3E8CE] hover:border-[#D89B2B]"
          >
            Close
          </button>
        </div>

        {/* 4 Logged Findings */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          {(["A", "B", "C", "D"] as TrayId[]).map((t) => {
            const pin = state.pinnedFindings[t];
            return (
              <div key={t} className="border border-[#D89B2B]/35 bg-[#060C16] p-2.5">
                <div className="flex items-center justify-between font-mono text-[10px] font-bold uppercase text-[#D89B2B]">
                  <span className="flex items-center gap-1.5">
                    <TrayEmblemIcon tray={t} className="h-4 w-4 shrink-0" />
                    Ledger {t}
                  </span>
                  <span className="text-[#F3E8CE] tabular-nums">{pin?.code ?? TRAY_META[t].expectedCode}</span>
                </div>
                <div className="mt-1 font-serif text-xs text-[#DFCFAF]">
                  {pin?.label ?? TRAY_META[t].pinnedLabel}
                </div>
              </div>
            );
          })}
        </div>

        {/* Ledger D Recovered Caravan Manifest */}
        <div className="mt-4 border border-[#D89B2B]/35 bg-[#060C16] p-3">
          <div className="flex items-center justify-between border-b border-[#D89B2B]/20 pb-1.5">
            <h4 className="font-display text-xs font-bold uppercase tracking-[0.08em] text-[#D89B2B]">
              Caravan Manifest (Ledger D)
            </h4>
            <span className="font-mono text-[10px] text-[#DFCFAF] tabular-nums">6 Chests</span>
          </div>
          <div className="mt-2 divide-y divide-[#12213A]">
            {CARAVAN_CHESTS.map((c) => {
              const tare = c.gross - c.net;
              const compromised = c.seal === "F-13";
              return (
                <div
                  key={c.id}
                  className={`flex items-center gap-2 px-2 py-1.5 ${
                    compromised ? "border-l-2 border-[#A62127] bg-[#5C1216]/35" : ""
                  }`}
                >
                  <GiftChestIcon category={c.category} className="h-7 w-7 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-serif text-xs">
                        <span className="font-mono font-bold text-[#D89B2B]">{c.id}</span>{" "}
                        <span className="text-[#F3E8CE]">· {c.gift}</span>
                      </span>
                      <span className="shrink-0 font-mono text-[11px] font-bold text-[#F3E8CE]">[{c.seal}]</span>
                    </div>
                    <div className="font-mono text-[10px] tabular-nums">
                      <span className="text-[#D89B2B]">Net {c.net}m</span>{" "}
                      <span className="text-[#DFCFAF]">· Gross {c.gross}m (Tare {tare}m)</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="mt-2 font-serif text-xs italic text-[#DFCFAF]">
            Note: CHEST-5 bears tampered seal F-13. Sum the Net weights for each gift yourself.
          </p>
        </div>

        <div className="mt-3 space-y-1 border border-[#D89B2B]/25 bg-[#060C16] p-3 font-serif text-xs text-[#DFCFAF]">
          <p><strong className="font-mono text-[11px] text-[#D89B2B]">Ledger A:</strong> Folio F-47 (Band F-41–F-60) · Bethlehem Ridge 195°</p>
          <p><strong className="font-mono text-[11px] text-[#D89B2B]">Ledger B:</strong> Beacon B-31 at Azimuth 105° (Quadrature 195° − 90°)</p>
          <p><strong className="font-mono text-[11px] text-[#D89B2B]">Ledger C:</strong> CAVE-06 at Hora VIII (Departure watch for N0)</p>
        </div>
      </div>
    </div>
  );
};
