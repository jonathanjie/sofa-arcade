import React, { Activity, useEffect, useState } from "react";
import type { RoomState, RecordId, TrayId } from "../../shared/types";
import { ClerkLobby } from "./ClerkLobby";
import { evidenceFor } from "../lib/evidence";
import { watchPlate } from "../lib/watchNotes";
import { HISTORICITY_CARDS } from "../../shared/puzzleData";
import type { Feedback, Send } from "../lib/roomClient";
import { TrayA } from "./trays/TrayA";
import { TrayB } from "./trays/TrayB";
import { TrayC } from "./trays/TrayC";
import { TrayD } from "./trays/TrayD";
import { DispatchReport } from "./DispatchReport";
import { ArchiveDesk } from "./ArchiveDesk";
import { crossingFor, isArrival, LetterPacket, OpenLetter, SealedLetter } from "./Crossing";
import { trayFor, SharedTable } from "./SharedTable";
import { useTableView } from "./useTableView";
import { Folio, Leaf } from "./Folio";
import { ArchiveOutcome } from "./ArchiveOutcome";
import { Act3Mobile } from "./Act3Mobile";
import { TwistCipher } from "./TwistCipher";
import { DeskDialog } from "./DeskDialog";
import { DossierLocker } from "./DossierLocker";
import { useWatch } from "../lib/useWatch";
import { sfx } from "../lib/sfx";
import { getAudio } from "../lib/soundtrack";
import {
  ArchiveCrestSvg,
  HistoricityMedallion,
  TrayEmblemIcon,
  UiActionIcon
} from "./art/PhoneAssets";

interface Props {
  state: RoomState;
  playerId: string;
  send: Send;
  failure?: Feedback;
}

const TRAYS: TrayId[] = ["A", "B", "C", "D"];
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
        <img src={src} alt={alt} decoding="sync" onError={() => setFailed(true)} className="h-full w-full object-cover" />
      )}
      <span className="absolute bottom-2 right-2 border border-[#D89B2B]/60 bg-[#060C16]/90 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#D89B2B]">
        Inspect Plate
      </span>
    </button>
  );
};

