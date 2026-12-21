import { StoryBook } from "./StoryBook";
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { HostAction, RoomState, TrayId } from "../../shared/types";
import { assignedSlip, HISTORICITY_CARDS } from "../../shared/puzzleData";
import { dispatchesFor, evidenceFor } from "../lib/evidence";
import { patrolNodes, patrolSchedule } from "../../shared/patrols";
import { CipherPress } from "./TwistCipher";
import { LEVELS, guidance, guided, type Guidance } from "../../shared/guidance";
import { LedgerBoard } from "./LedgerBoard";
import { holderName, TableMargin, TableRecall } from "./TableBoard";
import { WatchMark } from "./art/WatchMark";
import { passes } from "../lib/roads";
import { Arrival, crossingFor, isArrival, RoadNotes } from "./Crossing";
import { ArchiveOutcome } from "./ArchiveOutcome";
import type { Send } from "../lib/roomClient";
import { ComicSlideshow } from "./ComicSlideshow";
import { WarRoomBackdrop } from "./art/WarRoomBackdrop";
import { JudeaEscapeMapSvg } from "./art/JudeaEscapeMapSvg";
import { WaxSeal } from "./art/Packet";
import { DispatchSeal } from "./DispatchReport";
import { ArchiveCrestSvg, HistoricityMedallion, UiActionIcon } from "./art/PhoneAssets";
import { useWatch } from "../lib/useWatch";
import { porterFor } from "../lib/porters";
import { sfx } from "../lib/sfx";
import { SoundFolio } from "./SoundFolio";
import { getAudio, previewMovement, setCue, type Movement, type MusicCue } from "../lib/soundtrack";

interface Props {
  state: RoomState;
  send: Send;
  joinOrigin: string;
  pinToast: PinToast | null;
}

function PhoneLink({ url }: { url: string }) {
  // The existing vendored QR encoder emits only SVG geometry for our URL.
  const svg = useMemo(() => {
    const { qrcode } = window as Window & { qrcode?: typeof import("qrcode-generator") };
    if (!qrcode) return "";
    const qr = qrcode(0, "M");
    qr.addData(url);
    qr.make();
    return qr.createSvgTag({ cellSize: 3, margin: 12, scalable: true });
  }, [url]);
  return (
    <a aria-label="Open phone link" href={url} target="_blank" rel="noopener" className="my-3 block max-w-full border border-[#0B1628]/25 bg-white p-1">
      {svg ? <div className="mx-auto w-[208px] max-w-full" dangerouslySetInnerHTML={{__html: svg}} /> : "Open phone link"}
    </a>
  );
}

function JoinCode({ code, url }: { code: string; url: string }) {
  const [open, setOpen] = useState<"preview" | "pinned" | null>(null);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(null);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(null);
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  return (
    <div ref={root} className="relative" onPointerEnter={e => {
      if (e.pointerType === "mouse") setOpen(value => value ?? "preview");
    }} onPointerLeave={() => setOpen(value => value === "preview" && !root.current?.matches(":focus-within") ? null : value)}
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(null); }}>
      <button type="button" className="block text-right" aria-expanded={!!open}
        aria-label={"Join case " + code + " by QR code"}
        onFocus={() => setOpen(value => value ?? "preview")}
        onClick={() => setOpen(value => value === "pinned" ? null : "pinned")}>
        <span className="block font-serif text-sm italic text-[#E3C99B] underline underline-offset-2">Join case</span>
        <span className="block font-mono text-xl font-bold tracking-[0.12em] text-[#F3E8CE]">{code}</span>
      </button>
      {open && <div className="desk-plate absolute left-1/2 top-full z-50 w-64 -translate-x-1/2 p-4 text-center text-[#F3E8CE]">
        <p className="font-serif text-lg">Scan to take a seat</p>
        <PhoneLink url={url} />
        <p className="text-sm">Use the same Wi-Fi as the TV.</p>
      </div>}
    </div>
  );
}

const WAX_TEXT: Record<string, string> = {
  Crimson: "text-[#A62127]",
  Ochre: "text-[#8F6110]",
  Cobalt: "text-[#1E3B68]"
};

const ENVELOPE_TILTS = ["-2deg", "1.3deg", "-0.7deg", "1.8deg", "-1.2deg"];

