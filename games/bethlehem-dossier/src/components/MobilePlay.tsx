import React, { useEffect, useRef, useState } from "react";
import type { RoomState, TrayId } from "../../shared/types";
import { ACT1_DISPATCHES, HISTORICITY_CARDS, STORY_DECKS, TRAY_META } from "../../shared/puzzleData";
import { createInitialLocalState, getOrCreatePlayerId, RoomClient } from "../lib/roomClient";
import { TrayA } from "./trays/TrayA";
import { TrayB } from "./trays/TrayB";
import { TrayC } from "./trays/TrayC";
import { TrayD } from "./trays/TrayD";
import { Act3Mobile } from "./Act3Mobile";
import { TwistCipher } from "./TwistCipher";
import { DossierLocker } from "./DossierLocker";
import { sfx } from "../lib/sfx";
import {
  Act1ShiftVisual,
  ArchiveCrestSvg,
  DeskStandbySvg,
  DispatchEnvelopeIcon,
  HistoricityMedallion,
  TrayEmblemIcon,
  UiActionIcon
} from "./art/PhoneAssets";

interface Props {
  initialRoomCode: string;
}

const PHASE_STEPS: { id: RoomState["phase"]; label: string }[] = [
  { id: "ACT_1_ONBOARDING", label: "I" },
  { id: "ACT_2_DOSSIER", label: "II" },
  { id: "TWIST_CIPHER", label: "IX" },
  { id: "ACT_3_ESCAPE_MAP", label: "III" },
  { id: "DEBRIEF_HISTORICITY", label: "Debrief" }
];

/** Framed 16:9 copy of the plate shown on the main screen. */
const SlidePreview: React.FC<{ src: string; alt: string; onZoom?: () => void }> = ({ src, alt, onZoom }) => {
  const [failed, setFailed] = useState(false);
  return (
    <button
      type="button"
      onClick={onZoom}
      className="group relative aspect-video w-full overflow-hidden border border-[#D89B2B]/55 bg-[#060C16] text-left shadow-[0_6px_18px_rgba(4,9,18,0.6)]"
      title="Tap to inspect plate"
    >
      {failed ? (
        <div className="flex h-full w-full items-center justify-center">
          <ArchiveCrestSvg className="h-20 w-20 opacity-80" />
        </div>
      ) : (
        <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} className="h-full w-full object-cover" />
      )}
      <span className="absolute bottom-2 right-2 border border-[#D89B2B]/60 bg-[#060C16]/90 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#D89B2B]">
        Inspect Plate
      </span>
    </button>
  );
};