export const MobilePlay: React.FC<Props> = ({ state, playerId, send, failure }) => {
  const book = evidenceFor(state);
  const displayName = state.players[playerId]?.name ?? "Clerk";
  const seat = state.players[playerId]?.seatIndex ?? 0;
  const [selectedTray, setActiveTray] = useState<TrayId | null>(null);
  const view = useTableView(state, playerId);
  const inHand = trayFor(view.active);
  const slots = state.table?.slots[playerId];
  // Classic desks suggest work by seat. Shared hints follow the object,
  // and are dismissed when its holder changes, even after a fast hand-back.
  const activeTray = state.table ? inHand ?? "A"
    : selectedTray ?? TRAYS.find(id => state.trayOwners[id] === playerId) ?? TRAYS[seat] ?? "A";
  const hintKey = slots ? `${activeTray}/${view.signature}` : activeTray;
  const [guidedMode, setGuidedMode] = useState(() => {
    try { return localStorage.getItem("bethlehem_guided") !== "false"; } catch { return true; }
  });
  const [openHint, setOpenHint] = useState<string | null>(null);
  const showHints = openHint === hintKey && (!state.table || !!inHand);
  const [hintTier, setHintTier] = useState<0 | 1 | 2 | 3>(0);
  const [lockerOpen, setLockerOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [record, setRecord] = useState<RecordId>(() =>
    ((!state.table && seat === 5) || state.archive?.shelter) && !state.archive?.cache ? "cache" : "shelter");
  const [reading, setReading] = useState(false);
  const crossing = state.phase === "DEBRIEF_HISTORICITY" ? crossingFor(state) : null;
  const arrival = crossing && isArrival(state);
  const openLetter = () => {
    sfx.play("wax");
    setReading(true);
  };
  const { clock, inGraceTime } = useWatch(state);
  const [profileOpen, setProfileOpen] = useState(false);
  const [draftName, setDraftName] = useState(displayName);
  const [sfxMuted, setSfxMuted] = useState(() => sfx.muted);
  const [volume, setVolume] = useState(() => getAudio().getSettings().volume);
  const [zoomedSlide, setZoomedSlide] = useState<string | null>(null);
  const paused = state.paused && state.phase !== "DEBRIEF_HISTORICITY";

  const currentOwnerId = state.trayOwners[activeTray];
  const isOwner = currentOwnerId === playerId;
  const isOpen = currentOwnerId === null;
  const ownerName = currentOwnerId ? state.players[currentOwnerId]?.name ?? "Clerk" : null;

  const canReadArchive = ["ACT_2_DOSSIER", "TWIST_CIPHER", "ACT_3_ESCAPE_MAP"].includes(state.phase);
  const workspace = React.useRef<HTMLDivElement>(null);
  const archiveCount = Object.keys(state.archive ?? {}).length;
  useEffect(() => {
    workspace.current?.scrollTo({ top: 0, behavior: "instant" });
  }, [activeTray, slots?.clue, slots?.tool, state.phase, state.storySlide?.deckId, state.storySlide?.index, state.debriefCardIdx]);

  const activeSlide = state.storySlide
    ? watchPlate(state.storySlide, book)
    : null;

  const note = HISTORICITY_CARDS[state.debriefCardIdx];
  const playing = canReadArchive || state.phase === "ACT_1_ONBOARDING";
  const showLockerButton = state.phase === "ACT_3_ESCAPE_MAP";

  const history = state.phase === "DEBRIEF_HISTORICITY" && !activeSlide ? (
    <article key={note.title} className="folio-sheet panel-reveal p-4" aria-live="polite">
      <div className="flex items-center gap-3 border-b border-[#613D2D]/25 pb-2">
        <HistoricityMedallion index={state.debriefCardIdx} className="h-12 w-12 shrink-0" />
        <h2 className="font-serif text-2xl font-semibold leading-tight text-[#852719]">{note.title}</h2>
      </div>
      <p className="mt-3 font-serif text-lg leading-snug">{note.history}</p>
      <p className="mt-3 border-l-2 border-[#8A2C23] pl-3 font-serif text-lg italic leading-snug">{note.meaning}</p>
    </article>
  ) : null;

  const task = (
    <>
      {state.phase === "ACT_1_ONBOARDING" && (
        <DispatchReport packets={view.screen === "packets"} state={state} playerId={playerId} send={send} />
      )}

      {state.phase === "TWIST_CIPHER" && (
        <TwistCipher
          state={state}
          playerId={playerId}
          onTurn={(ring, step) => send({ type: "TURN_RING", ring, step })}
          onSubmit={(phrase) => send({ type: "SUBMIT_TWIST", phrase })}
        />
      )}

      {state.phase === "ACT_3_ESCAPE_MAP" && (
        <Act3Mobile
          key={slots?.tool}
          playerId={playerId}
          seat={seat}
          state={state}
          onPreviewPath={(pathNodes) =>
            send({ type: "PREVIEW_ESCAPE_PATH", pathNodes })
          }
          onSubmitMagi={(road, signal) => send({ type: "SUBMIT_MAGI", road, signal })}
          onSubmitPath={(pathNodes, escort, letter) =>
            send({ type: "SUBMIT_ESCAPE_PATH", pathNodes, ...(escort && { escort }), ...(letter && { letter }) })
          }
          onSubmitGiftSeal={(gold, frankincense, myrrh) =>
            send({ type: "SUBMIT_GIFT_SEAL", gold, frankincense, myrrh })
          }
        />
      )}
    </>
  );
  return (
    <div className="clerk-desk text-[#EFE3C8]" data-playing={state.phase === "LOBBY" || (playing && !activeSlide) || !!history || (state.table && !!arrival) || undefined}>
      {/* Sticky Minimal Chancery Header */}
      <div className="clerk-bar sticky top-0 z-20">
        <div className="clerk-controls flex min-h-14 items-center justify-between gap-2 px-3">
          <div className="relative min-w-0">
            <button
              type="button"
              onClick={() => {
                setDraftName(displayName);
                setProfileOpen((v) => !v);
              }}
              className="flex min-h-12 max-w-full flex-col justify-center text-left"
              title="Rename, change case or adjust sound"
              aria-expanded={profileOpen}
            >
              <span className="flex max-w-full items-center gap-1 font-serif text-base font-semibold leading-tight">
                <span className="truncate">{displayName}</span>
                {state.table && <small className="shrink-0 font-mono text-xs text-[#dfd6c5]">#{seat + 1}</small>}
                <span className="text-xs text-[#E6B566]" aria-hidden="true">▾</span>
              </span>
              <span className={`font-mono text-sm font-medium leading-tight tabular-nums ${inGraceTime ? "text-red-300" : "text-[#F1BD6D]"}`}>
                {state.phase === "LOBBY" ? state.roomCode : clock}
              </span>
            </button>

            {profileOpen && (
              <DeskDialog label="Clerk settings" onClose={() => setProfileOpen(false)}
                className="desk-plate clerk-settings m-auto max-h-[90dvh] w-[min(90vw,22rem)] space-y-3 overflow-y-auto p-4 font-serif backdrop:bg-[#030915]/75">
                <div className="flex items-center justify-between border-b border-[#D89B2B]/25 pb-1.5">
                  <span className="text-lg font-semibold text-[#F1BD6D]">
                    Clerk Seat · {state.roomCode}
                  </span>
                  <button type="button" onClick={() => setProfileOpen(false)} className="min-h-11 px-1 italic text-[#DFCFAF]">
                    Close
                  </button>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const trimmed = draftName.trim().slice(0, 24) || "Clerk";
                    send({ type: "RENAME_PLAYER", name: trimmed });
                    setProfileOpen(false);
                  }}
                  className="flex gap-1.5"
                >
                  <input
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    aria-label="Your name"
                    maxLength={24}
                    placeholder="Your name"
                    className="min-h-11 min-w-0 flex-1 border border-[#D89B2B]/40 bg-[#060C16] px-2 py-1 font-serif text-base text-[#F3E8CE]"
                  />
                  <button type="submit" className="brass-btn min-h-11 px-3 py-1 text-base font-bold">
                    Save
                  </button>
                </form>
                <div className="flex items-center justify-between">
                  <span className="font-serif text-base text-[#DFCFAF]">Desk effects</span>
                  <button
                    aria-label="Desk effects"
                    aria-pressed={!sfxMuted}
                    type="button"
                    onClick={() => {
                      const next = !sfxMuted;
                      setSfxMuted(next);
                      sfx.setMuted(next);
                    }}
                    className={`min-h-11 min-w-14 border px-2 font-mono text-xs font-bold ${
                      sfxMuted
                        ? "border-[#EFE3C8]/25 bg-[#0B1628] text-[#DFCFAF]"
                        : "border-[#D89B2B] bg-[#D89B2B] text-[#070E1A]"
                    }`}
                  >
                    {sfxMuted ? "MUTED" : "ON"}
                  </button>
                </div>
                {!sfxMuted && (
                  <div className="flex items-center gap-3">
                    <label className="flex min-w-0 flex-col font-serif text-sm">
                      Volume · {Math.round(volume * 100)}%
                      <input type="range" aria-label="Effects volume" className="h-8 w-full accent-[#D89B2B]"
                        min={0} max={100} value={Math.round(volume * 100)}
                        onChange={event => {
                          const value = event.target.valueAsNumber / 100;
                          setVolume(value);
                          getAudio().setVolume(value);
                        }} />
                    </label>
                    <button type="button" className="min-h-11 shrink-0 font-serif text-base italic text-[#F1BD6D] disabled:opacity-50"
                      disabled={!volume} onClick={() => sfx.play("stamp")}>Test sound</button>
                  </div>
                )}
                <a href="/?dossier=join" className="block min-h-11 border-t border-[#D89B2B]/25 pt-3 text-[#F3E8CE]">Change case</a>
                <a href="/#party" className="block min-h-11 py-2 text-[#F1BD6D]">Back to Sofa Arcade</a>
              </DeskDialog>
            )}
          </div>

          {canReadArchive && !activeSlide && !paused ? (
            <div className="clerk-tools flex shrink-0 items-center">
              <button aria-label="Archive" type="button" onClick={() => {
                setArchiveOpen(true);
                setOpenHint(null);
              }}>
                <UiActionIcon name="dossier" className="h-5 w-5" />
                <span>Archive <small>{archiveCount}/2</small></span>
              </button>
              {showLockerButton && (
                <button type="button" onClick={() => setLockerOpen(true)}>
                  <UiActionIcon name="peekEye" className="h-5 w-5" />
                  File
                </button>
              )}
              {state.phase === "ACT_2_DOSSIER" && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !guidedMode;
                      setGuidedMode(next);
                      try { localStorage.setItem("bethlehem_guided", String(next)); } catch { /* Current session only. */ }
                    }}
                    title={guidedMode ? "Cross-table prompts visible" : "Minimal guidance"}
                  >
                    <UiActionIcon name={guidedMode ? "guided" : "expert"} className="h-5 w-5" />
                    {guidedMode ? "Guided" : "Expert"}
                  </button>
                  <button
                    type="button"
                    aria-expanded={showHints}
                    disabled={!!state.table && !inHand}
                    title={state.table && !inHand ? "Take a clue or tool for a hint" : undefined}
                    className="disabled:opacity-50"
                    onClick={() => {
                      if (!showHints) send({ type: "LOG_HINT_USED", stage: `TRAY_${activeTray}`, tier: 1 });
                      setOpenHint(showHints ? null : hintKey);
                      setHintTier(1);
                    }}
                  >
                    <UiActionIcon name="hints" className="h-5 w-5" />
                    Hint
                  </button>
                </>
              )}
            </div>
          ) : (
            <span className="clerk-act font-serif text-lg italic text-[#E3D3B1]">
              {arrival ? "First light" : activeSlide ? "From the archive" : state.phase === "ACT_1_ONBOARDING" ? "The dispatches"
                : state.phase === "DEBRIEF_HISTORICITY" ? "Story & history" : "The Bethlehem Dossier"}
            </span>
          )}
        </div>
        {!state.table && state.phase === "ACT_2_DOSSIER" && !activeSlide && (
          <div className="ledger-index grid grid-cols-4">
            {TRAYS.map(id => {
              const finding = state.pinnedFindings[id];
              const holder = state.trayOwners[id];
              const status = finding ? "Logged" : holder === playerId ? "Yours"
                : holder ? state.players[holder]?.name || "Held" : "Open";
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={activeTray === id}
                  aria-label={`${id} ${status}`}
                  onClick={() => {
                    setActiveTray(id);
                    setHintTier(0);
                    setOpenHint(null);
                    workspace.current?.scrollTo({ top: 0, behavior: "instant" });
                  }}
                >
                  <span className="flex items-center justify-center gap-1.5 text-base font-bold leading-tight">
                    <TrayEmblemIcon tray={id} className="h-4 w-4" />{id}
                  </span>
                  <span className="block truncate text-[13px] leading-tight">
                    {finding ? `✓ ${finding.code}` : status}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Main Mobile Workspace */}
      {paused && <p role="status" className="clerk-pause">The TV host has paused the watch.</p>}
      <div ref={workspace} className="clerk-space" inert={paused}>
        {arrival ? (
          !state.table && <SealedLetter crossing={crossing} state={state} seat={seat} name={displayName} open={openLetter} />
        ) : activeSlide ? (
          <div className="clerk-briefing space-y-3 text-center">
            <div className="font-mono text-[10px] font-bold uppercase tracking-[0.22em] text-[#D89B2B]">
              Shared briefing
            </div>
            <SlidePreview
              key={activeSlide.image}
              src={activeSlide.image}
              alt={activeSlide.title}
              onZoom={() => setZoomedSlide(activeSlide.image)}
            />
            <h2 className="font-serif text-2xl font-bold text-[#F3E8CE]">
              {activeSlide.title}
            </h2>
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#D89B2B]">
              {activeSlide.location}
            </p>
            <p className="font-serif text-lg leading-snug text-[#DFCFAF]">{activeSlide.caption}</p>
            <p className="font-serif text-xs italic text-[#DFCFAF]/65">
              The host turns the page.
            </p>
          </div>
        ) : null}
        {state.phase === "LOBBY" && <ClerkLobby state={state} playerId={playerId} />}
        <Activity mode={paused || activeSlide ? "hidden" : "visible"}>
          <div className={playing ? state.table ? "clerk-game" : "clerk-classic" : undefined}>
            {playing && (state.table ? (
              <SharedTable view={view} failure={failure} state={state} playerId={playerId} send={send} guidedMode={guidedMode}
                openArchive={cache => {
                  setRecord(cache ? "cache" : "shelter");
                  setArchiveOpen(true);
                }}>
                {task}
              </SharedTable>
            ) : task)}

            {state.phase === "ACT_2_DOSSIER" && !state.table && (
              <div className="classic-ledger">
                {seat >= 4 && !isOwner && archiveCount < 2 && (
                  <button type="button" onClick={() => setArchiveOpen(true)} className="desk-plate block w-full border-l-2 border-[#D89B2B] p-3 text-left font-serif text-base leading-snug text-[#F3E8CE]">
                    <span className="block font-serif text-lg font-bold text-[#F2C35F]">A note for the archivist →</span>
                    {state.archive?.shelter || (seat === 5 && !state.archive?.cache)
                      ? "Divide the relief cache between three stores while the table works the ledgers."
                      : "Find the keeper of the safe house key while the table works the ledgers."}
                  </button>
                )}
                {/* Ledger Desk Control Bar */}
                <div className="flex min-h-11 items-center justify-between gap-1 text-sm">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="truncate font-serif text-base">
                      <strong className="text-[#EFBE74]">Ledger {activeTray}</strong> ·{" "}
                      {isOwner ? "On your desk" : isOpen ? "Open on table" : `With ${ownerName} (reading)`}
                    </span>
                    {!isOwner && !isOpen && <UiActionIcon name="peekEye" className="h-3.5 w-3.5 shrink-0 text-[#DFCFAF]" />}
                  </span>
                  {state.pinnedFindings[activeTray] ? (
                    <span className="ink-stamp">Logged</span>
                  ) : isOwner ? (
                    <button
                      type="button"
                      onClick={() => send({ type: "RELEASE_TRAY", tray: activeTray })}
                      className="desk-key shrink-0 px-3"
                    >
                      Set down
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => send({ type: "CLAIM_TRAY", tray: activeTray })}
                      className="brass-btn inline-flex shrink-0 items-center gap-1 px-3"
                    >
                      {isOpen ? "Take desk" : "Take over"}
                    </button>
                  )}
                </div>

                <div className="classic-work" hidden={activeTray !== "A"}>
                  <TrayA
                    book={book}
                    finding={state.pinnedFindings.A}
                    readOnly={state.trayOwners.A !== playerId}
                    solved={Boolean(state.pinnedFindings.A)}
                    guidedMode={guidedMode}
                    onPin={(code, evidence) => send({ type: "PIN_FINDING", tray: "A", code, evidence })}
                  />
                </div>
                <div className="classic-work" hidden={activeTray !== "B"}>
                  <TrayB
                    finding={state.pinnedFindings.B}
                    readOnly={state.trayOwners.B !== playerId}
                    solved={Boolean(state.pinnedFindings.B)}
                    guidedMode={guidedMode}
                    rotation={state.astrolabeRotationDeg}
                    onStepAstrolabe={step => send({ type: "STEP_ASTROLABE", step })}
                    onRotateAstrolabe={(rotationDeg) =>
                      send({ type: "SET_ASTROLABE_ROTATION", rotationDeg })
                    }
                    onPin={(code, evidence) => send({ type: "PIN_FINDING", tray: "B", code, evidence })}
                    onProjectBearing={(bearingDeg) =>
                      send({ type: "PROJECT_BEARING", bearingDeg })
                    }
                  />
                </div>
                <div className="classic-work" hidden={activeTray !== "C"}>
                  <TrayC
                    book={book}
                    finding={state.pinnedFindings.C}
                    readOnly={state.trayOwners.C !== playerId}
                    solved={Boolean(state.pinnedFindings.C)}
                    guidedMode={guidedMode}
                    onPin={(code, evidence) => send({ type: "PIN_FINDING", tray: "C", code, evidence })}
                  />
                </div>
                <div className="classic-work" hidden={activeTray !== "D"}>
                  <TrayD
                    book={book}
                    finding={state.pinnedFindings.D}
                    readOnly={state.trayOwners.D !== playerId}
                    solved={Boolean(state.pinnedFindings.D)}
                    guidedMode={guidedMode}
                    onPin={(code, evidence) => send({ type: "PIN_FINDING", tray: "D", code, evidence })}
                  />
                </div>
              </div>
            )}
          </div>
        </Activity>
        {state.phase === "DEBRIEF_HISTORICITY" && (arrival || !activeSlide) && (
          state.table && crossing ? (
            <LetterPacket crossing={crossing} state={state} name={displayName} history={history} />
          ) : !arrival && (
            <section className="case-close">
              <Folio name="Case notes">
                <Leaf id="history" title="History">
                  {history}
                  {crossing && (
                    <button type="button" onClick={openLetter} className="flex min-h-12 w-full items-center justify-between gap-3 border-y border-[#F4C067]/30 py-2 text-lg text-[#F1C77B]">
                      <span className="text-left italic">{crossing.title}</span>
                      <span className="shrink-0 font-semibold">Your letter →</span>
                    </button>
                  )}
                </Leaf>
                {!!archiveCount && <Leaf id="aid" title="Archive"><ArchiveOutcome state={state} /></Leaf>}
              </Folio>
            </section>
          )
        )}
      </div>

      {canReadArchive && (
        <ArchiveDesk record={record} setRecord={setRecord} open={archiveOpen && !paused && !activeSlide}
          error={failure?.source === "RESTORE_RECORD" ? failure.message : undefined}
          state={state} send={send} onClose={() => setArchiveOpen(false)} />
      )}
      <DossierLocker state={state} open={lockerOpen && showLockerButton && !paused && !activeSlide} onClose={() => setLockerOpen(false)} />

      {/* A reader can finish while the TV turns to the discussion. */}
      {reading && crossing && (
        <OpenLetter crossing={crossing} state={state} name={displayName} seat={seat} close={() => setReading(false)} />
      )}

      {/* Tap-to-Zoom Comic Plate Lightbox */}
      {activeSlide && zoomedSlide === activeSlide.image && (
        <DeskDialog label={activeSlide.title} onClose={() => setZoomedSlide(null)}
          className="fixed inset-0 m-auto max-h-[95dvh] w-full max-w-2xl bg-transparent p-3 text-[#F3E8CE] backdrop:bg-[#060C16]/95">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="border border-[#D89B2B]/60 bg-[#0A1322] px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-[#D89B2B]">
                {activeSlide.location}
              </span>
              <button
                type="button"
                onClick={() => setZoomedSlide(null)}
                className="desk-key px-4"
              >
                Close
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
        </DeskDialog>
      )}

      {/* Private 3-Tier Hints Drawer */}
      {showHints && !paused && !activeSlide && state.phase === "ACT_2_DOSSIER" && (
        <DeskDialog label={`Hint for ledger ${activeTray}`} onClose={() => setOpenHint(null)}
          className="desk-plate fixed inset-x-0 bottom-0 top-auto mx-auto mb-3 max-h-[92dvh] w-[calc(100%-1rem)] max-w-md p-4 shadow-2xl backdrop:bg-[#030811]/70">
          <div className="flex items-center justify-between border-b border-[#D89B2B]/20 pb-1.5">
            <h2 className="font-serif text-xl font-semibold text-[#EEC183]">Ledger {activeTray} · Hint {hintTier} of 3</h2>
            <button type="button" onClick={() => setOpenHint(null)} className="desk-key px-4">Close</button>
          </div>
          <p className="mt-3 font-serif text-lg leading-snug text-[#F3E8CE]" aria-live="polite">
            {state.material?.hints[`TRAY_${activeTray}-${hintTier}`] ?? "Unfolding the hint…"}
          </p>
          <div className="mt-3 flex gap-2">
            {([1, 2, 3] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => {
                  setHintTier(t);
                  send({ type: "LOG_HINT_USED", stage: `TRAY_${activeTray}`, tier: t });
                }}
                aria-pressed={hintTier === t}
                className={`flex-1 ${hintTier === t ? "brass-btn" : "desk-key"}`}
              >
                Step {t}
              </button>
            ))}
          </div>
        </DeskDialog>
      )}
    </div>
  );
};
