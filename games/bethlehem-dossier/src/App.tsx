import { useEffect, useRef, useState } from "react";
import { HostBoard, hostUpdate, type PinToast } from "./components/HostBoard";
import { MobilePlay } from "./components/MobilePlay";
import { ArchiveCrestSvg } from "./components/art/PhoneAssets";
import { connectCase, validCode, type Feedback, type Platform, type Projection, type Request, type Send } from "./lib/roomClient";
import { sfx } from "./lib/sfx";

export function App({ platform }: { platform: Request & Platform }) {
  const [request, setRequest] = useState<Request | null>(platform);
  const [code, setCode] = useState(platform.code);
  const [name, setName] = useState("");
  const [seat, setSeat] = useState<{ state: Projection; playerId: string } | null>(null);
  const [pinToast, setPinToast] = useState<PinToast | null>(null);
  const [offline, setOffline] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const client = useRef<ReturnType<typeof connectCase> | null>(null);

  useEffect(() => {
    if (!pinToast) return;
    const timer = setTimeout(() => setPinToast(null), 4200);
    return () => clearTimeout(timer);
  }, [pinToast]);

  const seated = Boolean(seat);
  useEffect(() => {
    if (!feedback || !seated) return;
    const timer = setTimeout(() => setFeedback(null), 5100);
    return () => clearTimeout(timer);
  }, [feedback, seated]);

  useEffect(() => {
    if (!request) return;
    let previous: Projection | undefined;
    const connection = connectCase(platform, request, {
      onRoom(state, playerId) {
        if (previous && previous.matchId !== state.matchId) {
          setFeedback(null);
          setPinToast(null);
        } else if (playerId === "host" && previous) {
          const toast = hostUpdate(previous.game, state.game);
          if (toast) setPinToast(toast);
        }
        previous = state;
        setSeat({ state, playerId });
      },
      onFeedback: value => {
        setFeedback(value);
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
      <main className="flex min-h-screen flex-col justify-center bg-[#070E1A] p-6 text-[#EFE3C8]">
        <div className="desk-plate reg-corners mx-auto w-full max-w-sm space-y-4 p-6">
          <ArchiveCrestSvg className="mx-auto h-20 w-20" />
          <div className="text-center">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.24em] text-[#D89B2B]">Jerusalem Chancery · 4 BC</p>
            <h1 className="mt-1 font-display text-xl font-bold uppercase tracking-[0.08em] text-[#F3E8CE]">
              {host ? "The Bethlehem Dossier" : "Take a Seat at the Desk"}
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
              <label className="block font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D89B2B]">
                Case Code
                <input required maxLength={6} value={code} autoCapitalize="characters" autoComplete="off"
                  onChange={e => setCode(e.target.value.trim().toUpperCase())}
                  className="mt-1 w-full border border-[#D89B2B]/45 bg-[#060C16] p-3 font-mono text-xl font-bold tracking-[0.24em] text-[#F3E8CE] tabular-nums" />
              </label>
              <label className="block font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D89B2B]">
                Clerk Name
                <input required maxLength={24} value={name} onChange={e => setName(e.target.value)} placeholder="e.g. Sarah"
                  className="mt-1 w-full border border-[#D89B2B]/45 bg-[#060C16] p-3 font-serif text-base font-normal text-[#F3E8CE]" />
              </label>
              <button type="submit" disabled={!validCode(code) || !name.trim()}
                className="wax-btn w-full py-3 font-display text-sm font-bold uppercase tracking-[0.16em] disabled:opacity-40">
                Sit Down
              </button>
            </form>
          )}
          <a href="/#party" className="block py-2 text-center text-sm text-[#D89B2B]">Back to Sofa Arcade</a>
        </div>
      </main>
    );
  }

  const send: Send = action => {
    setFeedback(null);
    void client.current?.submit(seat.state, action);
  };
  return (
    <>
      {(feedback || offline) && (
        <div role="status" className="fixed inset-x-3 bottom-3 z-50 mx-auto flex max-w-md items-center justify-between gap-2 border border-[#D89B2B] bg-[#060C16] p-3 text-[#F3E8CE] shadow-2xl">
          <span className="font-serif text-sm">{offline ? "Disconnected. Reconnecting to the TV…" : feedback?.message}</span>
          {!offline && <button type="button" onClick={() => setFeedback(null)} aria-label="Dismiss message" className="px-2 text-xl">×</button>}
        </div>
      )}
      {platform.mode === "host"
        ? <HostBoard key={seat.state.matchId} state={seat.state.game} send={send} joinOrigin={platform.joinOrigin} pinToast={pinToast} />
        : <MobilePlay key={seat.state.matchId} state={seat.state.game} send={send} playerId={seat.playerId} />}
    </>
  );
}
