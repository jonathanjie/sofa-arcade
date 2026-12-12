import React, { useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import type { HostAction, RoomState, TrayId } from "../../shared/types";
import {
  ACT1_DISPATCHES,
  ESCAPE_NODES,
  HISTORICITY_CARDS,
  MAGI_ROADS,
  PATROL_SCHEDULE,
  TRAY_META,
  TWIST_CIPHER
} from "../../shared/puzzleData";
import { decodeWithDials } from "../../shared/validation";
import { createInitialLocalState, getInitialJoinOrigin, getTransportMode, RoomClient } from "../lib/roomClient";
import { ComicSlideshow } from "./ComicSlideshow";
import { WarRoomBackdrop } from "./art/WarRoomBackdrop";
import { JudeaEscapeMapSvg } from "./art/JudeaEscapeMapSvg";
import { DispatchGlyphIcon } from "./art/RisoIcons";
import { HistoricityMedallion, TrayEmblemIcon, UiActionIcon } from "./art/PhoneAssets";
import { sfx } from "../lib/sfx";
import { soundtrack, type MusicCue } from "../lib/soundtrack";

interface Props {
  roomCode: string;
}

const WAX_BAND: Record<string, string> = {
  Crimson: "border-t-4 border-[#A62127]",
  Ochre: "border-t-4 border-[#D89B2B]",
  Cobalt: "border-t-4 border-[#274676]"
};

const WAX_TEXT: Record<string, string> = {
  Crimson: "text-[#A62127]",
  Ochre: "text-[#8F6110]",
  Cobalt: "text-[#1E3B68]"
};

const ENVELOPE_TILTS = ["-0.65deg", "0.45deg", "0deg", "-0.45deg", "0.55deg"];
const TRAY_TILTS = ["-0.45deg", "0.4deg", "0.35deg", "-0.4deg"];

function cueForPhase(phase: RoomState["phase"]): MusicCue {
  if (phase === "LOBBY") return "silent";
  if (phase === "TWIST_CIPHER") return "twist";
  if (phase === "ACT_3_ESCAPE_MAP") return "escape";
  if (phase === "DEBRIEF_HISTORICITY") return "dawn";
  return "warroom";
}

function formatElapsed(ms: number | null): string {
  if (ms === null || !Number.isFinite(ms)) return "—";
  const totalSecs = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(totalSecs / 60);
  const s = totalSecs % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

interface PinToast {
  id: number;
  title: string;
  subtitle: string;
}

export const HostBoard: React.FC<Props> = ({ roomCode }) => {
  const [state, setState] = useState<RoomState>(() => createInitialLocalState(roomCode));
  const [showHostDrawer, setShowHostDrawer] = useState(false);
  const [showAudioPopover, setShowAudioPopover] = useState(false);
  const [sfxMuted, setSfxMuted] = useState(() => sfx.muted);
  const [sfxVolume, setSfxVolume] = useState(() => sfx.volume);
  const [musicMuted, setMusicMuted] = useState(() => soundtrack.muted);
  const [musicVolume, setMusicVolume] = useState(() => soundtrack.volume);
  const [pinToast, setPinToast] = useState<PinToast | null>(null);
  const [recentPinTray, setRecentPinTray] = useState<TrayId | null>(null);
  const [now, setNow] = useState(Date.now());
  const [lanOrigins, setLanOrigins] = useState<string[]>([]);
  const [selectedOrigin, setSelectedOrigin] = useState<string>(() => getInitialJoinOrigin());
  const transportMode = getTransportMode();
  const clientRef = useRef<RoomClient | null>(null);
  const prevPhaseRef = useRef<string>(state.phase);
  const prevPinnedRef = useRef<Partial<Record<TrayId, string>>>({});
  const prevEscapeRef = useRef<{ magi: boolean; path: boolean; seal: boolean }>({
    magi: false,
    path: false,
    seal: false
  });

  useEffect(() => {
    const client = new RoomClient(
      roomCode,
      true,
      (s) => setState(s),
      () => {},
      "host"
    );
    clientRef.current = client;
    client.send({ type: "JOIN_ROOM", playerId: "host", name: "Host", role: "host" });
    return () => client.close();
  }, [roomCode]);

  useEffect(() => {
    if (transportMode !== "lan") return;
    fetch("/api/host-info")
      .then((r) => (r.ok ? r.json() : null))
      .then((info: { primaryOrigin?: string; lanOrigins?: string[] } | null) => {
        if (!info) return;
        if (Array.isArray(info.lanOrigins) && info.lanOrigins.length > 0) {
          setLanOrigins(info.lanOrigins);
        }
        if (info.primaryOrigin) {
          setSelectedOrigin(info.primaryOrigin);
        }
      })
      .catch(() => {});
  }, [transportMode]);

  useEffect(() => {
    const unlockAudio = () => soundtrack.unlock();
    window.addEventListener("pointerdown", unlockAudio, { once: true });
    window.addEventListener("keydown", unlockAudio, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlockAudio);
      window.removeEventListener("keydown", unlockAudio);
      soundtrack.setCue("silent");
    };
  }, []);

  useEffect(() => {
    soundtrack.setCue(cueForPhase(state.phase));
  }, [state.phase]);

  useEffect(() => {
    if (prevPhaseRef.current !== state.phase) {
      const oldPhase = prevPhaseRef.current;
      prevPhaseRef.current = state.phase;
      if (state.phase === "LOBBY") {
        prevPinnedRef.current = {};
        prevEscapeRef.current = { magi: false, path: false, seal: false };
        setPinToast(null);
        setRecentPinTray(null);
      } else {
        sfx.play(state.phase === "DEBRIEF_HISTORICITY" ? "victory" : "twist");
        if (oldPhase === "ACT_1_ONBOARDING" && state.phase === "ACT_2_DOSSIER") {
          setPinToast({
            id: Date.now(),
            title: "DISPATCH LOGGED · DISP-53",
            subtitle: `Verified by ${state.act1PinnedBy ?? "Clerk"}`
          });
        }
      }
    }
  }, [state.phase, state.act1PinnedBy]);

  useEffect(() => {
    (["A", "B", "C", "D"] as TrayId[]).forEach((tid) => {
      const pin = state.pinnedFindings[tid];
      if (pin && !prevPinnedRef.current[tid]) {
        prevPinnedRef.current[tid] = pin.code;
        setRecentPinTray(tid);
        setPinToast({
          id: Date.now(),
          title: `LEDGER ${tid} LOGGED · ${pin.code}`,
          subtitle: `${pin.label} · ${pin.pinnedBy}`
        });
        sfx.play("stamp");
      } else if (!pin && prevPinnedRef.current[tid]) {
        delete prevPinnedRef.current[tid];
      }
    });

    const esc = state.escapeState;
    if (esc.magiRerouted && !prevEscapeRef.current.magi) {
      prevEscapeRef.current.magi = true;
      setPinToast({ id: Date.now(), title: "BEACON LIT · CARAVAN DIVERTED", subtitle: esc.magiCode ?? "Verified" });
      sfx.play("stamp");
    }
    if (esc.pathLocked && !prevEscapeRef.current.path) {
      prevEscapeRef.current.path = true;
      setPinToast({ id: Date.now(), title: "ESCAPE CORRIDOR LOCKED", subtitle: "Bethlehem → Brook of Egypt" });
      sfx.play("stamp");
    }
    if (esc.giftSealLocked && !prevEscapeRef.current.seal) {
      prevEscapeRef.current.seal = true;
      setPinToast({ id: Date.now(), title: "PROVISION SEAL CLEARED", subtitle: esc.giftSealCode ?? "Verified" });
      sfx.play("stamp");
    }
  }, [state.pinnedFindings, state.escapeState]);

  useEffect(() => {
    if (!pinToast) return;
    const t = setTimeout(() => setPinToast(null), 4200);
    return () => clearTimeout(t);
  }, [pinToast]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "h") setShowHostDrawer((v) => !v);
      if (e.key === "Escape") {
        setShowAudioPopover(false);
        setShowHostDrawer(false);
      }
      if (e.code === "Space" && state.phase !== "LOBBY" && !state.storySlide) {
        e.preventDefault();
        clientRef.current?.send({ type: "HOST_COMMAND", action: "TOGGLE_PAUSE" });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [state.phase, state.storySlide]);

  const sendHost = (action: HostAction) => {
    soundtrack.unlock();
    clientRef.current?.send({ type: "HOST_COMMAND", action });
  };

  const kickPlayer = (targetPlayerId: string) => {
    clientRef.current?.send({ type: "HOST_KICK_PLAYER", targetPlayerId });
  };

  const toggleMusicMute = () => {
    const next = !musicMuted;
    setMusicMuted(next);
    soundtrack.setMuted(next);
    soundtrack.unlock();
  };

  const toggleSfxMute = () => {
    const next = !sfxMuted;
    setSfxMuted(next);
    sfx.setMuted(next);
  };

  const remainingMs = state.paused
    ? state.remainingMsWhenPaused
    : state.timerEndsAt
    ? Math.max(0, state.timerEndsAt - now)
    : 55 * 60 * 1000;
  const mins = Math.floor(remainingMs / 60000);
  const secs = Math.floor((remainingMs % 60000) / 1000);
  const inGraceTime =
    state.phase !== "LOBBY" && state.phase !== "DEBRIEF_HISTORICITY" && !state.paused && remainingMs === 0;
  const bothMuted = musicMuted && sfxMuted;

  const isMidnight = state.phase === "ACT_3_ESCAPE_MAP" || state.phase === "DEBRIEF_HISTORICITY";
  const isTwist = state.phase === "TWIST_CIPHER";
  const joinUrl = `${selectedOrigin}/play?room=${state.roomCode}`;
  const playerList = Object.values(state.players);

  const activePath = state.escapeState.pathLocked
    ? state.escapeState.pathNodes
    : state.escapeState.previewPathNodes ?? ["N0"];
  const lastPreviewNode = ESCAPE_NODES.find((n) => n.id === activePath[activePath.length - 1]) ?? ESCAPE_NODES[0];
  const currentHora = lastPreviewNode.hora;
  const decodedTwist = decodeWithDials(TWIST_CIPHER.ciphertext, state.cipherDials ?? [0, 0, 0, 0]);
  const cardIdx = state.debriefCardIdx ?? 0;

  return (
    <div className="relative flex min-h-screen flex-col justify-between overflow-x-hidden bg-[#070E1A] text-[#EFE3C8]">
      <WarRoomBackdrop isTwist={isTwist} />
      <div className="riso-grain pointer-events-none fixed inset-0" />

      {/* Archival dispatch slip toast — anchored cleanly above footer */}
      {pinToast && (
        <div
          key={pinToast.id}
          className="anim-toast-in pointer-events-none fixed bottom-16 left-1/2 z-50 max-w-md border border-[#D89B2B]/70 border-l-4 border-l-[#A62127] bg-[#060C16]/96 px-5 py-2.5 text-center shadow-[0_12px_32px_rgba(4,9,18,0.85)]"
        >
          <div className="font-mono text-[11px] font-bold uppercase tracking-[0.22em] text-[#D89B2B]">
            {pinToast.title}
          </div>
          <div className="mt-0.5 font-serif text-sm italic text-[#F3E8CE]">{pinToast.subtitle}</div>
        </div>
      )}

      {/* Minimal Folio Header */}
      <header className="relative z-20 mx-auto flex w-full max-w-[1440px] items-center justify-between border-b border-[#D89B2B]/25 px-6 py-3">
        <div>
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.26em] text-[#D89B2B]">
            {isMidnight ? "Southern Judean Watch · 4 BC" : "Jerusalem Chancery · Winter, 4 BC"}
          </p>
          <h1 className="font-display text-2xl font-bold uppercase tracking-[0.07em] text-[#F3E8CE]">
            The Bethlehem Dossier
          </h1>
        </div>

        <div className="relative flex items-center gap-5">
          <div className="text-right">
            <div className="font-mono text-[9px] uppercase tracking-[0.24em] text-[#DFCFAF]/75">Case</div>
            <div className="font-mono text-xl font-bold tracking-[0.2em] text-[#F3E8CE] tabular-nums">
              {state.roomCode}
            </div>
          </div>

          {state.phase !== "LOBBY" && (
            <div className="border-l border-[#D89B2B]/25 pl-5 text-right">
              <div className="font-mono text-[9px] uppercase tracking-[0.24em] text-[#DFCFAF]/75">
                {state.paused ? "Status" : "Night Watch"}
              </div>
              <div
                className={`font-mono text-2xl font-bold tabular-nums md:text-3xl ${
                  inGraceTime ? "animate-pulse text-[#F87171]" : "text-[#D89B2B]"
                }`}
              >
                {state.paused
                  ? "PAUSED"
                  : inGraceTime
                  ? "00:00 GRACE"
                  : `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`}
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 border-l border-[#D89B2B]/25 pl-4">
            <button
              type="button"
              onClick={() => {
                soundtrack.unlock();
                setShowAudioPopover((v) => !v);
              }}
              className="inline-flex items-center gap-1.5 border border-[#EFE3C8]/25 bg-[#0A1322]/90 px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-[#EFE3C8] hover:border-[#D89B2B]"
              title="Soundtrack & Sound Effects"
            >
              <UiActionIcon name={bothMuted ? "audioOff" : "audioOn"} className="h-3.5 w-3.5 shrink-0" />
              {bothMuted ? "Muted" : "Audio"}
            </button>
            <button
              type="button"
              onClick={() => setShowHostDrawer((v) => !v)}
              className="border border-[#EFE3C8]/25 bg-[#0A1322]/90 px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-[#EFE3C8] hover:border-[#D89B2B]"
            >
              Host (H)
            </button>
          </div>

          {showAudioPopover && (
            <div className="desk-plate reg-corners absolute right-0 top-12 z-50 w-64 space-y-3 p-4 text-xs">
              <div className="flex items-center justify-between border-b border-[#D89B2B]/25 pb-2">
                <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D89B2B]">
                  Chamber Acoustics
                </span>
                <button
                  type="button"
                  onClick={() => setShowAudioPopover(false)}
                  className="font-mono text-[10px] uppercase text-[#DFCFAF] hover:text-[#F3E8CE]"
                >
                  Close
                </button>
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-serif text-sm text-[#F3E8CE]">Music Score</span>
                  <button
                    type="button"
                    onClick={toggleMusicMute}
                    className={`border px-2 py-0.5 font-mono text-[10px] font-bold ${
                      musicMuted
                        ? "border-[#EFE3C8]/25 bg-[#060C16] text-[#DFCFAF]"
                        : "border-[#D89B2B] bg-[#D89B2B] text-[#070E1A]"
                    }`}
                  >
                    {musicMuted ? "MUTED" : "ON"}
                  </button>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(musicVolume * 100)}
                  onChange={(e) => {
                    const v = Number(e.target.value) / 100;
                    setMusicVolume(v);
                    soundtrack.setVolume(v);
                    soundtrack.unlock();
                  }}
                  aria-label="Music volume"
                  className="w-full accent-[#D89B2B]"
                />
              </div>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-serif text-sm text-[#F3E8CE]">Desk Effects</span>
                  <button
                    type="button"
                    onClick={toggleSfxMute}
                    className={`border px-2 py-0.5 font-mono text-[10px] font-bold ${
                      sfxMuted
                        ? "border-[#EFE3C8]/25 bg-[#060C16] text-[#DFCFAF]"
                        : "border-[#D89B2B] bg-[#D89B2B] text-[#070E1A]"
                    }`}
                  >
                    {sfxMuted ? "MUTED" : "ON"}
                  </button>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(sfxVolume * 100)}
                  onChange={(e) => {
                    const v = Number(e.target.value) / 100;
                    setSfxVolume(v);
                    sfx.setVolume(v);
                  }}
                  aria-label="SFX volume"
                  className="w-full accent-[#D89B2B]"
                />
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Non-blocking 00:00 Dawn Grace Strip */}
      {inGraceTime && (
        <div className="relative z-10 mx-auto mt-2 flex w-full max-w-[1440px] items-center justify-between border-y border-[#A62127] bg-[#6E1217]/80 px-6 py-1.5 text-xs text-[#F3E8CE]">
          <div className="flex items-center gap-3">
            <span className="border border-[#F3E8CE]/40 bg-[#070E1A] px-2 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D89B2B]">
              First Light · Grace Time
            </span>
            <span className="font-serif italic text-sm">
              Watchmen are lighting the gate braziers. Complete the active mission without losing your records.
            </span>
          </div>
          <button
            type="button"
            onClick={() => sendHost("ADJUST_TIMER_PLUS5")}
            className="brass-btn shrink-0 px-2.5 py-1 font-mono text-[11px] font-bold uppercase tracking-wider"
          >
            +5 Min
          </button>
        </div>
      )}

      {/* Main Projector Stage */}
      <main className="relative z-10 mx-auto w-full max-w-[1440px] flex-1 px-6 py-4">
        {state.storySlide ? (
          <ComicSlideshow
            slideState={state.storySlide}
            onPrev={() => sendHost("STORY_PREV")}
            onNext={() => sendHost("STORY_NEXT")}
            onDismiss={() => sendHost("STORY_DISMISS")}
          />
        ) : (
          <>
            {state.phase === "LOBBY" && (
              <div className="mx-auto grid max-w-5xl grid-cols-1 gap-8 pt-2 md:grid-cols-12">
                {/* Physical Parchment Summons */}
                <div className="folio-sheet md:col-span-6 flex flex-col items-center justify-between p-7 text-center">
                  <div className="w-full border-b border-[#0B1628]/20 pb-2 font-mono text-[10px] font-bold uppercase tracking-[0.24em] text-[#7E191E]">
                    {transportMode === "lan"
                      ? "Table Wireless Summons · Phones Ready"
                      : transportMode === "partykit"
                      ? "Relay Desk Active"
                      : "Single-Device Table · Run LAN Server for Phones"}
                  </div>

                  <div className="my-5 border border-[#0B1628]/25 bg-white/75 p-3">
                    <QRCodeSVG value={joinUrl} size={200} fgColor="#0B1628" bgColor="#F3E8CE" />
                  </div>

                  <div>
                    <div className="font-mono text-[10px] font-bold uppercase tracking-[0.24em] text-[#121B2B]/70">
                      Scan on Phone or Enter Case Code
                    </div>
                    <div className="mt-1 font-mono text-5xl font-bold tracking-[0.22em] text-[#121B2B] tabular-nums">
                      {state.roomCode}
                    </div>
                    <div className="mt-2 font-mono text-xs text-[#121B2B]/75">{joinUrl}</div>
                  </div>

                  {lanOrigins.length > 1 && (
                    <div className="mt-4 flex flex-wrap justify-center gap-2 border-t border-[#0B1628]/15 pt-3">
                      {lanOrigins.map((originOption) => (
                        <button
                          key={originOption}
                          type="button"
                          onClick={() => setSelectedOrigin(originOption)}
                          className={`border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                            selectedOrigin === originOption
                              ? "border-[#A62127] bg-[#A62127] text-[#F3E8CE]"
                              : "border-[#0B1628]/30 bg-transparent text-[#121B2B]"
                          }`}
                        >
                          {originOption.replace("http://", "")}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Seated Clerks Ledger */}
                <div className="desk-plate reg-corners md:col-span-6 flex flex-col justify-between p-7">
                  <div>
                    <div className="flex items-baseline justify-between border-b border-[#D89B2B]/25 pb-3">
                      <h2 className="font-display text-xl font-bold uppercase tracking-[0.08em] text-[#F3E8CE]">
                        Seated Clerks
                      </h2>
                      <span className="font-mono text-xs text-[#D89B2B] tabular-nums">
                        {playerList.length} / 6 at Table
                      </span>
                    </div>

                    <div className="mt-4">
                      {playerList.length === 0 ? (
                        <p className="py-8 font-serif text-base italic text-[#DFCFAF]/75">
                          Waiting for 2–6 clerks to scan the summons sheet on their phones...
                        </p>
                      ) : (
                        <div className="divide-y divide-[#D89B2B]/15">
                          {playerList.map((p, idx) => (
                            <div key={p.id} className="flex items-center justify-between py-2.5">
                              <div className="flex items-center gap-3">
                                <span className="font-mono text-xs text-[#D89B2B]/70 tabular-nums">
                                  {String(idx + 1).padStart(2, "0")}
                                </span>
                                <span
                                  className={`h-2 w-2 rounded-full ${
                                    p.connected ? "bg-[#D89B2B]" : "bg-[#A62127]"
                                  }`}
                                  title={p.connected ? "Connected" : "Reconnecting"}
                                />
                                <span className="font-serif text-lg font-medium text-[#F3E8CE]">{p.name}</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => kickPlayer(p.id)}
                                title={`Remove ${p.name}`}
                                aria-label={`Remove ${p.name}`}
                                className="border border-[#EFE3C8]/20 px-2 py-0.5 font-mono text-xs text-[#DFCFAF] hover:border-[#A62127] hover:bg-[#A62127] hover:text-[#F3E8CE]"
                              >
                                ×
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => sendHost("START_GAME")}
                    className="wax-btn mt-8 w-full py-3.5 font-display text-base font-bold uppercase tracking-[0.18em]"
                  >
                    Open the Dossier (Act I)
                  </button>
                </div>
              </div>
            )}

            {state.phase === "ACT_1_ONBOARDING" && (
              <div className="space-y-5 pt-1">
                <div className="flex items-baseline justify-between border-b border-[#D89B2B]/20 pb-2.5">
                  <div>
                    <h2 className="font-display text-2xl font-bold uppercase tracking-[0.06em] text-[#D89B2B]">
                      I · Five Intercepted Envoy Packets
                    </h2>
                    <p className="font-serif text-sm italic text-[#DFCFAF]">
                      Compare Card 1 and Card 2 across the table, then log the genuine envelope on any phone.
                    </p>
                  </div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#DFCFAF]/75">
                    Fish Gate Archive
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 pt-2 md:grid-cols-5">
                  {ACT1_DISPATCHES.map((d, idx) => (
                    <div
                      key={d.id}
                      style={{ transform: `rotate(${ENVELOPE_TILTS[idx] ?? "0deg"})` }}
                      className={`folio-sheet flex flex-col justify-between p-4 ${WAX_BAND[d.wax] ?? ""}`}
                    >
                      <div>
                        <div className="flex items-baseline justify-between border-b border-[#0B1628]/20 pb-2">
                          <span className="font-mono text-lg font-bold text-[#121B2B] tabular-nums">{d.id}</span>
                          <span className={`font-mono text-[10px] font-bold uppercase tracking-[0.14em] ${WAX_TEXT[d.wax] ?? ""}`}>
                            {d.wax} Wax
                          </span>
                        </div>
                        <div className="my-4 flex flex-col items-center justify-center border-y border-[#0B1628]/15 py-3.5">
                          <DispatchGlyphIcon glyph={d.glyph} className="h-11 w-11" />
                          <span className="mt-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#121B2B]">
                            {d.glyph}
                          </span>
                        </div>
                      </div>
                      <dl className="divide-y divide-[#0B1628]/12 font-serif text-xs">
                        <div className="flex justify-between py-1">
                          <dt className="text-[#121B2B]/70">Gate</dt>
                          <dd className="font-semibold text-[#121B2B]">{d.gate}</dd>
                        </div>
                        <div className="flex justify-between py-1">
                          <dt className="text-[#121B2B]/70">Watch</dt>
                          <dd className="font-semibold text-[#121B2B]">{d.hour}</dd>
                        </div>
                        <div className="flex justify-between py-1">
                          <dt className="text-[#121B2B]/70">Weight</dt>
                          <dd className="font-semibold text-[#121B2B] tabular-nums">{d.weight} drachmae</dd>
                        </div>
                      </dl>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {state.phase === "ACT_2_DOSSIER" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-4 border-b border-[#D89B2B]/20 pb-2.5">
                  <div>
                    <h2 className="font-display text-2xl font-bold uppercase tracking-[0.06em] text-[#D89B2B]">
                      II · The Four Ledgers
                    </h2>
                    <p className="font-serif text-sm italic text-[#DFCFAF]">
                      Trade notes across the table — every ledger hides a figure another clerk needs.
                    </p>
                  </div>

                  {/* Brass Astrolabe Projection Dial */}
                  <div className="desk-plate flex items-center gap-3 px-4 py-2">
                    <svg viewBox="0 0 80 80" className="h-12 w-12 shrink-0">
                      <circle cx="40" cy="40" r="35" fill="#060D18" stroke="#D89B2B" strokeWidth="1.5" />
                      <text x="40" y="13" textAnchor="middle" fill="#DFCFAF" fontSize="7" fontWeight="bold">0°</text>
                      <text x="68" y="42" textAnchor="middle" fill="#DFCFAF" fontSize="7">90°</text>
                      <text x="40" y="72" textAnchor="middle" fill="#DFCFAF" fontSize="7">180°</text>
                      <text x="12" y="42" textAnchor="middle" fill="#DFCFAF" fontSize="7">270°</text>
                      <g
                        transform={`rotate(${state.astrolabeRotationDeg} 40 40)`}
                        style={{ transition: "transform 220ms cubic-bezier(0.34, 1.56, 0.64, 1)" }}
                      >
                        <polygon points="40,14 44,40 40,66 36,40" fill="#D89B2B" />
                        <polygon points="40,14 44,40 36,40" fill="#A62127" />
                        <circle cx="40" cy="40" r="3.5" fill="#F3E8CE" />
                      </g>
                    </svg>
                    <div className="font-mono text-xs tabular-nums">
                      <div className="text-[9px] uppercase tracking-[0.18em] text-[#D89B2B]">Astrolabe Offset</div>
                      <div className="text-sm font-bold text-[#F3E8CE]">{state.astrolabeRotationDeg}°</div>
                      {state.projectedBearingDeg !== null && (
                        <div className="text-[11px] text-[#D89B2B]">Sighting: {state.projectedBearingDeg}°</div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Case-Board 2x2 Grid with Crimson Silk Threads */}
                <div className="relative grid grid-cols-1 gap-6 pt-1 md:grid-cols-2">
                  <svg
                    viewBox="0 0 1000 420"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-0 hidden h-full w-full md:block"
                  >
                    {[
                      { a: "A" as TrayId, b: "B" as TrayId, d: "M 260 110 L 740 110" },
                      { a: "A" as TrayId, b: "C" as TrayId, d: "M 260 110 L 260 310" },
                      { a: "A" as TrayId, b: "D" as TrayId, d: "M 260 110 L 740 310" },
                      { a: "B" as TrayId, b: "C" as TrayId, d: "M 740 110 L 260 310" },
                      { a: "C" as TrayId, b: "D" as TrayId, d: "M 260 310 L 740 310" }
                    ].map((link) => {
                      const active = Boolean(state.pinnedFindings[link.a] && state.pinnedFindings[link.b]);
                      const partial = Boolean(state.pinnedFindings[link.a] || state.pinnedFindings[link.b]);
                      return (
                        <path
                          key={`${link.a}-${link.b}`}
                          d={link.d}
                          fill="none"
                          stroke={active ? "#A62127" : "#D89B2B"}
                          strokeOpacity={active ? 0.92 : partial ? 0.42 : 0.16}
                          strokeWidth={active ? 4 : 2}
                          strokeDasharray={active ? "10 6" : "6 8"}
                          className={active ? "anim-dash" : ""}
                        />
                      );
                    })}
                    <circle
                      cx="500"
                      cy="210"
                      r="8"
                      fill={(["A", "B", "C", "D"] as TrayId[]).some((t) => Boolean(state.pinnedFindings[t])) ? "#A62127" : "#0B1628"}
                      stroke="#D89B2B"
                      strokeWidth="2"
                    />
                  </svg>

                  {(["A", "B", "C", "D"] as TrayId[]).map((tid, idx) => {
                    const meta = TRAY_META[tid];
                    const pin = state.pinnedFindings[tid];
                    const ownerId = state.trayOwners[tid];
                    const ownerName = ownerId ? state.players[ownerId]?.name : null;
                    const justPinned = recentPinTray === tid;
                    return (
                      <div
                        key={tid}
                        style={{ transform: `rotate(${TRAY_TILTS[idx] ?? "0deg"})` }}
                        className={`relative z-10 flex min-h-[188px] flex-col justify-between p-6 transition ${
                          pin ? "folio-sheet" : "desk-plate"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <span className="flex items-center gap-3">
                            <TrayEmblemIcon tray={tid} className="h-8 w-8 shrink-0" />
                            <span>
                              <span
                                className={`block font-mono text-[10px] uppercase tracking-[0.2em] ${
                                  pin ? "text-[#7E191E]" : "text-[#D89B2B]"
                                }`}
                              >
                                Ledger {tid}
                              </span>
                              <span className="font-display text-lg font-bold tracking-[0.04em]">
                                {meta.name}
                              </span>
                            </span>
                          </span>

                          {pin ? (
                            <span className={`ink-stamp shrink-0 ${justPinned ? "anim-stamp-slam" : ""}`}>
                              Logged
                            </span>
                          ) : (
                            <span className="shrink-0 border border-[#D89B2B]/35 bg-[#060C16] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#D89B2B]">
                              {ownerName ? `With ${ownerName}` : "On Desk"}
                            </span>
                          )}
                        </div>

                        {pin ? (
                          <div className="mt-4 border-t border-[#0B1628]/20 pt-3">
                            <div className="font-mono text-3xl font-bold tracking-[0.08em] text-[#A62127] tabular-nums">
                              {pin.code}
                            </div>
                            <div className="mt-1 font-serif text-base font-semibold text-[#121B2B]">{pin.label}</div>
                            <div className="mt-0.5 font-serif text-xs italic text-[#121B2B]/70">
                              Entered by {pin.pinnedBy}
                            </div>
                          </div>
                        ) : (
                          <p className="mt-4 border-t border-[#D89B2B]/15 pt-3 font-serif text-sm italic text-[#DFCFAF]/80">
                            Take Ledger {tid} on a phone to examine documents and trade cross-references across the table.
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {state.phase === "TWIST_CIPHER" && (
              <div className="desk-plate reg-corners mx-auto max-w-4xl space-y-6 border-[#A62127]/70 p-8 text-center">
                <div>
                  <p className="font-mono text-[11px] font-bold uppercase tracking-[0.28em] text-[#F87171]">
                    Intercepted Red-Wax Annex · Order #9
                  </p>
                  <h2 className="mt-1 font-display text-3xl font-bold uppercase tracking-[0.08em] text-[#F3E8CE]">
                    Brass Four-Ring Cipher Box
                  </h2>
                </div>

                <div className="mx-auto grid max-w-2xl grid-cols-4 gap-4">
                  {(["A", "B", "C", "D"] as TrayId[]).map((t, idx) => (
                    <div key={t} className="border border-[#D89B2B]/60 bg-[#060C16] p-3">
                      <div className="whitespace-nowrap font-mono text-xs text-[#D89B2B]">
                        Ring {t} · {state.pinnedFindings[t]?.code ?? "—"}
                      </div>
                      <div className="mt-1 font-mono text-4xl font-bold text-[#F3E8CE] tabular-nums">
                        {state.cipherDials?.[idx] ?? 0}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="border-y border-[#D89B2B]/35 bg-[#060C16]/85 px-6 py-5">
                  <div className="mb-2 font-mono text-[11px] uppercase tracking-[0.24em] text-[#DFCFAF]/80">
                    Ciphertext: {TWIST_CIPHER.ciphertext}
                  </div>
                  <div className="font-mono text-4xl font-bold tracking-[0.24em] text-[#D89B2B]">
                    {decodedTwist}
                  </div>
                </div>

                <p className="font-serif text-base italic text-[#DFCFAF]">
                  Engraved Rule: Dial the final digit of Ledgers A, B, C, and D in sequence on any phone to turn the brass rings.
                </p>
              </div>
            )}

            {state.phase === "ACT_3_ESCAPE_MAP" && (
              <div className="grid grid-cols-12 gap-5">
                {/* Full-bleed Recessed Map Plate */}
                <div className="desk-plate reg-corners col-span-8 flex flex-col justify-between p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <h2 className="font-display text-lg font-bold uppercase tracking-[0.06em] text-[#D89B2B] md:text-xl">
                      Escape Map of Judea · Active Watch: {currentHora}
                    </h2>
                    {state.escapeState.fogActive && (
                      <span className="border border-[#EFE3C8]/35 bg-[#060C16] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#F3E8CE]">
                        Southern Mist Active
                      </span>
                    )}
                  </div>
                  <JudeaEscapeMapSvg
                    activePath={activePath}
                    pathLocked={state.escapeState.pathLocked}
                    currentHora={currentHora}
                    fogActive={state.escapeState.fogActive}
                  />
                </div>

                {/* Unified Tactical Dispatch Folio */}
                <div className="desk-plate col-span-4 flex flex-col justify-between divide-y divide-[#D89B2B]/20 p-4 text-xs">
                  <div className="pb-2.5">
                    <h3 className="font-display text-xs font-bold uppercase tracking-[0.16em] text-[#D89B2B]">
                      Escape Objectives
                    </h3>
                    <ul className="mt-1.5 space-y-1 font-serif text-sm">
                      <li className={state.escapeState.magiRerouted ? "font-semibold text-[#D89B2B]" : "text-[#DFCFAF]"}>
                        {state.escapeState.magiRerouted ? "✓" : "○"} I. Reroute Scholars ({state.escapeState.magiCode ?? "Pending"})
                      </li>
                      <li className={state.escapeState.pathLocked ? "font-semibold text-[#D89B2B]" : "text-[#DFCFAF]"}>
                        {state.escapeState.pathLocked ? "✓" : "○"} II. Night Route ({state.escapeState.pathLocked ? "Locked" : "Pending"})
                      </li>
                      <li className={state.escapeState.giftSealLocked ? "font-semibold text-[#D89B2B]" : "text-[#DFCFAF]"}>
                        {state.escapeState.giftSealLocked ? "✓" : "○"} III. Provision Seal ({state.escapeState.giftSealCode ?? "Pending"})
                      </li>
                    </ul>
                  </div>

                  <div className="py-2.5">
                    <h3 className="font-display text-xs font-bold uppercase tracking-[0.16em] text-[#D89B2B]">
                      Garrison Patrol Hours
                    </h3>
                    <div className="mt-1.5 space-y-0.5">
                      {PATROL_SCHEDULE.map((p) => (
                        <div key={p.nodeId} className="flex justify-between gap-2 border-b border-[#060C16]/80 py-0.5">
                          <span className="font-mono text-[#EFE3C8]">{p.nodeId} · {p.location}</span>
                          <span className="shrink-0 whitespace-nowrap font-mono font-semibold text-red-300 tabular-nums">
                            {p.patrolHours}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2.5">
                    <h3 className="font-display text-xs font-bold uppercase tracking-[0.16em] text-[#D89B2B]">
                      Eastern Return Roads
                    </h3>
                    <div className="mt-1.5 space-y-0.5">
                      {MAGI_ROADS.map((r) => (
                        <div key={r.code} className="flex justify-between gap-2 border-b border-[#060C16]/80 py-0.5">
                          <span className="font-mono font-semibold text-[#EFE3C8]">
                            {r.code} ({r.bearing} / {r.beacon})
                          </span>
                          <span className={r.status === "Clear" ? "font-mono font-semibold text-[#D89B2B]" : "font-mono text-red-300"}>
                            {r.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {state.phase === "DEBRIEF_HISTORICITY" && (
              <div className="mx-auto max-w-4xl space-y-4">
                <div className="desk-plate grid grid-cols-1 gap-4 px-5 py-3 text-xs md:grid-cols-3">
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#D89B2B]">Time Elapsed</div>
                    <div className="mt-0.5 font-mono text-xl font-bold text-[#F3E8CE] tabular-nums">
                      {formatElapsed(state.completedElapsedMs)}
                    </div>
                  </div>
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#D89B2B]">Hints Used</div>
                    <div className="mt-0.5 font-mono text-xl font-bold text-[#F3E8CE] tabular-nums">
                      {state.hintsUsedCount}
                    </div>
                  </div>
                  <div>
                    <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#D89B2B]">
                      Seated Clerks ({playerList.length})
                    </div>
                    <div className="mt-0.5 truncate font-serif text-base font-medium text-[#F3E8CE]">
                      {playerList.length > 0 ? playerList.map((p) => p.name).join(" · ") : "Host Solo Table"}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <h2 className="font-display text-2xl font-bold uppercase tracking-[0.06em] text-[#D89B2B]">
                    Historicity Debrief
                  </h2>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => sendHost("DEBRIEF_PREV")}
                      className="border border-[#D89B2B]/50 px-4 py-1.5 font-mono text-xs uppercase tracking-[0.14em] text-[#F3E8CE] hover:border-[#D89B2B]"
                    >
                      ← Prev
                    </button>
                    <button
                      type="button"
                      onClick={() => sendHost("DEBRIEF_NEXT")}
                      className="brass-btn px-4 py-1.5 font-mono text-xs font-bold uppercase tracking-[0.14em] tabular-nums"
                    >
                      Next ({cardIdx + 1}/{HISTORICITY_CARDS.length}) →
                    </button>
                  </div>
                </div>

                <div className="folio-sheet p-7 text-[#121B2B]">
                  <div className="flex items-center gap-5 border-b border-[#0B1628]/20 pb-4">
                    <HistoricityMedallion index={cardIdx} className="h-16 w-16 shrink-0" />
                    <h3 className="font-display text-xl font-bold tracking-[0.04em] text-[#A62127] md:text-2xl">
                      {HISTORICITY_CARDS[cardIdx].title}
                    </h3>
                  </div>
                  <div className="mt-4 space-y-4 font-serif text-base leading-relaxed md:text-lg">
                    <p>
                      <span className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#121B2B]/70">
                        The Common Image ·{" "}
                      </span>
                      {HISTORICITY_CARDS[cardIdx].myth}
                    </p>
                    <p>
                      <span className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#7E191E]">
                        1st-Century Record ·{" "}
                      </span>
                      {HISTORICITY_CARDS[cardIdx].history}
                    </p>
                    <div className="border-l-4 border-[#A62127] bg-[#E3D1AB] p-4 text-[#121B2B]">
                      <div className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#7E191E]">
                        For the Table
                      </div>
                      <p className="mt-1 italic">{HISTORICITY_CARDS[cardIdx].meaning}</p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* Recessed Lower-Third Chronicle Strip */}
      <footer className="relative z-10 border-t border-[#D89B2B]/25 bg-[#060C16]/90 px-6 py-2.5">
        <p className="mx-auto max-w-[1440px] font-serif text-base italic text-[#EFE3C8] md:text-lg">
          {state.lastCaption}
        </p>
      </footer>

      {/* Discreet Host Control Drawer */}
      {showHostDrawer && (
        <div className="desk-plate reg-corners fixed right-6 top-16 z-50 max-h-[82vh] w-72 space-y-2 overflow-y-auto p-4 text-xs">
          <div className="flex items-center justify-between border-b border-[#D89B2B]/25 pb-2">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D89B2B]">
              Host Controls
            </span>
            <button type="button" onClick={() => setShowHostDrawer(false)} className="font-mono text-[10px] uppercase text-[#DFCFAF]">
              Close
            </button>
          </div>
          <button type="button" onClick={() => sendHost("TOGGLE_PAUSE")} className="w-full border border-[#D89B2B]/30 bg-[#0B1628] py-2 font-mono text-[11px] uppercase tracking-wider text-[#F3E8CE] hover:border-[#D89B2B]">
            Pause / Resume Watch
          </button>
          <div className="flex gap-2">
            <button type="button" onClick={() => sendHost("ADJUST_TIMER_MINUS5")} className="flex-1 border border-[#D89B2B]/30 bg-[#0B1628] py-2 font-mono text-[11px] text-[#F3E8CE] hover:border-[#D89B2B]">
              −5 Min
            </button>
            <button type="button" onClick={() => sendHost("ADJUST_TIMER_PLUS5")} className="flex-1 border border-[#D89B2B]/30 bg-[#0B1628] py-2 font-mono text-[11px] text-[#F3E8CE] hover:border-[#D89B2B]">
              +5 Min
            </button>
          </div>
          <button type="button" onClick={() => sendHost("REPLAY_STORY")} className="w-full border border-[#D89B2B]/40 bg-[#060C16] py-2 font-mono text-[11px] uppercase tracking-wider text-[#D89B2B]">
            Replay Story Plates
          </button>
          <button type="button" onClick={() => sendHost("COURIER_BURST_IN")} className="brass-btn w-full py-2 font-mono text-[11px] font-bold uppercase tracking-wider">
            Courier Seizure (Skip Act II)
          </button>
          <button type="button" onClick={() => sendHost("TOGGLE_FOG")} className="w-full border border-[#EFE3C8]/25 bg-[#0B1628] py-2 font-mono text-[11px] uppercase tracking-wider text-[#F3E8CE]">
            Toggle Southern Mist (Act III)
          </button>
          <button type="button" onClick={() => sendHost("ADVANCE_PHASE")} className="w-full border border-[#EFE3C8]/20 bg-[#060C16] py-2 font-mono text-[11px] uppercase tracking-wider text-[#DFCFAF]">
            Force Next Chapter →
          </button>
          {playerList.length > 0 && (
            <div className="space-y-1 border-t border-[#D89B2B]/25 pt-2">
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#D89B2B]">
                Seated Clerks ({playerList.length})
              </div>
              {playerList.map((p) => (
                <div key={p.id} className="flex items-center justify-between border border-[#D89B2B]/15 bg-[#060C16] px-2.5 py-1">
                  <span className="truncate font-serif text-sm text-[#F3E8CE]">{p.name}</span>
                  <button
                    type="button"
                    onClick={() => kickPlayer(p.id)}
                    className="ml-2 shrink-0 border border-[#A62127]/70 px-2 py-0.5 font-mono text-[10px] font-bold text-[#F87171] hover:bg-[#A62127] hover:text-[#F3E8CE]"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
          <button type="button" onClick={() => sendHost("RESET_ROOM")} className="wax-btn w-full py-2 font-mono text-[11px] font-bold uppercase tracking-wider">
            Reset Table
          </button>
        </div>
      )}
    </div>
  );
};
