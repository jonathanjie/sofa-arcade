import { Activity, useEffect, useRef, useState } from "react";
import { HostBoard, hostUpdate, type PinToast } from "./components/HostBoard";
import { MobilePlay } from "./components/MobilePlay";
import { connectCase, validCode, type Feedback, type Platform, type Projection, type Request, type Send } from "./lib/roomClient";
import { STORY_DECKS } from "../shared/puzzleData";
import type { RoomPhase, StoryDeckId } from "../shared/types";
import { sfx } from "./lib/sfx";

// Phones can otherwise show a blank plate while every device requests the
// same image at once. Only keep the next illustrations decoded for each act.
const upcoming: Partial<Record<RoomPhase, StoryDeckId[]>> = {
  LOBBY: ["INTRO"],
  ACT_1_ONBOARDING: ["LEDGERS"],
  ACT_2_DOSSIER: ["ACT2_DISCOVERY"],
  TWIST_CIPHER: ["TWIST_REVEAL"],
  ACT_3_ESCAPE_MAP: ["MAGI_SAVED", "ESCAPE_VICTORY"]
};

function useNextPlates(phase?: RoomPhase, playerId?: string) {
  useEffect(() => {
    if (!phase) return;
    const plates = upcoming[phase]?.flatMap(deck => STORY_DECKS[deck]);
    if (!plates?.length) return;
    // Give commands and streams priority when a roomful of phones scan
    // together. Keep one image request per device in flight at a time.
    const images: HTMLImageElement[] = [];
    let cancelled = false;
    const preload = async () => {
      for (const plate of plates) {
        if (cancelled) return;
        const image = new Image();
        images.push(image);
        image.fetchPriority = "low";
        image.src = plate.image;
        try { await image.decode(); } catch { /* The visible plate can retry. */ }
      }
    };
    const delay = playerId && playerId !== "host" ? Number(playerId.slice(1)) * 120 : 0;
    const timer = setTimeout(preload, delay);
    return () => { cancelled = true; clearTimeout(timer); images.length = 0; };
  }, [phase, playerId]);
}

