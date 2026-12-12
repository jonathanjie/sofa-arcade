import React, { useState } from "react";
import { HostBoard } from "./components/HostBoard";
import { MobilePlay } from "./components/MobilePlay";
import { WarRoomBackdrop } from "./components/art/WarRoomBackdrop";
import { ArchiveCrestSvg, UiActionIcon } from "./components/art/PhoneAssets";

function getInitialRoute(): { mode: "home" | "host" | "play"; room: string } {
  const params = new URLSearchParams(window.location.search);
  const path = window.location.pathname;
  const room = (params.get("room") || "STAR").toUpperCase();
  if (path.startsWith("/host")) return { mode: "host", room };
  if (path.startsWith("/play")) return { mode: "play", room };
  return { mode: "home", room };
}

export const App: React.FC = () => {
  const init = getInitialRoute();
  const [mode, setMode] = useState<"home" | "host" | "play">(init.mode);
  const [roomCode, setRoomCode] = useState(init.room);

  if (mode === "host") return <HostBoard roomCode={roomCode} />;
  if (mode === "play") return <MobilePlay initialRoomCode={roomCode} />;

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#070E1A] p-6 text-center text-[#EFE3C8]">
      <WarRoomBackdrop />
      <div className="riso-grain pointer-events-none fixed inset-0" />

      <div className="relative z-10 flex w-full max-w-lg flex-col items-center">
        <ArchiveCrestSvg className="mb-4 h-24 w-24 drop-shadow-[0_10px_24px_rgba(4,9,18,0.8)]" />

        <div className="flex items-center gap-3 font-mono text-[10px] font-semibold uppercase tracking-[0.28em] text-[#D89B2B]">
          <span className="h-px w-8 bg-[#D89B2B]/50" />
          <span>Jerusalem · Winter, 4 BC</span>
          <span className="h-px w-8 bg-[#D89B2B]/50" />
        </div>

        <h1 className="mt-3 font-display text-3xl font-bold uppercase tracking-[0.09em] text-[#F3E8CE] sm:text-5xl">
          The Bethlehem Dossier
        </h1>

        <p className="mt-2.5 max-w-md font-serif text-base italic leading-relaxed text-[#DFCFAF]">
          Four ledgers, one midnight decree, and an escape across Judea before dawn.
        </p>

        <div className="desk-plate reg-corners mt-7 w-full max-w-sm space-y-4 p-7 text-left">
          <div className="border-b border-[#D89B2B]/25 pb-4">
            <label
              htmlFor="home-room-code"
              className="block font-mono text-[10px] font-semibold uppercase tracking-[0.24em] text-[#D89B2B]"
            >
              Case Code
            </label>
            <input
              id="home-room-code"
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase().slice(0, 6))}
              className="mt-1.5 w-full border border-[#D89B2B]/45 bg-[#060D18] py-2 text-center font-mono text-2xl font-bold tracking-[0.28em] text-[#F3E8CE] tabular-nums focus:border-[#D89B2B] focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              window.history.pushState({}, "", `/host?room=${roomCode}`);
              setMode("host");
            }}
            className="wax-btn flex w-full items-center justify-between px-4 py-3 text-left"
          >
            <span className="flex items-center gap-3">
              <UiActionIcon name="dossier" className="h-5 w-5 shrink-0" />
              <span>
                <span className="block font-display text-sm font-bold uppercase tracking-[0.12em]">
                  Lay Out the Table
                </span>
                <span className="block font-serif text-xs italic text-[#F3E8CE]/80">
                  Shared screen — TV or laptop
                </span>
              </span>
            </span>
            <span className="font-mono text-sm">→</span>
          </button>

          <button
            type="button"
            onClick={() => {
              window.history.pushState({}, "", `/play?room=${roomCode}`);
              setMode("play");
            }}
            className="flex w-full items-center justify-between border border-[#D89B2B]/60 bg-[#0B1628] px-4 py-3 text-left text-[#EFE3C8] transition hover:border-[#D89B2B] hover:bg-[#12213A]"
          >
            <span className="flex items-center gap-3">
              <UiActionIcon name="claimHand" className="h-5 w-5 shrink-0 text-[#D89B2B]" />
              <span>
                <span className="block font-display text-sm font-bold uppercase tracking-[0.12em] text-[#F3E8CE]">
                  Take a Seat
                </span>
                <span className="block font-serif text-xs italic text-[#DFCFAF]">
                  Clerk folio — phone
                </span>
              </span>
            </span>
            <span className="font-mono text-sm text-[#D89B2B]">→</span>
          </button>
        </div>
      </div>
    </div>
  );
};