export const MobilePlay: React.FC<Props> = ({ initialRoomCode }) => {
  const playerId = getOrCreatePlayerId();
  const [roomCode, setRoomCode] = useState(initialRoomCode);
  const [name, setName] = useState(() => localStorage.getItem("bethlehem_player_name") || "");
  const [joined, setJoined] = useState(() => Boolean(localStorage.getItem("bethlehem_player_name")));
  const [state, setState] = useState<RoomState>(() => createInitialLocalState(initialRoomCode));
  const [activeTray, setActiveTray] = useState<TrayId>("A");
  const [guidedMode, setGuidedMode] = useState(() => localStorage.getItem("bethlehem_guided") !== "false");
  const [showHints, setShowHints] = useState(false);
  const [hintTier, setHintTier] = useState<0 | 1 | 2 | 3>(0);
  const [lockerOpen, setLockerOpen] = useState(false);
  const [soloShowAllCards, setSoloShowAllCards] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [joinNotice, setJoinNotice] = useState<string | null>(null);
  const [act1Pick, setAct1Pick] = useState("");
  const [now, setNow] = useState(Date.now());
  const [profileOpen, setProfileOpen] = useState(false);
  const [draftName, setDraftName] = useState(name);
  const [sfxMuted, setSfxMuted] = useState(() => sfx.muted);
  const [zoomedSlideOpen, setZoomedSlideOpen] = useState(false);
  const clientRef = useRef<RoomClient | null>(null);
  const wasRegisteredRef = useRef(false);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    setZoomedSlideOpen(false);
  }, [state.storySlide?.deckId, state.storySlide?.index, state.storySlide]);

  useEffect(() => {
    if (!joined) {
      wasRegisteredRef.current = false;
      return;
    }
    const client = new RoomClient(
      roomCode,
      false,
      (s) => {
        const isInRoom = Boolean(s.players[playerId]);
        if (isInRoom) {
          wasRegisteredRef.current = true;
        } else if (wasRegisteredRef.current && s.roomCode === roomCode) {
          wasRegisteredRef.current = false;
          setJoined(false);
          setFeedback(null);
          setAct1Pick("");
          setShowHints(false);
          setHintTier(0);
          setLockerOpen(false);
          setProfileOpen(false);
          setJoinNotice(
            s.phase === "LOBBY"
              ? "Table reset by Host — tap Sit Down to rejoin."
              : "Seat cleared by Host — tap Sit Down to rejoin."
          );
          setState(s);
          return;
        }
        setState(s);
      },
      (fb) => {
        if (fb.playerId === playerId) {
          setFeedback({ ok: fb.ok, message: fb.message });
          sfx.play(fb.ok ? "pin" : "error");
        }
      },
      playerId
    );
    clientRef.current = client;
    client.send({ type: "JOIN_ROOM", playerId, name, role: "player" });
    return () => client.close();
  }, [joined, roomCode, playerId]);

  if (!joined) {
    return (
      <div className="flex min-h-screen flex-col justify-center bg-[#070E1A] p-6 text-[#EFE3C8]">
        <div className="desk-plate reg-corners mx-auto w-full max-w-sm space-y-4 p-6">
          <ArchiveCrestSvg className="mx-auto h-20 w-20" />
          <div className="text-center">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.24em] text-[#D89B2B]">
              Jerusalem Chancery · 4 BC
            </div>
            <h1 className="mt-1 font-display text-xl font-bold uppercase tracking-[0.08em] text-[#F3E8CE]">
              Take a Seat at the Desk
            </h1>
          </div>
          {joinNotice && (
            <div className="border-l-2 border-[#D89B2B] bg-[#060C16] px-3 py-2 font-serif text-xs italic text-[#D89B2B]">
              {joinNotice}
            </div>
          )}
          <div>
            <label className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D89B2B]">
              Case Code
            </label>
            <input
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
              className="mt-1 w-full border border-[#D89B2B]/45 bg-[#060C16] p-3 font-mono text-xl font-bold tracking-[0.24em] text-[#F3E8CE] tabular-nums"
            />
          </div>
          <div>
            <label className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D89B2B]">
              Clerk Name
            </label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Sarah"
              className="mt-1 w-full border border-[#D89B2B]/45 bg-[#060C16] p-3 font-serif text-base text-[#F3E8CE]"
            />
          </div>
          <button
            type="button"
            disabled={!name.trim()}
            onClick={() => {
              const trimmed = name.trim();
              localStorage.setItem("bethlehem_player_name", trimmed);
              setName(trimmed);
              setDraftName(trimmed);
              setJoinNotice(null);
              setFeedback(null);
              setJoined(true);
            }}
            className="wax-btn w-full py-3 font-display text-sm font-bold uppercase tracking-[0.16em] disabled:opacity-40"
          >
            Sit Down
          </button>
        </div>
      </div>
    );
  }

  const currentOwnerId = state.trayOwners[activeTray];
  const isOwner = currentOwnerId === playerId;
  const isOpen = currentOwnerId === null;
  const ownerName = currentOwnerId ? state.players[currentOwnerId]?.name ?? "Clerk" : null;
  const readOnly = !isOwner;

  const playerCount = Object.keys(state.players).length;
  const seatIndex = state.players[playerId]?.seatIndex ?? 0;
  const showCard1 = soloShowAllCards || playerCount < 2 || seatIndex % 2 === 0;
  const showCard2 = soloShowAllCards || playerCount < 2 || seatIndex % 2 === 1;

  const activeSlide = state.storySlide
    ? STORY_DECKS[state.storySlide.deckId][state.storySlide.index]
    : null;

  const showLockerButton = state.phase === "TWIST_CIPHER" || state.phase === "ACT_3_ESCAPE_MAP";
  const remainingMs = state.paused
    ? state.remainingMsWhenPaused
    : state.timerEndsAt
    ? Math.max(0, state.timerEndsAt - now)
    : 55 * 60 * 1000;
  const mins = Math.floor(remainingMs / 60000);
  const secs = Math.floor((remainingMs % 60000) / 1000);
  const inGraceTime =
    state.phase !== "LOBBY" && state.phase !== "DEBRIEF_HISTORICITY" && !state.paused && remainingMs === 0;
  const activeStepIdx = PHASE_STEPS.findIndex((p) => p.id === state.phase);
  const pinnedList = (["A", "B", "C", "D"] as TrayId[]).filter((t) => Boolean(state.pinnedFindings[t]));
  const displayName = state.players[playerId]?.name ?? name;

  return (
    <div className="min-h-screen bg-[#070E1A] pb-24 text-[#EFE3C8]">
      {/* Sticky Minimal Chancery Header */}
      <div className="sticky top-0 z-20 border-b border-[#D89B2B]/30 bg-[#060C16]/96 px-4 py-2 backdrop-blur">
        <div className="flex items-center justify-between gap-2">
          <div className="relative flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setDraftName(displayName);
                setProfileOpen((v) => !v);
              }}
              className="flex min-w-0 items-center gap-1 border-b border-[#D89B2B]/35 px-1 py-0.5 text-left font-serif text-sm font-semibold text-[#F3E8CE] hover:border-[#D89B2B]"
              title="Rename / Leave Seat / Sound"
            >
              <span className="truncate">{displayName}</span>
              <span className="shrink-0 font-mono text-[10px] text-[#D89B2B]">▾</span>
            </button>
            {state.phase === "LOBBY" && (
              <span className="shrink-0 font-mono text-[11px] uppercase tracking-[0.14em] text-[#D89B2B] tabular-nums">
                {state.roomCode}
              </span>
            )}

            {profileOpen && (
              <div className="desk-plate reg-corners absolute left-0 top-9 z-40 w-64 space-y-2.5 p-3.5 text-xs shadow-2xl">
                <div className="flex items-center justify-between border-b border-[#D89B2B]/25 pb-1.5">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#D89B2B]">
                    Clerk Seat · {state.roomCode}
                  </span>
                  <button type="button" onClick={() => setProfileOpen(false)} className="font-mono text-[10px] uppercase text-[#DFCFAF]">
                    Close
                  </button>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const trimmed = draftName.trim().slice(0, 24) || "Clerk";
                    setName(trimmed);
                    localStorage.setItem("bethlehem_player_name", trimmed);
                    clientRef.current?.send({ type: "RENAME_PLAYER", playerId, name: trimmed });
                    setProfileOpen(false);
                  }}
                  className="flex gap-1.5"
                >
                  <input
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    placeholder="Your name"
                    className="min-w-0 flex-1 border border-[#D89B2B]/40 bg-[#060C16] px-2 py-1 font-serif text-xs text-[#F3E8CE]"
                  />
                  <button type="submit" className="brass-btn px-2.5 py-1 font-mono text-[10px] font-bold uppercase">
                    Save
                  </button>
                </form>
                <div className="flex items-center justify-between">
                  <span className="font-serif text-xs text-[#DFCFAF]">Desk Effects</span>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !sfxMuted;
                      setSfxMuted(next);
                      sfx.setMuted(next);
                    }}
                    className={`border px-2 py-0.5 font-mono text-[10px] font-bold ${
                      sfxMuted
                        ? "border-[#EFE3C8]/25 bg-[#0B1628] text-[#DFCFAF]"
                        : "border-[#D89B2B] bg-[#D89B2B] text-[#070E1A]"
                    }`}
                  >
                    {sfxMuted ? "MUTED" : "ON"}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    wasRegisteredRef.current = false;
                    setProfileOpen(false);
                    setJoinNotice(null);
                    setFeedback(null);
                    setJoined(false);
                  }}
                  className="w-full border border-[#A62127]/70 bg-[#0B1628] py-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-red-300"
                >
                  Leave Seat / Change Case
                </button>
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {showLockerButton && (
              <button
                type="button"
                onClick={() => setLockerOpen(true)}
                className="inline-flex items-center gap-1 border border-[#D89B2B]/60 bg-[#0A1322] px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-wider text-[#D89B2B]"
              >
                <UiActionIcon name="dossier" className="h-3.5 w-3.5 shrink-0" />
                File
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                const next = !guidedMode;
                setGuidedMode(next);
                localStorage.setItem("bethlehem_guided", String(next));
              }}
              className="inline-flex items-center gap-1 border border-[#EFE3C8]/25 bg-[#0A1322] px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-[#EFE3C8]"
              title={guidedMode ? "Cross-table prompts visible" : "Minimal solo mode"}
            >
              <UiActionIcon name={guidedMode ? "guided" : "expert"} className="h-3.5 w-3.5 shrink-0" />
              {guidedMode ? "Notes" : "Solo"}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowHints((v) => !v);
                setHintTier(1);
              }}
              className="brass-btn inline-flex items-center gap-1 px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider"
            >
              <UiActionIcon name="hints" className="h-3.5 w-3.5 shrink-0" />
              Hint
            </button>
          </div>
        </div>

        {/* Row 2: Synced Countdown + Chapter Track */}
        {state.phase !== "LOBBY" && (
          <div className="mt-2 flex items-center justify-between gap-2 border-t border-[#D89B2B]/15 pt-1.5 text-[10px]">
            <span
              className={`shrink-0 border px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                inGraceTime
                  ? "animate-pulse border-[#A62127] bg-[#6E1217] text-[#F3E8CE]"
                  : "border-[#D89B2B]/40 bg-[#0B1628] text-[#D89B2B]"
              }`}
            >
              {state.paused
                ? "PAUSED"
                : inGraceTime
                ? "00:00"
                : `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`}
            </span>
            <div className="flex flex-1 items-center justify-end gap-1">
              {PHASE_STEPS.map((step, idx) => {
                const done = activeStepIdx > idx;
                const current = activeStepIdx === idx;
                return (
                  <div
                    key={step.id}
                    className={`flex items-center gap-1 whitespace-nowrap px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                      current
                        ? "border-b-2 border-[#D89B2B] text-[#D89B2B]"
                        : done
                        ? "text-[#DFCFAF]/90"
                        : "text-[#DFCFAF]/40"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        current ? "bg-[#D89B2B]" : done ? "bg-[#A62127]" : "bg-[#EFE3C8]/20"
                      }`}
                    />
                    <span>{step.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Flush Manila Folder Tabs (Act 2) */}
        {state.phase === "ACT_2_DOSSIER" && (
          <>
            <div className="mt-2 grid grid-cols-4 border-b border-[#D89B2B]/40">
              {(["A", "B", "C", "D"] as TrayId[]).map((tid) => {
                const pinned = Boolean(state.pinnedFindings[tid]);
                const holder = state.trayOwners[tid];
                const holderLabel = pinned
                  ? "Logged"
                  : holder === playerId
                  ? "Yours"
                  : holder
                  ? state.players[holder]?.name?.slice(0, 6) || "Held"
                  : "Open";
                const holderIcon = pinned ? "verifiedStamp" : holder === playerId ? "claimHand" : holder ? "peekEye" : null;
                return (
                  <button
                    key={tid}
                    type="button"
                    onClick={() => {
                      setActiveTray(tid);
                      setHintTier(0);
                      setFeedback(null);
                    }}
                    className={`border-x border-t py-1.5 text-center text-xs transition ${
                      activeTray === tid
                        ? "-mb-px border-[#D89B2B] border-b-[#070E1A] bg-[#0B1628] font-bold text-[#F3E8CE]"
                        : "border-transparent bg-[#060C16] text-[#DFCFAF]/75 hover:text-[#F3E8CE]"
                    }`}
                  >
                    <div className="flex items-center justify-center gap-1">
                      <TrayEmblemIcon tray={tid} className="h-4 w-4 shrink-0" />
                      <span className="font-mono font-bold">{tid}</span>
                    </div>
                    <div className="mt-0.5 flex items-center justify-center gap-0.5 font-mono text-[9px] text-[#D89B2B]">
                      {holderIcon && <UiActionIcon name={holderIcon} className="h-2.5 w-2.5 shrink-0" />}
                      <span className="truncate">{holderLabel}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {pinnedList.length > 0 && (
              <div className="mt-1.5 flex items-center gap-2 overflow-x-auto pb-0.5 font-mono text-[10px]">
                <span className="shrink-0 uppercase tracking-wider text-[#DFCFAF]/65">Logged:</span>
                {pinnedList.map((tid) => (
                  <span
                    key={tid}
                    className="shrink-0 whitespace-nowrap border-l-2 border-[#A62127] bg-[#0B1628] px-1.5 py-0.5 font-bold text-[#D89B2B]"
                  >
                    {tid} · {state.pinnedFindings[tid]!.code}
                  </span>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      {/* Archival Dispatch Feedback Strip */}
      {feedback && (
        <div
          className={`mx-4 mt-3 flex items-start justify-between gap-2 border px-3 py-2.5 text-xs ${
            feedback.ok
              ? "border-[#D89B2B]/55 border-l-4 border-l-[#D89B2B] bg-[#0A1322] text-[#F3E8CE]"
              : "border-[#A62127] border-l-4 border-l-[#A62127] bg-[#5C1216]/55 text-[#F3E8CE]"
          }`}
        >
          <span className="font-serif text-sm">{feedback.message}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss message"
            className="shrink-0 font-mono text-xs text-[#DFCFAF]"
          >
            ×
          </button>
        </div>
      )}

      {/* Main Mobile Workspace */}
      <div className="p-4">
        {activeSlide ? (
          <div className="desk-plate reg-corners space-y-4 p-5 text-center">
            <div className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-[#D89B2B]">
              Watch the Shared Board · Briefing Plate
            </div>
            <SlidePreview
              key={activeSlide.image}
              src={activeSlide.image}
              alt={activeSlide.title}
              onZoom={() => setZoomedSlideOpen(true)}
            />
            <h2 className="font-display text-lg font-bold uppercase tracking-[0.06em] text-[#F3E8CE]">
              {activeSlide.title}
            </h2>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#D89B2B]">
              {activeSlide.location}
            </p>
            <p className="font-serif text-sm leading-relaxed text-[#DFCFAF]">{activeSlide.caption}</p>
            <p className="font-serif text-xs italic text-[#DFCFAF]/65">
              Host turns plates from the shared board.
            </p>
          </div>
        ) : (
          <>
            {state.phase === "LOBBY" && (
              <div className="desk-plate reg-corners p-6 text-center">
                <DeskStandbySvg className="mx-auto mb-3 h-auto w-full max-w-[260px]" />
                <p className="font-display text-base font-bold uppercase tracking-[0.08em] text-[#D89B2B]">
                  Seated at the Desk
                </p>
                <p className="mt-2 font-serif text-sm italic text-[#DFCFAF]">
                  Watch the shared screen. Once the table gathers, the host will open the dossier.
                </p>
              </div>
            )}

            {state.phase === "ACT_1_ONBOARDING" && (
              <div className="space-y-4">
                <div className="desk-plate flex items-center justify-between px-3 py-2 text-[11px]">
                  <span className="font-serif text-xs italic text-[#D89B2B]">
                    {playerCount >= 2 && !soloShowAllCards
                      ? "Your shift sheet — another clerk holds the second slip."
                      : "Full view — both guard slips shown."}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSoloShowAllCards((v) => !v)}
                    className="border border-[#EFE3C8]/25 px-2 py-0.5 font-mono text-[10px] uppercase text-[#F3E8CE]"
                  >
                    {soloShowAllCards ? "Split" : "Both"}
                  </button>
                </div>

                {showCard1 && (
                  <div className="folio-sheet p-3.5 text-xs text-[#121B2B]">
                    <h3 className="border-b border-[#0B1628]/20 pb-1.5 font-display text-xs font-bold uppercase tracking-[0.08em] text-[#A62127]">
                      Card 1 · Gate Watch Shift Ledger
                    </h3>
                    <ul className="mt-2 list-disc space-y-1 pl-4 font-serif text-sm">
                      <li>Eastern envoys enter strictly via the <strong>Fish Gate</strong> after dusk.</li>
                      <li>Sentry logged arrival at <strong>Hora III (Night)</strong>.</li>
                      <li>Double-folded Eastern linen weighs <strong>12 drachmae</strong>.</li>
                    </ul>
                    <Act1ShiftVisual card={1} />
                  </div>
                )}

                {showCard2 && (
                  <div className="folio-sheet p-3.5 text-xs text-[#121B2B]">
                    <h3 className="border-b border-[#0B1628]/20 pb-1.5 font-display text-xs font-bold uppercase tracking-[0.08em] text-[#A62127]">
                      Card 2 · Chancery Wax Standard
                    </h3>
                    <ul className="mt-2 list-disc space-y-1 pl-4 font-serif text-sm">
                      <li>Foreign diplomatic packets carry <strong>Crimson wax</strong>.</li>
                      <li>Authentic Eastern envelopes bear an <strong>8-pointed star (Star-8)</strong>.</li>
                    </ul>
                    <Act1ShiftVisual card={2} />
                  </div>
                )}

                <div className="desk-plate p-3.5">
                  <p id="act1-dispatch-label" className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#D89B2B]">
                    Log Genuine Dispatch (Match Envelopes on Board)
                  </p>
                  <div role="group" aria-labelledby="act1-dispatch-label" className="mt-2.5 grid grid-cols-5 gap-1.5">
                    {ACT1_DISPATCHES.map((d) => {
                      const selected = act1Pick === d.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => {
                            sfx.play("click");
                            setAct1Pick(selected ? "" : d.id);
                          }}
                          className={`flex min-w-0 flex-col items-center gap-1 border px-0.5 py-1.5 transition ${
                            selected
                              ? "border-[#D89B2B] bg-[#060C16] ring-1 ring-[#A62127]"
                              : "border-[#EFE3C8]/20 bg-[#0A1322] hover:border-[#D89B2B]/60"
                          }`}
                        >
                          <DispatchEnvelopeIcon selected={selected} className="h-6 w-9" />
                          <span
                            className={`font-mono text-[9px] font-bold tracking-tight tabular-nums ${
                              selected ? "text-[#F2C35F]" : "text-[#DFCFAF]"
                            }`}
                          >
                            {d.id}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    disabled={!act1Pick}
                    onClick={() => clientRef.current?.send({ type: "SUBMIT_ACT1", playerId, dispatchId: act1Pick })}
                    className="wax-btn mt-3 flex w-full items-center justify-center gap-1.5 px-4 py-2.5 font-display text-xs font-bold uppercase tracking-[0.14em] disabled:opacity-40"
                  >
                    <UiActionIcon name="pinTack" className="h-4 w-4 shrink-0" />
                    {act1Pick ? `Log Dispatch · ${act1Pick}` : "Log Selected Dispatch"}
                  </button>
                </div>
              </div>
            )}

            {state.phase === "ACT_2_DOSSIER" && (
              <div className="space-y-3">
                {/* Ledger Desk Control Bar */}
                <div className="desk-plate flex items-center justify-between px-3 py-2 text-xs">
                  <span className="flex min-w-0 items-center gap-2">
                    <TrayEmblemIcon tray={activeTray} className="h-5 w-5 shrink-0" />
                    <span className="truncate font-serif text-sm">
                      <strong className="font-mono text-xs uppercase text-[#D89B2B]">Ledger {activeTray}</strong> ·{" "}
                      {isOwner ? "On your desk" : isOpen ? "Open on table" : `With ${ownerName} (reading)`}
                    </span>
                    {!isOwner && !isOpen && <UiActionIcon name="peekEye" className="h-3.5 w-3.5 shrink-0 text-[#DFCFAF]" />}
                  </span>
                  {isOwner ? (
                    <button
                      type="button"
                      onClick={() => clientRef.current?.send({ type: "RELEASE_TRAY", playerId, tray: activeTray })}
                      className="shrink-0 border border-[#EFE3C8]/30 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-[#DFCFAF]"
                    >
                      Set Down
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => clientRef.current?.send({ type: "CLAIM_TRAY", playerId, tray: activeTray })}
                      className="brass-btn inline-flex shrink-0 items-center gap-1 px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider"
                    >
                      <UiActionIcon name="claimHand" className="h-3.5 w-3.5 shrink-0" />
                      {isOpen ? "Take Desk" : "Take Over"}
                    </button>
                  )}
                </div>

                {activeTray === "A" && (
                  <TrayA
                    readOnly={readOnly}
                    solved={Boolean(state.pinnedFindings.A)}
                    guidedMode={guidedMode}
                    onPin={(code) => clientRef.current?.send({ type: "PIN_FINDING", playerId, tray: "A", code })}
                  />
                )}
                {activeTray === "B" && (
                  <TrayB
                    readOnly={readOnly}
                    solved={Boolean(state.pinnedFindings.B)}
                    guidedMode={guidedMode}
                    rotation={state.astrolabeRotationDeg}
                    onRotateAstrolabe={(rotationDeg) =>
                      clientRef.current?.send({ type: "SET_ASTROLABE_ROTATION", playerId, rotationDeg })
                    }
                    onPin={(code) => clientRef.current?.send({ type: "PIN_FINDING", playerId, tray: "B", code })}
                    onProjectBearing={(bearingDeg) =>
                      clientRef.current?.send({ type: "PROJECT_BEARING", playerId, bearingDeg })
                    }
                  />
                )}
                {activeTray === "C" && (
                  <TrayC
                    readOnly={readOnly}
                    solved={Boolean(state.pinnedFindings.C)}
                    guidedMode={guidedMode}
                    onPin={(code) => clientRef.current?.send({ type: "PIN_FINDING", playerId, tray: "C", code })}
                  />
                )}
                {activeTray === "D" && (
                  <TrayD
                    readOnly={readOnly}
                    solved={Boolean(state.pinnedFindings.D)}
                    guidedMode={guidedMode}
                    onPin={(code) => clientRef.current?.send({ type: "PIN_FINDING", playerId, tray: "D", code })}
                  />
                )}
              </div>
            )}

            {state.phase === "TWIST_CIPHER" && (
              <TwistCipher
                state={state}
                onChangeDials={(dials) => clientRef.current?.send({ type: "SET_CIPHER_DIALS", playerId, dials })}
                onSubmit={(phrase) => clientRef.current?.send({ type: "SUBMIT_TWIST", playerId, phrase })}
              />
            )}

            {state.phase === "ACT_3_ESCAPE_MAP" && (
              <Act3Mobile
                state={state}
                onOpenLocker={() => setLockerOpen(true)}
                onPreviewPath={(pathNodes) =>
                  clientRef.current?.send({ type: "PREVIEW_ESCAPE_PATH", playerId, pathNodes })
                }
                onSubmitMagi={(road, signal) => clientRef.current?.send({ type: "SUBMIT_MAGI", playerId, road, signal })}
                onSubmitPath={(pathNodes) =>
                  clientRef.current?.send({ type: "SUBMIT_ESCAPE_PATH", playerId, pathNodes })
                }
                onSubmitGiftSeal={(gold, frankincense, myrrh) =>
                  clientRef.current?.send({ type: "SUBMIT_GIFT_SEAL", playerId, gold, frankincense, myrrh })
                }
              />
            )}

            {state.phase === "DEBRIEF_HISTORICITY" && (
              <div className="space-y-3">
                <h2 className="font-display text-lg font-bold uppercase tracking-[0.08em] text-[#D89B2B]">
                  Case Closed · Historical Notes
                </h2>
                {HISTORICITY_CARDS.map((c, idx) => {
                  const isCurrent = idx === state.debriefCardIdx;
                  return (
                    <div
                      key={c.title}
                      className={`folio-sheet p-3.5 text-xs transition ${
                        isCurrent ? "ring-2 ring-[#D89B2B]" : "opacity-85"
                      }`}
                    >
                      <div className="flex gap-3">
                        <HistoricityMedallion index={idx} className="h-12 w-12 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2 font-display text-xs font-bold uppercase tracking-[0.04em] text-[#A62127]">
                            <span>{c.title}</span>
                            {isCurrent && (
                              <span className="ink-stamp shrink-0 text-[9px]">On Screen</span>
                            )}
                          </div>
                          <p className="mt-1.5 font-serif text-sm leading-relaxed text-[#121B2B]">{c.history}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>

      <DossierLocker state={state} open={lockerOpen} onClose={() => setLockerOpen(false)} />

      {/* Tap-to-Zoom Comic Plate Lightbox */}
      {zoomedSlideOpen && activeSlide && (
        <div
          onClick={() => setZoomedSlideOpen(false)}
          className="fixed inset-0 z-50 flex flex-col justify-center bg-[#060C16]/96 p-4 backdrop-blur-sm"
        >
          <div onClick={(e) => e.stopPropagation()} className="mx-auto w-full max-w-2xl space-y-3">
            <div className="flex items-center justify-between">
              <span className="border border-[#D89B2B]/60 bg-[#0A1322] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D89B2B]">
                {activeSlide.location}
              </span>
              <button
                type="button"
                onClick={() => setZoomedSlideOpen(false)}
                className="border border-[#EFE3C8]/30 bg-[#0A1322] px-3 py-1 font-mono text-xs uppercase text-[#F3E8CE]"
              >
                Close ×
              </button>
            </div>
            <img
              src={activeSlide.image}
              alt={activeSlide.title}
              className="w-full border border-[#D89B2B]/70 object-contain shadow-2xl"
            />
            <div className="desk-plate border-l-4 border-l-[#A62127] p-3 text-left">
              <div className="font-display text-xs font-bold uppercase tracking-[0.14em] text-[#D89B2B]">
                {activeSlide.title}
              </div>
              <p className="mt-1 font-serif text-sm text-[#F3E8CE]">{activeSlide.caption}</p>
            </div>
          </div>
        </div>
      )}

      {/* Private 3-Tier Hints Drawer */}
      {showHints && state.phase === "ACT_2_DOSSIER" && (
        <div className="desk-plate reg-corners fixed inset-x-0 bottom-0 z-30 border-t-2 border-[#D89B2B] p-4 shadow-2xl">
          <div className="flex items-center justify-between border-b border-[#D89B2B]/20 pb-1.5">
            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#D89B2B]">
              Private Cue · Ledger {activeTray}
            </span>
            <button type="button" onClick={() => setShowHints(false)} className="font-mono text-[10px] uppercase text-[#DFCFAF]">
              Close
            </button>
          </div>
          <p className="mt-2 font-serif text-sm leading-relaxed text-[#F3E8CE]">
            {TRAY_META[activeTray].hints[Math.max(0, hintTier - 1)]}
          </p>
          <div className="mt-3 flex gap-2">
            {([1, 2, 3] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setHintTier(t);
                  clientRef.current?.send({ type: "LOG_HINT_USED", playerId, stage: `TRAY_${activeTray}`, tier: t });
                }}
                className={`flex-1 py-1.5 font-mono text-xs font-bold uppercase ${
                  hintTier === t ? "brass-btn" : "border border-[#D89B2B]/30 bg-[#060C16] text-[#F3E8CE]"
                }`}
              >
                Step {t}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