export function App({ platform }: { platform: Request & Platform }) {
  const [request, setRequest] = useState<Request | null>(platform);
  const [code, setCode] = useState(platform.code);
  const [name, setName] = useState("");
  const [seat, setSeat] = useState<{ state: Projection; playerId: string } | null>(null);
  const [pinToast, setPinToast] = useState<PinToast | null>(null);
  const [offline, setOffline] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const client = useRef<ReturnType<typeof connectCase> | null>(null);
  useNextPlates(seat?.state.game.phase, seat?.state.game.table ? seat.playerId : undefined);

  useEffect(() => {
    if (!pinToast) return;
    const timer = setTimeout(() => setPinToast(null), 4200);
    return () => clearTimeout(timer);
  }, [pinToast]);

  const seated = Boolean(seat);
  useEffect(() => {
    if (!feedback || !seated) return;
    const timer = setTimeout(() => setFeedback(null), feedback.ok ? 2500 : 5100);
    return () => clearTimeout(timer);
  }, [feedback, seated]);

  useEffect(() => {
    if (!request) return;
    let previous: Projection | undefined;
    const connection = connectCase(platform, request, {
      onRoom(state, playerId) {
        if (previous && (previous.matchId !== state.matchId || previous.phaseId !== state.phaseId)) {
          setFeedback(null);
          setPinToast(null);
        }
        if (playerId === "host" && previous && previous.matchId === state.matchId) {
          const toast = hostUpdate(previous.game, state.game);
          if (toast) setPinToast(toast);
        }
        previous = state;
        setSeat({ state, playerId });
      },
      onFeedback: value => {
        if (!value.ok || !previous?.game.storySlide) setFeedback(value);
        sfx.play(value.ok ? "pin" : "error");
      },
      onOffline: setOffline,
      onClose: reason => {
        setRequest(null);
        setSeat(null);
        setOffline(false);
        setFeedback(reason ? { ok: false, message: reason } : null);
      }
    });
    client.current = connection;
    return () => connection.close();
  }, [platform, request]);

  if (!seat) {
    const host = platform.mode === "host";
    return (
      <main className="clerk-desk clerk-entry items-center px-5 py-6">
        <div className="folio-sheet w-full max-w-sm px-5 pb-4">
          <img className="-mx-5 mb-5 block aspect-[2.4] w-[calc(100%+2.5rem)] max-w-none object-cover" src="/assets/bethlehem-dossier/cover-560.webp" alt="" />
          <div className="mb-4 text-center">
            <p className="font-display text-xs font-bold tracking-widest text-[#883122]">The Bethlehem Dossier</p>
            <h1 className="mt-1 font-serif text-3xl font-semibold">
              {host ? "Open a case" : "Take a seat"}
            </h1>
          </div>
          {feedback && <p role="alert" className="border-l-2 border-[#D89B2B] bg-[#060C16] px-3 py-2 font-serif text-sm text-[#D89B2B]">{feedback.message}</p>}
          {request ? <p role="status" className="text-center">Opening the case…</p> : host ? (
            <a href="/?dossier=host" className="wax-btn block py-3 text-center">Open a new case</a>
          ) : (
            <form className="space-y-4" onSubmit={event => {
              event.preventDefault();
              if (!validCode(code) || !name.trim()) return;
              setFeedback(null);
              setRequest({ mode: "join", code, name: name.trim() });
            }}>
              <label className="block text-base font-semibold">
                Case Code
                <input required maxLength={6} value={code} autoCapitalize="characters" autoComplete="off"
                  onChange={e => setCode(e.target.value.trim().toUpperCase())}
                  className="mt-1 w-full border-b border-[#573215]/60 bg-[#faf2dc] p-2.5 font-mono text-xl font-bold tracking-[0.24em] text-[#182434] tabular-nums" />
              </label>
              <label className="block text-base font-semibold">
                Clerk Name
                <input required maxLength={24} value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Sarah"
                  className="mt-1 w-full border-b border-[#573215]/60 bg-[#faf2dc] p-2.5 font-serif text-lg font-normal text-[#182434]" />
              </label>
              <button type="submit" disabled={!validCode(code) || !name.trim()}
                className="wax-btn w-full py-3">
                Sit down
              </button>
            </form>
          )}
          <a href="/#party" className="mt-2 block py-2 text-center text-base italic text-[#7E2B23]">Back to Sofa Arcade</a>
        </div>
      </main>
    );
  }

  const send: Send = action => {
    setFeedback(null);
    void client.current?.submit(seat.state, action);
  };
  // Suspending the whole phone closes native dialogs (including portals)
  // while its projection is stale. React keeps local pages and drafts.
  const hideDesk = offline && !!seat.state.game.table;
  return (
    <>
      {(feedback || offline) && (
        <div role="status" data-notice={platform.mode} className="fixed inset-x-3 bottom-3 z-50 mx-auto flex max-w-md items-center justify-between gap-2 rounded-md border-l-4 border-[#F3C775] bg-[#1C2D3F] py-1 pl-3 text-[#FFF1D5] shadow-2xl">
          <span className="font-serif text-base leading-snug">{offline ? "Disconnected. Reconnecting to the TV…" : feedback?.message}</span>
          {!offline && <button type="button" onClick={() => setFeedback(null)} aria-label="Dismiss message" className="min-h-11 min-w-11 text-2xl">×</button>}
        </div>
      )}
      {platform.mode === "host"
        ? <HostBoard key={seat.state.matchId} state={seat.state.game} send={send} joinOrigin={platform.joinOrigin} pinToast={pinToast} />
        : <Activity mode={hideDesk ? "hidden" : "visible"}>
            <MobilePlay key={seat.state.matchId} state={seat.state.game} send={send} playerId={seat.playerId} failure={feedback?.ok === false ? feedback : undefined} />
          </Activity>}
    </>
  );
}