function cueForPhase(phase: RoomState["phase"]): MusicCue {
  if (phase === "LOBBY") return "lobby";
  if (phase === "ACT_2_DOSSIER") return "ledgers";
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

export interface PinToast {
  title: string;
  subtitle: string;
  tray?: TrayId;
  appeal?: boolean;
}

// Compute announcements only on a new host snapshot. Reopening a saved case
// should not replay every historical stamp and sound at once.
export function hostUpdate(previous: RoomState, next: RoomState): PinToast | undefined {
  if (next.storySlide?.deckId === "MAGI_SAVED" && !previous.escapeState.magiRerouted) {
    sfx.play("beacon");
  }
  if (next.storySlide) return;
  // Give the table one audible click per change to a shared instrument.
  // Local abacus and balance adjustments stay on the individual phone.
  if (next.phase === previous.phase && !next.paused) {
    if (next.phase === "TWIST_CIPHER" && next.cipherDials.some((dial, i) => dial !== previous.cipherDials[i])) {
      sfx.play("detent");
    }
    if (next.astrolabeRotationDeg !== previous.astrolabeRotationDeg) sfx.play("brass");
    if (next.projectedBearingDeg !== previous.projectedBearingDeg) sfx.play("beacon");
  }
  if (!previous.act1Solved && next.act1Solved) {
    return { title: "DISPATCH LOGGED", subtitle: `Verified by ${next.act1PinnedBy ?? "Clerk"}` };
  }
  const appeal = next.tableWork?.appeal;
  if (appeal && !previous.tableWork?.appeal) {
    sfx.play("stamp");
    return {
      title: `${porterFor(appeal.release)} at the south gate`,
      subtitle: "“Do you smell that? The first loaves are out.”",
      appeal: true
    };
  }
  for (const tray of ["A", "B", "C", "D"] as const) {
    const pin = next.pinnedFindings[tray];
    if (pin && !previous.pinnedFindings[tray]) {
      sfx.play("stamp");
      const credit = pin.readBy && pin.readBy !== pin.pinnedBy
        ? `Read by ${pin.readBy} · logged by ${pin.pinnedBy}` : `Logged by ${pin.pinnedBy}`;
      return { title: `Ledger ${tray} · ${pin.code}`, subtitle: credit, tray };
    }
  }
  for (const record of ["shelter", "cache"] as const) {
    const author = next.archive?.[record];
    if (author && !previous.archive?.[record]) {
      sfx.play("stamp");
      return { title: record === "shelter" ? "SAFE HOUSE FOUND" : "RELIEF CACHE RESTORED", subtitle: `Archive entry by ${author}` };
    }
  }
  const before = previous.escapeState;
  const after = next.escapeState;
  if (after.pathLocked && !before.pathLocked) {
    sfx.play("stamp");
    return { title: "Route locked", subtitle: after.escort ? passes[after.escort].credit + "." : "Bethlehem → Brook of Egypt" };
  }
  if (after.giftSealLocked && !before.giftSealLocked) {
    sfx.play("stamp");
    return { title: "Provisions cleared", subtitle: after.giftSealCode ?? "Verified" };
  }
}

export const HostBoard: React.FC<Props> = ({ state, send, joinOrigin, pinToast }) => {
  const audio = getAudio();
  // A preview belongs to the open lobby folio. Dismissing it or switching
  // directly to Host controls drops the selection along with the dialog.
  const [drawer, setDrawer] = useState<"host" | { preview: Movement | null } | null>(null);
  const panel = drawer && (drawer === "host" ? "host" : "audio");
  const lobby = state.phase === "LOBBY";
  const preview = lobby && drawer && drawer !== "host" ? drawer.preview : null;
  const unlocked = useSyncExternalStore(audio.subscribe, () => audio.getSettings().unlocked);
  const controls = useRef<HTMLDialogElement>(null);
  const [sfxMuted, setSfxMuted] = useState(() => sfx.muted);
  const [musicMuted, setMusicMuted] = useState(() => !audio.getSettings().music);
  const [musicVolume, setMusicVolume] = useState(() => audio.getSettings().volume);
  const { clock, inGraceTime } = useWatch(state);
  const ending = state.phase === "DEBRIEF_HISTORICITY" ? crossingFor(state) : null;
  const crossing = isArrival(state) ? ending : null;
  const cue: MusicCue = state.phase === "DEBRIEF_HISTORICITY" && state.storySlide ? "crossing"
    : state.paused && state.phase !== "DEBRIEF_HISTORICITY" ? "silent" : cueForPhase(state.phase);
  const findings = Object.keys(state.pinnedFindings).length;
  const released = state.table ? Boolean(state.tableWork?.appeal) : undefined;
  const lastPhase = useRef(state.phase);
  useEffect(() => {
    if (preview) previewMovement(preview);
    else setCue(cue, findings, ending?.road, released);
  }, [preview, cue, findings, ending?.road, released]);
  useEffect(() => () => setCue("silent"), []);
  // Play the punctuation once, without replaying it on a saved-game reload.
  useEffect(() => {
    if (lastPhase.current === state.phase) return;
    lastPhase.current = state.phase;
    if (cue === "silent") return;
    switch (state.phase) {
      case "DEBRIEF_HISTORICITY": sfx.play("victory"); break;
      case "ACT_1_ONBOARDING": sfx.play("slide"); break;
      case "ACT_2_DOSSIER": sfx.play("stamp"); break;
      case "ACT_3_ESCAPE_MAP": case "TWIST_CIPHER": sfx.play("twist"); break;
    }
  }, [state.phase, cue]);

  useLayoutEffect(() => {
    const dialog = controls.current;
    if (!dialog) return;
    const opener = document.activeElement;
    dialog.showModal();
    return () => {
      dialog.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, [panel]);

  // One listener routes keys to the visible layer. Escape cancels a native
  // dialog without also dismissing the story underneath it.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key.toLowerCase() === "h") {
        if (!e.repeat) setDrawer(current => current === "host" ? null : "host");
        return;
      }
      if (panel || !(e.target instanceof HTMLElement) || e.target.closest("input,select,textarea,[contenteditable]")) return;
      const interactive = e.target.closest("button,a,summary,[role=button]");
      let action: HostAction;
      if (state.storySlide) {
        if (e.key === "ArrowRight" || (e.key === "Enter" && !interactive)) action = "STORY_NEXT";
        else if (e.key === "ArrowLeft") action = "STORY_PREV";
        else if (e.key === "Escape") action = "STORY_DISMISS";
        else return;
      } else if (e.code === "Space" && !interactive && state.phase !== "LOBBY" && state.phase !== "DEBRIEF_HISTORICITY") {
        action = "TOGGLE_PAUSE";
      } else return;
      e.preventDefault();
      if (!e.repeat) {
        void audio.unlock();
        send({ type: "HOST_COMMAND", action });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [panel, state.phase, state.storySlide, audio, send]);

  const sendHost = (action: HostAction) => {
    void audio.unlock();
    send({ type: "HOST_COMMAND", action });
  };

  const kickPlayer = (targetPlayerId: string) => {
    send({ type: "HOST_KICK_PLAYER", targetPlayerId, targetJoinedAt: state.players[targetPlayerId].joinedAt });
  };

  const toggleMusicMute = () => {
    if (preview) setDrawer({ preview: null });
    const next = !musicMuted;
    setMusicMuted(next);
    audio.setMusic(!next);
    void audio.unlock();
  };

  const toggleSfxMute = () => {
    const next = !sfxMuted;
    setSfxMuted(next);
    sfx.setMuted(next);
  };


  const bothMuted = (musicMuted && sfxMuted) || !musicVolume;
  const needsGesture = !unlocked && !lobby && !bothMuted;

  const isMidnight = state.phase === "ACT_3_ESCAPE_MAP" || state.phase === "DEBRIEF_HISTORICITY";
  const timerActive = state.phase !== "LOBBY" && state.phase !== "DEBRIEF_HISTORICITY";
  const isTwist = state.phase === "TWIST_CIPHER";
  const joinUrl = new URL(`/?dossier=join&code=${state.roomCode}`, joinOrigin).href;
  const playerList = Object.values(state.players);
  const shared = !!state.table;
  const wideRegister = shared && playerList.length > 6;
  const needsShared = shared && playerList.some(player => Number(player.id.slice(1)) > 6);

  const watch = state.escapeState.watch ?? 0;
  const book = evidenceFor(state);
  const nodes = useMemo(() => patrolNodes(watch, book.arrival), [watch, book.arrival]);
  const activePath = state.escapeState.pathLocked
    ? state.escapeState.pathNodes
    : state.escapeState.previewPathNodes ?? ["N0"];
  const lastPreviewNode = nodes.find((n) => n.id === activePath[activePath.length - 1]) ?? nodes[0];
  const currentHora = lastPreviewNode.hora;
  const cardIdx = state.debriefCardIdx ?? 0;

  return (
    <div className="tv-desk relative flex min-h-screen flex-col justify-between overflow-x-hidden bg-[#070E1A] text-[#EFE3C8]">
      {crossing ? <div aria-hidden="true" className="arrival-sky pointer-events-none fixed inset-0" />
        : state.phase === "LOBBY" || state.phase === "ACT_1_ONBOARDING" ? (
        <div aria-hidden="true" className="tv-sky pointer-events-none fixed inset-0" />
      ) : <WarRoomBackdrop isTwist={isTwist} />}
      <div className="riso-grain pointer-events-none fixed inset-0" />

      {/* Minimal Folio Header */}
      <header className="relative z-20 mx-auto flex w-full max-w-[1440px] flex-wrap items-center justify-between gap-2 px-6 py-2">
        <div className="flex items-center gap-3">
          <ArchiveCrestSvg className={shared && inGraceTime ? "hidden h-14 w-14 xl:block" : "h-14 w-14"} />
          <div>
            <h1 className="font-display text-xl font-bold tracking-wide text-[#F5E5C5]">
              The Bethlehem Dossier
            </h1>
            <p className="font-serif text-base italic text-[#E7C897]">
              {isMidnight ? "Southern Judea, 4 BC" : "Jerusalem, winter of 4 BC"}
            </p>
          </div>
        </div>

        <div className="relative flex flex-wrap items-center gap-3">
          {!lobby ? <JoinCode code={state.roomCode} url={joinUrl} /> : <div className="text-right">
            <div className="font-serif text-sm italic text-[#E3C99B]">Case</div>
            <div className="font-mono text-xl font-bold tracking-[0.12em] text-[#F3E8CE] tabular-nums">
              {state.roomCode}
            </div>
          </div>}

          {state.phase !== "LOBBY" && (
            <div className="border-l border-[#D89B2B]/25 pl-5 text-right">
              <div className="font-serif text-sm italic text-[#E3C99B]">
                {state.paused ? "Status" : shared && inGraceTime ? "First light · Keep playing" : "Night Watch"}
              </div>
              <div
                className={`font-mono text-xl font-bold tabular-nums md:text-2xl ${
                  inGraceTime ? "animate-pulse text-[#F87171]" : "text-[#D89B2B]"
                }`}
              >
                {inGraceTime ? "00:00 GRACE" : clock}
              </div>
            </div>
          )}

          {shared && inGraceTime && (
            <button type="button" onClick={() => sendHost("ADJUST_TIMER_PLUS5")}
              className="brass-btn px-3 font-serif text-base font-semibold">
              +5 Min
            </button>
          )}

          <div className="tv-tools flex items-center gap-3 border-l border-[#D89B2B]/25 pl-4">
            {!lobby && !state.storySlide && <StoryBook key={state.phase} state={state} />}
            <a href="/#party" aria-label="Back to Sofa Arcade" className="py-2 pr-1 font-serif text-base italic text-[#E6C594]">← Arcade</a>
            <button
              type="button"
              onClick={() => {
                void audio.unlock();
                setDrawer({ preview: null });
              }}
              className="inline-flex items-center gap-1.5" aria-expanded={panel === "audio"} aria-haspopup="dialog"
              title="Soundtrack & Sound Effects"
            >
              <UiActionIcon name={bothMuted ? "audioOff" : "audioOn"} className="h-3.5 w-3.5 shrink-0" />
              <span>{bothMuted ? "Muted" : needsGesture ? "Enable audio" : "Audio"}</span>
            </button>
            <button
              type="button"
              onClick={() => setDrawer("host")}
              aria-haspopup="dialog"
              aria-expanded={panel === "host"}
            >
              Host <kbd>H</kbd>
            </button>
          </div>

          {panel === "audio" && (
            <SoundFolio
              controls={controls}
              close={() => setDrawer(null)}
              cue={cue}
              preview={preview}
              select={lobby ? next => {
                void audio.unlock();
                setDrawer({ preview: next });
              } : undefined}
              musicMuted={musicMuted}
              toggleMusicMute={toggleMusicMute}
              sfxMuted={sfxMuted}
              toggleSfxMute={toggleSfxMute}
              volume={musicVolume}
              setVolume={value => {
                if (preview && !value) setDrawer({ preview: null });
                setMusicVolume(value);
                audio.setVolume(value);
                void audio.unlock();
              }}
            />
          )}
        </div>
      </header>

      {/* Non-blocking 00:00 Dawn Grace Strip */}
      {inGraceTime && !shared && (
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
      <main className="relative z-10 mx-auto grid w-full max-w-[1440px] flex-1 items-center px-7 py-3">
        {crossing ? (
          <Arrival state={state} crossing={crossing} previous={() => sendHost("STORY_PREV")} next={() => sendHost("STORY_NEXT")} />
        ) : state.storySlide ? (
          <ComicSlideshow
            slideState={state.storySlide}
            book={book}
            onPrev={() => sendHost("STORY_PREV")}
            onNext={() => sendHost("STORY_NEXT")}
            onDismiss={() => sendHost("STORY_DISMISS")}
          />
        ) : (
          <>
            {state.phase === "LOBBY" && (
              <div className={`summons mx-auto w-full ${wideRegister ? "max-w-[74rem]" : "max-w-[60rem]"}`}>
                <div className="folio-sheet grid grid-cols-1 md:grid-cols-2">
                  <div className="flex flex-col items-center justify-between px-7 py-5 text-center">
                    <h2 className="font-serif text-[26px] font-semibold text-[#73271B]">Join the night watch</h2>
                    <div className="text-lg italic leading-tight">Scan on the same Wi-Fi as the TV.</div>
                    <PhoneLink url={joinUrl} />
                    <div>
                      <p className="text-lg italic">Or enter this code in <strong>Join a party</strong></p>
                      <div className="mt-1 font-mono text-5xl font-bold tracking-[0.12em] tabular-nums">{state.roomCode}</div>
                      <div className="mt-3 break-all font-mono text-xs text-[#594532]">{joinUrl}</div>
                    </div>
                    <label className="guidance-choice">
                      <span>Puzzle guidance</span>
                      <select aria-label="Puzzle guidance" value={guidance(state)}
                        onChange={event => sendHost(event.target.value as Guidance)}>
                        {Object.entries(LEVELS).map(([id, level]) => <option key={id} value={id}>{level.title}</option>)}
                      </select>
                      <small aria-live="polite">{LEVELS[guidance(state)].note}</small>
                    </label>
                    <button type="button" aria-label="Shared table" aria-pressed={shared}
                      title={needsShared ? "Seats seven and above need the shared table." : "Allow anyone to pick up an available clue or tool."}
                      disabled={needsShared} onClick={() => sendHost("TOGGLE_TABLE")}
                      className="mt-1 flex min-h-11 w-full max-w-80 items-center gap-3 border-y border-[#80532B]/40 font-serif text-xl font-semibold text-[#772B20] enabled:hover:underline">
                      <span aria-hidden="true" className="size-5 border border-[#772B20] text-xl leading-5">{shared ? "✓" : ""}</span>
                      Shared table
                      <span className="ml-auto text-base font-normal italic text-[#704726]">1–16 phones</span>
                    </button>
                  </div>

                  <section className="register relative flex flex-col justify-between px-8 py-5">
                    <div className="mb-2 flex items-baseline justify-between border-b-2 border-[#923521]/70 pb-2">
                      <h2 className="font-serif text-3xl font-semibold text-[#73271B]">Seated clerks</h2>
                      <span className="text-lg italic tabular-nums text-[#704726]">{playerList.length} of {shared ? 16 : 6}</span>
                    </div>
                    <ol aria-live="polite" className={wideRegister ? "grid flex-1 grid-cols-2 gap-x-5" : "flex-1"}>
                      {Array.from({ length: wideRegister ? 16 : 6 }, (_, idx) => {
                        const player = playerList[idx];
                        return (
                          <li key={idx} className={`flex min-w-0 items-center border-b border-[#6D482B]/25 ${wideRegister ? "min-h-9 gap-1" : "min-h-11 gap-3"}`}>
                            <span className="w-5 shrink-0 font-mono text-sm tabular-nums text-[#835C36]">{String(idx + 1).padStart(2, "0")}</span>
                            {player ? (
                              <>
                                <bdi title={player.name} className="min-w-0 flex-1 truncate text-xl font-semibold">{player.name}</bdi>
                                {(!shared || !player.connected) && (
                                  <span className="shrink-0 text-base italic text-[#78402F]">
                                    {player.connected ? (assignedSlip(state, player) === "gate" ? "Gate" : "Wax") : wideRegister ? "Away" : "Rejoining…"}
                                  </span>
                                )}
                                <button type="button" onClick={() => kickPlayer(player.id)} title={'Remove ' + player.name}
                                  aria-label={'Remove ' + player.name}
                                  className={`w-9 shrink-0 text-xl text-[#695132] hover:text-[#A62127] ${wideRegister ? "min-h-9" : "min-h-11"}`}>×</button>
                              </>
                            ) : (
                              <span className="italic text-[#816848]">{idx < (shared ? 1 : 2) ? "Awaiting a clerk" : ""}</span>
                            )}
                          </li>
                        );
                      })}
                    </ol>
                    <div className="mt-2 flex flex-wrap items-center justify-between border-b border-[#6D482B]/25 pb-1">
                      <div className="flex items-center gap-2" role="status">
                        <WatchMark edition={book.edition} className="size-12 text-[#74281F]" />
                        <div className="leading-tight">
                          <p className="text-base italic text-[#794632]">Watch {book.numeral}</p>
                          <h3 className="text-xl font-bold text-[#4F2517]">{book.title}</h3>
                        </div>
                      </div>
                      <button type="button" aria-label="Next watch" title="Choose a different set of clues"
                        className="min-h-11 px-1 text-lg font-semibold text-[#842A20] underline underline-offset-4"
                        onClick={() => { sendHost("NEXT_WATCH"); sfx.play("slide"); }}>Next watch →</button>
                    </div>
                    <button type="button" disabled={playerList.length < (shared ? 1 : 2)} onClick={() => sendHost("START_GAME")}
                      className="group mt-1 flex min-h-[72px] items-center justify-end gap-3 px-2 font-serif text-2xl font-semibold italic text-[#862719] disabled:text-[#736049]">
                      <span className="group-hover:underline">Open the dossier</span>
                      <WaxSeal wax="Crimson" glyph="Gate"
                        className="h-[72px] w-[72px] -rotate-6 transition-transform group-hover:rotate-6 group-active:scale-90 group-disabled:opacity-60 group-disabled:grayscale" />
                    </button>
                  </section>
                </div>
              </div>
            )}

            {state.phase === "ACT_1_ONBOARDING" && (
              <div className="space-y-6">
                <div className="text-center">
                  <h2 className="font-serif text-4xl font-semibold tracking-tight text-[#FFF1CF] md:text-[clamp(36px,3.4vw,50px)]">
                    The intercepted dispatches
                  </h2>
                  <p className="mt-1 font-serif text-xl italic text-[#EFD6A7]">
                    {!guided(state) ? (state.dispatchWork?.repairs.some(paper => !paper.signed)
                      ? "Some marks were lost in transit. Repair the packets and file both reports."
                      : "Five packets, two reports. Which dispatch came from the envoys?")
                      : state.dispatchWork?.repairs.some(paper => !paper.signed)
                      ? "Repair a damaged mark on your phone. Gate and Wax readers, find the two packets that match each slip."
                      : shared ? "Take a slip on your phone. Match two envelopes per slip, then file both reports."
                      : "Each slip matches two envelopes. File both reports to find the one they share."}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-5">
                  {dispatchesFor(state).map((d, idx) => (
                    <article
                      key={d.id}
                      style={{ transform: `rotate(${ENVELOPE_TILTS[idx]})` }}
                      className="folio-sheet packet flex flex-col justify-between px-4 py-4 text-center"
                    >
                      <header className="flex items-baseline justify-between">
                        <span className="font-mono text-xl font-bold tracking-tight">{d.id}</span>
                        <span className={`font-serif text-base font-semibold italic ${WAX_TEXT[d.wax] ?? "ink-lost"}`}>
                          {d.wax || "Faded"} wax
                        </span>
                      </header>
                      <div className="packet-fold relative my-1">
                        <DispatchSeal glyph={d.glyph} wax={d.wax} className="relative z-10 mx-auto w-[clamp(80px,13dvh,122px)]" />
                      </div>
                      <span className="mb-2 font-serif text-lg italic leading-tight">
                        {!d.glyph ? "Impression lost" : d.glyph === "Crescent" ? "Crescent" : d.glyph === "Star-8" ? "Eight-pointed star" : "Six-pointed star"}
                      </span>
                      <dl className="divide-y divide-[#5E381F]/20 border-t border-[#5E381F]/40 font-serif text-[clamp(16px,1.42vw,22px)]">
                        <div><dt>Gate</dt><dd>{d.gate || <em className="ink-loss">Torn</em>}</dd></div>
                        <div><dt>Watch</dt><dd>{d.hour.replace(" (Night)", "") || <em className="ink-loss">Torn</em>}</dd></div>
                        <div><dt>Weight</dt><dd>{d.weight ? d.weight + " drachmae" : <em className="ink-loss">Torn</em>}</dd></div>
                      </dl>
                    </article>
                  ))}
                </div>
                <div className="mx-auto grid max-w-4xl grid-cols-2 gap-5" aria-live="polite">
                  {(["gate", "wax"] as const).map((report, i) => {
                    const signer = state.reports?.[report];
                    const assigned = shared ? holderName(state, report) ?? "On the table"
                      : playerList.filter(p => assignedSlip(state, p) === report || playerList.length === 1).map(p => p.name).join(" · ");
                    const label = report === "gate" ? "Gate" : "Wax";
                    return (
                      <div key={report} className="flex min-w-0 items-center justify-center gap-4">
                        <span className="font-display text-3xl font-bold text-[#D89B2B]">
                          {signer ? <UiActionIcon name="verifiedStamp" className="anim-stamp-slam h-10 w-10" /> : `0${i + 1}`}
                        </span>
                        <div className="min-w-0">
                          <div className="font-serif text-xl font-semibold text-[#F3C87A]">
                            {label} report {signer ? "filed" : "· awaiting seal"}
                          </div>
                          <p className="truncate font-serif text-lg text-[#F3E8CE]">
                            <bdi>{signer ? state.reportAuthors?.[report] ?? state.players[signer]?.name : assigned}</bdi>
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {state.phase === "ACT_2_DOSSIER" && <LedgerBoard state={state} justPinned={pinToast?.tray} justCleared={pinToast?.appeal} />}

            {state.phase === "TWIST_CIPHER" && <CipherPress state={state} />}

            {state.phase === "ACT_3_ESCAPE_MAP" && (
              <div className="grid grid-cols-12 gap-5">
                {/* Full-bleed Recessed Map Plate */}
                <div className="col-span-8 flex flex-col justify-center gap-4">
                  <div className="mb-2 flex items-center justify-between">
                    <h2 className="font-serif text-3xl font-semibold text-[#F5E4C8]">
                      The road to Egypt <span className="ml-3 text-lg italic text-[#E2BE85]">Watch {watch + 1}</span>
                    </h2>
                    {state.escapeState.fogActive && (
                      <span className="border border-[#EFE3C8]/35 bg-[#060C16] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#F3E8CE]">
                        Mist · One crossing
                      </span>
                    )}
                  </div>
                  <JudeaEscapeMapSvg
                    nodes={nodes}
                    activePath={activePath}
                    pathLocked={state.escapeState.pathLocked}
                    currentHora={currentHora}
                    fogActive={state.escapeState.fogActive}
                  />
                  <div className="flex items-center justify-between gap-4 border-t border-[#F2C980]/30 pt-3 text-lg">
                    <span className="font-semibold text-[#F1C77B]">{currentHora} · {lastPreviewNode.name}</span>
                    <span className="font-serif italic text-[#F0E2C4]">
                      {state.escapeState.pathLocked ? "Safe passage secured" : activePath.length === 1
                        ? "One road per hour. Compare the patrol hours before setting out."
                        : activePath.join(" → ")}
                    </span>
                  </div>
                </div>

                {/* Unified Tactical Dispatch Folio */}
                <div className="desk-plate col-span-4 flex flex-col justify-between divide-y divide-[#D89B2B]/20 p-4">
                  <div className="pb-2.5">
                    <h3 className="font-serif text-lg font-semibold leading-tight text-[#EFC585]">
                      Escape objectives
                    </h3>
                    <ul className="mt-1.5 space-y-1 font-serif text-base leading-tight">
                      <li className={state.escapeState.magiRerouted ? "font-semibold text-[#D89B2B]" : "text-[#DFCFAF]"}>
                        {state.escapeState.magiRerouted ? "✓" : "○"} I. Reroute Scholars ({state.escapeState.magiCode ?? (shared ? holderName(state, "signal") ?? "Signal lamp free" : "Pending")})
                      </li>
                      <li className={state.escapeState.pathLocked ? "font-semibold text-[#D89B2B]" : "text-[#DFCFAF]"}>
                        {state.escapeState.pathLocked ? "✓" : "○"} II. Night Route ({state.escapeState.pathLocked ? "Locked" : shared ? holderName(state, "pencil") ?? "Route pencil free" : "Pending"})
                      </li>
                      <li className={state.escapeState.giftSealLocked ? "font-semibold text-[#D89B2B]" : "text-[#DFCFAF]"}>
                        {state.escapeState.giftSealLocked ? "✓" : "○"} III. Provision Seal ({state.escapeState.giftSealCode ?? (shared ? holderName(state, "provisions") ?? "Scales free" : "Pending")})
                      </li>
                    </ul>
                  </div>

                  <div className="py-2.5">
                    <h3 className="font-serif text-lg font-semibold leading-tight text-[#EFC585]">
                      Garrison patrol hours
                    </h3>
                    <div className="mt-1.5 text-[13px] leading-4">
                      {patrolSchedule(watch, book.arrival).map((p) => (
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
                    <h3 className="font-serif text-lg font-semibold leading-tight text-[#EFC585]">
                      Eastern return roads
                    </h3>
                    <div className="mt-1.5 text-[13px] leading-4">
                      {book.roads.map((r) => (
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
              <div className="mx-auto max-w-5xl space-y-3">
                <div className={Object.keys(state.archive ?? {}).length ? "grid gap-3 md:grid-cols-[2fr_3fr]" : ""}>
                  <div className="desk-plate grid min-w-0 grid-cols-2 gap-x-3 gap-y-1 px-4 py-2 text-xs">
                    <div>
                      <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#D89B2B]">Time elapsed</div>
                      <div className="font-mono text-xl font-bold tabular-nums">{formatElapsed(state.completedElapsedMs)}</div>
                    </div>
                    <div>
                      <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#D89B2B]">Hints opened</div>
                      <div className="font-mono text-xl font-bold tabular-nums">{state.hintsUsedCount}</div>
                    </div>
                    <div className="col-span-2 truncate font-serif text-base">
                      {playerList.map(p => p.name).join(" · ") || "Host"}
                    </div>
                  </div>
                  <ArchiveOutcome state={state} />
                </div>
                <div className="flex items-center justify-between">
                  <h2 className="font-serif text-4xl font-semibold text-[#F5E4C8]">
                    Story &amp; History
                  </h2>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={cardIdx === 0}
                      onClick={() => sendHost("DEBRIEF_PREV")}
                      className="border border-[#D89B2B]/50 px-4 py-1.5 font-mono text-xs uppercase tracking-[0.14em] text-[#F3E8CE] hover:border-[#D89B2B]"
                    >
                      ← Prev
                    </button>
                    <button
                      type="button"
                      disabled={cardIdx === HISTORICITY_CARDS.length - 1}
                      onClick={() => sendHost("DEBRIEF_NEXT")}
                      className="brass-btn px-4 py-1.5 font-mono text-xs font-bold uppercase tracking-[0.14em] tabular-nums disabled:opacity-55"
                    >
                      Next ({cardIdx + 1}/{HISTORICITY_CARDS.length}) →
                    </button>
                  </div>
                </div>

                <div className="folio-sheet p-5 text-[#121B2B]">
                  <div className="flex items-center gap-4 border-b border-[#0B1628]/20 pb-2">
                    <HistoricityMedallion index={cardIdx} className="h-14 w-14 shrink-0" />
                    <h3 className="font-display text-xl font-bold tracking-[0.04em] text-[#A62127] md:text-2xl">
                      {HISTORICITY_CARDS[cardIdx].title}
                    </h3>
                  </div>
                  <div className="mt-3 space-y-3 font-serif text-base leading-snug md:text-lg">
                    <p>
                      <span className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#121B2B]/70">
                        In the dossier ·{" "}
                      </span>
                      {HISTORICITY_CARDS[cardIdx].scene}
                    </p>
                    <p>
                      <span className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#7E191E]">
                        In the text ·{" "}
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

      {!state.storySlide && (
        <footer className={`relative z-10 bg-[#060C16]/85 px-7 py-2 text-center ${
          shared && state.phase === "ACT_2_DOSSIER" ? "grid min-h-[69px] items-center" : ""
        }`}>
          {pinToast ? (
            <p role="status" className="text-lg">
              <strong className="text-[#F6C573]">{pinToast.title}</strong> · {pinToast.subtitle}
            </p>
          ) : shared && state.phase === "ACT_2_DOSSIER" ? <TableMargin state={state} />
            : state.phase === "ACT_3_ESCAPE_MAP" ? <RoadNotes state={state} /> : (
            <p className="mx-auto max-w-[1440px] font-serif text-base italic text-[#EFE3C8] md:text-lg">
              {shared && lobby ? "Start with one phone. Each clerk can hold one clue and one tool, then pass them on."
                : shared && state.phase === "ACT_1_ONBOARDING" ? (guided(state) ? "Work together or file the reports in turn. Only one dispatch matches both slips." : "File the two reports together or in turn. Tap Hint for a private nudge.")
                : shared && isTwist ? (playerList.length === 1
                  ? "Open Table on your phone and swap rings. Each ring keeps its setting."
                  : "Put down a ring to let another clerk turn it. Each ring keeps its setting.")
                : state.phase === "LOBBY" ? (playerList.length < 2
                ? "Gather two to six players. Each clerk needs a phone. Allow about an hour."
                : "Read your notes aloud. The Gate and Wax clerks each hold half the story.") : state.lastCaption}
            </p>
          )}
        </footer>
      )}

      {/* Discreet Host Control Drawer */}
      {panel === "host" && (
        <dialog ref={controls} aria-label="Host Controls" onCancel={() => setDrawer(null)}
          className="desk-plate [&_button:disabled]:opacity-40 fixed right-6 top-16 bottom-auto left-auto m-0 max-h-[82vh] w-72 space-y-2 overflow-y-auto p-4 text-xs">
          <div className="flex items-center justify-between border-b border-[#D89B2B]/25 pb-2">
            <span className="text-xl font-semibold text-[#EAB971]">
              Host controls
            </span>
            <button type="button" onClick={() => setDrawer(null)} className="min-h-11 px-2 font-serif text-base text-[#DFCFAF]">
              Close
            </button>
          </div>
          <button type="button" disabled={!timerActive} onClick={() => sendHost("TOGGLE_PAUSE")} className="desk-key w-full px-2">
            {state.paused && timerActive ? "Resume watch" : "Pause watch"}
          </button>
          {shared && <TableRecall state={state} send={send} />}
          <div className="flex gap-2">
            <button type="button" disabled={!timerActive} onClick={() => sendHost("ADJUST_TIMER_MINUS5")} className="desk-key flex-1">
              −5 Min
            </button>
            <button type="button" disabled={!timerActive} onClick={() => sendHost("ADJUST_TIMER_PLUS5")} className="desk-key flex-1">
              +5 Min
            </button>
          </div>
          <button type="button" disabled={state.phase === "LOBBY" || !!state.storySlide} onClick={() => sendHost("REPLAY_STORY")} className="desk-key w-full px-2">
            Replay story
          </button>
          <button type="button" disabled={state.phase !== "ACT_2_DOSSIER"} onClick={() => sendHost("COURIER_BURST_IN")} className="desk-key w-full py-2">
            Skip the ledgers
          </button>
          <button type="button" disabled={state.phase !== "ACT_3_ESCAPE_MAP"} onClick={() => sendHost("TOGGLE_FOG")} className="desk-key w-full px-2">
            {state.escapeState.fogActive ? "Lift the mist" : "Call up the mist"}
          </button>
          <button type="button" disabled={state.phase === "LOBBY" || state.phase === "DEBRIEF_HISTORICITY"} onClick={() => sendHost("ADVANCE_PHASE")} className="desk-key w-full px-2">
            Skip this chapter →
          </button>
          {playerList.length > 0 && (
            <div className="space-y-1 border-t border-[#D89B2B]/25 pt-2">
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-[#D89B2B]">
                Seated clerks ({playerList.length})
              </div>
              {playerList.map((p) => (
                <div key={p.id} className="flex items-center justify-between border border-[#D89B2B]/15 bg-[#060C16] px-2.5 py-1">
                  <span className="truncate font-serif text-sm text-[#F3E8CE]">{p.name}</span>
                  <button
                    type="button"
                    onClick={() => kickPlayer(p.id)}
                    aria-label={`Remove ${p.name}`}
                    className="ml-2 shrink-0 border border-[#A62127]/70 px-2 py-0.5 font-mono text-[10px] font-bold text-[#F87171] hover:bg-[#A62127] hover:text-[#F3E8CE]"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
          <button type="button" onClick={() => {
            if (!window.confirm("Clear all case progress and change the watch? Everyone will keep their seat.")) return;
            sendHost("RESET_ROOM");
            setDrawer(null);
          }} className="wax-btn w-full py-2 font-mono text-[11px] font-bold uppercase tracking-wider">
            Reset table
          </button>
        </dialog>
      )}
    </div>
  );
};
