import { guided } from "./guidance";
import { HISTORICITY_CARDS, SCRIPTS, STORY_DECKS } from "./puzzleData";
import type { ClientMessage, RoomPhase, RoomState, StoryDeckId, TrayId } from "./types";
import {
  findingsFor,
  validateReport,
  validateRecord,
  validateGiftSeal,
  validateMagiReroute,
  validateTrayPin,
  validateTwist
} from "./validation";
import { cipherFor, evidenceFor, nextWatch } from "./casebook";
import { bullBearing, readingFor } from "./tableEvidence";
import type { Grant } from "./tableTypes";
import { checkRoute } from "./patrols";

export const DEFAULT_DURATION_MS = 55 * 60 * 1000;

export type SfxKind = "pin" | "click" | "wax" | "twist" | "beacon" | "victory" | "error" | "stamp" | "slide";

export interface ReduceResult {
  state: RoomState;
  feedback?: {
    playerId: string;
    ok: boolean;
    message: string;
    cooldownMs?: number;
  };
  sfx?: SfxKind;
}

export function createInitialState(roomCode: string): RoomState {
  return {
    roomCode: roomCode.toUpperCase(),
    casebookVersion: 1,
    guidance: "ESCAPE_ROOM",
    phase: "LOBBY",
    paused: false,
    timerEndsAt: null,
    remainingMsWhenPaused: DEFAULT_DURATION_MS,
    players: {},
    trayOwners: { A: null, B: null, C: null, D: null },
    reports: {},
    archive: {},
    elapsedMs: 0,
    activeSince: null,
    openedHints: [],
    act1Solved: false,
    act1PinnedBy: null,
    pinnedFindings: {},
    twistDecoded: false,
    escapeState: {
      watch: 0,
      magiRerouted: false,
      magiCode: null,
      pathLocked: false,
      pathNodes: ["N0"],
      previewPathNodes: ["N0"],
      giftSealLocked: false,
      giftSealCode: null,
      fogActive: false
    },
    hintsUsedCount: 0,
    lastCaption: "Waiting for analysts to join Herod's Intelligence Desk...",
    projectedBearingDeg: null,
    astrolabeRotationDeg: 0,
    cipherDials: [0, 0, 0, 0],
    storySlide: null,
    debriefCardIdx: 0,
    completedElapsedMs: null
  };
}

function getDeckForPhase(phase: RoomPhase): StoryDeckId | null {
  if (phase === "ACT_1_ONBOARDING") return "INTRO";
  if (phase === "ACT_2_DOSSIER") return "LEDGERS";
  if (phase === "TWIST_CIPHER") return "ACT2_DISCOVERY";
  if (phase === "ACT_3_ESCAPE_MAP") return "TWIST_REVEAL";
  if (phase === "DEBRIEF_HISTORICITY") return "ESCAPE_VICTORY";
  return null;
}

// The countdown is a pacing aid. Time spent solving keeps advancing through
// overtime and stays independent of the host adding or removing minutes.
function elapsedAt(state: RoomState, now: number) {
  if (state.elapsedMs === undefined) {
    // Rooms saved before active time was tracked have only a countdown.
    const remaining = state.timerEndsAt == null ? state.remainingMsWhenPaused : state.timerEndsAt - now;
    return Math.max(0, DEFAULT_DURATION_MS - remaining);
  }
  return state.elapsedMs + (state.activeSince == null ? 0 : Math.max(0, now - state.activeSince));
}

function completeAct3IfReady(state: RoomState, now = Date.now()): RoomState {
  const e = state.escapeState;
  if (e.magiRerouted && e.pathLocked && e.giftSealLocked) {
    const remainingMs = state.paused
      ? state.remainingMsWhenPaused
      : state.timerEndsAt
        ? Math.max(0, state.timerEndsAt - now)
        : 0;
    const completedElapsedMs = elapsedAt(state, now);
    return {
      ...state,
      phase: "DEBRIEF_HISTORICITY",
      paused: true,
      remainingMsWhenPaused: remainingMs,
      timerEndsAt: null,
      completedElapsedMs,
      activeSince: null,
      elapsedMs: completedElapsedMs,
      lastCaption: SCRIPTS.closingVictory,
      storySlide: { deckId: "ESCAPE_VICTORY", index: 0, resumePhase: "DEBRIEF_HISTORICITY" },
      debriefCardIdx: 0
    };
  }
  return state;
}

export function reduceRoomMessage(state: RoomState, msg: ClientMessage & { hands?: Grant[] }, now = Date.now()): ReduceResult {
  if (msg.type === "JOIN_ROOM") {
    if (msg.role === "player") {
      const existing = state.players[msg.playerId];
      const seatIndex = existing ? existing.seatIndex : Object.keys(state.players).length;
      return {
        state: {
          ...state,
          players: {
            ...state.players,
            [msg.playerId]: {
              id: msg.playerId,
              name: msg.name.trim() || "Analyst",
              connected: true,
              joinedAt: existing?.joinedAt ?? now,
              seatIndex
            }
          }
        }
      };
    }
    return { state };
  }

  if (msg.type === "RENAME_PLAYER") {
    const existing = state.players[msg.playerId];
    if (!existing) return { state };
    const cleanName = msg.name.trim().slice(0, 24) || "Analyst";
    return {
      state: {
        ...state,
        players: {
          ...state.players,
          [msg.playerId]: {
            ...existing,
            name: cleanName
          }
        }
      },
      sfx: "click"
    };
  }

  if (msg.type === "HOST_KICK_PLAYER") {
    if (!state.players[msg.targetPlayerId]) return { state };
    const nextPlayers = { ...state.players };
    delete nextPlayers[msg.targetPlayerId];
    const hintReads = { ...state.hintReads };
    delete hintReads[msg.targetPlayerId];
    // If a clerk leaves before the second signature, a new occupant must
    // never inherit authorship of an earlier player's report.
    const reports = { ...state.reports };
    if (!state.table && state.phase === "ACT_1_ONBOARDING") {
      if (reports.gate === msg.targetPlayerId) delete reports.gate;
      if (reports.wax === msg.targetPlayerId) delete reports.wax;
    }
    // Keep the two halves of the Act I clue distributed after a seat is freed.
    Object.values(nextPlayers).forEach((player, seatIndex) => {
      nextPlayers[player.id] = { ...player, seatIndex };
    });
    const nextOwners = { ...state.trayOwners };
    (["A", "B", "C", "D"] as TrayId[]).forEach((t) => {
      if (nextOwners[t] === msg.targetPlayerId) {
        nextOwners[t] = null;
      }
    });
    return {
      state: {
        ...state,
        players: nextPlayers,
        hintReads,
        reports,
        trayOwners: nextOwners
      },
      sfx: "click"
    };
  }

  if (msg.type === "CLAIM_TRAY") {
    return {
      state: {
        ...state,
        trayOwners: { ...state.trayOwners, [msg.tray]: msg.playerId }
      },
      sfx: "click"
    };
  }

  if (msg.type === "RELEASE_TRAY") {
    if (state.trayOwners[msg.tray] !== msg.playerId) return { state };
    return {
      state: {
        ...state,
        trayOwners: { ...state.trayOwners, [msg.tray]: null }
      },
      sfx: "click"
    };
  }

  if (msg.type === "SET_ASTROLABE_ROTATION" || msg.type === "STEP_ASTROLABE") {
    // A held or rapidly tapped key can have several queued turns in flight.
    // Only direct manipulation of the dial supplies an absolute bearing.
    const angle = msg.type === "STEP_ASTROLABE"
      ? state.astrolabeRotationDeg + msg.step * 15
      : Math.round(msg.rotationDeg / 15) * 15;
    const norm = (angle + 360) % 360;
    return {
      state: {
        ...state,
        astrolabeRotationDeg: norm
      }
    };
  }

  if (msg.type === "PROJECT_BEARING") {
    return {
      state: {
        ...state,
        projectedBearingDeg: msg.bearingDeg
      },
      sfx: "beacon"
    };
  }

  if (msg.type === "TURN_RING") {
    // Apply a detent to the current drum. A second clerk turning a different
    // ring at the same time cannot restore the other three to an old setting.
    const cipherDials: RoomState["cipherDials"] = [...state.cipherDials];
    cipherDials[msg.ring] = (cipherDials[msg.ring] + msg.step + 10) % 10;
    const tray = cipherFor(state).order[msg.ring];
    const ringClerks = { ...state.ringClerks, [tray]: state.players[msg.playerId].name };
    return { state: { ...state, cipherDials, ringClerks } };
  }

  if (msg.type === "PREVIEW_ESCAPE_PATH") {
    return {
      state: {
        ...state,
        escapeState: {
          ...state.escapeState,
          previewPathNodes: msg.pathNodes.length > 0 ? msg.pathNodes : ["N0"]
        }
      }
    };
  }

  if (msg.type === "LOG_HINT_USED") {
    const key = `${msg.stage}-${msg.tier}`;
    const opened = state.openedHints ?? [];
    const fresh = !opened.includes(key);
    // The adapter validated this exact grant. A clerk can hold both sources,
    // and only the one used to open the note owns this private reading.
    const hand = msg.hands?.[0];
    const page = { key, ...(hand && { hand }) };
    return { state: {
      ...state, hintReads: { ...state.hintReads, [msg.playerId]: page },
      openedHints: fresh ? [...opened, key] : opened,
      hintsUsedCount: state.hintsUsedCount + Number(fresh)
    } };
  }

  if (msg.type === "RESTORE_RECORD") {
    const result = validateRecord(msg.record, msg.answer, evidenceFor(state));
    const archive = { ...state.archive, [msg.record]: state.players[msg.playerId].name };
    return {
      state: result.ok ? { ...state, archive } : state,
      feedback: { playerId: msg.playerId, ...result },
      sfx: result.ok ? "stamp" : "error"
    };
  }

  if (msg.type === "SUBMIT_ACT1") {
    const result = validateReport(msg.slip, msg.dispatchIds, state);
    const feedback = { playerId: msg.playerId, ok: result.ok, message: !result.ok && !guided(state)
      ? "At least one packet contradicts the slip. Check the original marks." : result.message };
    if (!result.ok) return { state, feedback, sfx: "error" };
    const reports = { ...state.reports, [msg.slip]: msg.playerId };
    const signed = state.table
      ? { reportAuthors: { ...state.reportAuthors, [msg.slip]: state.players[msg.playerId].name } }
      : {};
    if (!reports.gate || !reports.wax) return { state: { ...state, reports, ...signed }, feedback, sfx: "wax" };
    const signers = signed.reportAuthors
      ? [...new Set(Object.values(signed.reportAuthors))]
      : [...new Set([reports.gate, reports.wax])].map(id => state.players[id].name);
    return {
      state: {
        ...state, reports, ...signed,
        act1Solved: true,
        act1PinnedBy: signers.join(" & "),
        phase: "ACT_2_DOSSIER",
        storySlide: { deckId: "LEDGERS", index: 0, resumePhase: "ACT_2_DOSSIER" },
        lastCaption: state.table ? `Both reports identify ${result.genuine}. Share a reading or open a ledger to investigate.` : `Both reports identify ${result.genuine}. Take a ledger or restore a lost record in the Archive.`
      },
      feedback: { ...feedback, message: `${result.genuine} matches both reports. The ledgers are open.` },
      sfx: "pin"
    };
  }

  if (msg.type === "PIN_FINDING") {
    const reading = state.table && readingFor(state, msg);
    // A signed sighting captures the ring position before another clerk moves it.
    const bearing = reading && msg.tray === "B" ? reading.evidence : bullBearing(state);
    const res = validateTrayPin(msg.tray, msg.code, msg.evidence, bearing, evidenceFor(state));
    if (!res.ok) {
      return {
        state,
        feedback: { playerId: msg.playerId, ok: false, message: guided(state) ? res.message : ({
          A: "The debt and the household record don’t agree.",
          B: "That beacon doesn’t fit the sighting on the ridge.",
          C: "The stall and the witness’s account don’t agree.",
          D: "The seal and the evidence of a false bottom don’t agree."
        })[msg.tray] },
        sfx: "error"
      };
    }
    const actor = state.players[msg.playerId]?.name ?? "Analyst";
    const nextPinned = {
      ...state.pinnedFindings,
      [msg.tray]: {
        tray: msg.tray,
        code: msg.code.trim().toUpperCase(),
        label: res.label!,
        evidence: msg.evidence,
        pinnedBy: actor,
        ...(reading && { readBy: reading.by }),
        pinnedAt: now
      }
    };
    const allPinned = (["A", "B", "C", "D"] as TrayId[]).every((t) => Boolean(nextPinned[t]));
    return {
      state: {
        ...state,
        pinnedFindings: nextPinned,
        phase: allPinned ? "TWIST_CIPHER" : state.phase,
        cipherDials: allPinned ? [0, 0, 0, 0] : state.cipherDials,
        storySlide: allPinned ? { deckId: "ACT2_DISCOVERY", index: 0, resumePhase: "TWIST_CIPHER" } : state.storySlide,
        lastCaption: allPinned
          ? "All four ledgers verified. Order #9 brass cipher box unlatched."
          : `${actor} logged Ledger ${msg.tray}: ${res.label}`
      },
      feedback: { playerId: msg.playerId, ok: true, message: res.message },
      sfx: allPinned ? "twist" : "pin"
    };
  }

  if (msg.type === "SUBMIT_TWIST") {
    const res = validateTwist(msg.phrase);
    if (!res.ok) {
      return {
        state,
        feedback: { playerId: msg.playerId, ok: false, message: guided(state) ? res.message : "The order is still unreadable. Check the impressions on the press." },
        sfx: "error"
      };
    }
    return {
      state: {
        ...state,
        twistDecoded: true,
        phase: "ACT_3_ESCAPE_MAP",
        storySlide: { deckId: "TWIST_REVEAL", index: 0, resumePhase: "ACT_3_ESCAPE_MAP" },
        lastCaption: SCRIPTS.act3Briefing
      },
      feedback: { playerId: msg.playerId, ok: true, message: res.message },
      sfx: "twist"
    };
  }

  if (msg.type === "SUBMIT_MAGI") {
    const res = validateMagiReroute(msg.road, msg.signal, evidenceFor(state));
    if (!res.ok) {
      return {
        state,
        feedback: { playerId: msg.playerId, ok: false, message: guided(state) ? res.message : "The scholars didn’t recognise the signal on that road." },
        sfx: "error"
      };
    }
    let next: RoomState = {
      ...state,
      escapeState: {
        ...state.escapeState,
        magiRerouted: true,
        magiCode: `${msg.road.toUpperCase()} / ${msg.signal.toUpperCase()}`
      },
      lastCaption: res.message
    };
    const beforePhase = next.phase;
    next = completeAct3IfReady(next, now);
    if (next.phase === beforePhase) {
      next = {
        ...next,
        storySlide: { deckId: "MAGI_SAVED", index: 0, resumePhase: "ACT_3_ESCAPE_MAP" }
      };
    }
    return {
      state: next,
      feedback: { playerId: msg.playerId, ok: true, message: res.message },
      sfx: next.phase === "DEBRIEF_HISTORICITY" ? "victory" : "beacon"
    };
  }

  if (msg.type === "SUBMIT_ESCAPE_PATH") {
    const res = checkRoute(msg.pathNodes, state.escapeState.fogActive, state.escapeState.watch,
      state.pinnedFindings.A?.code, msg.escort, evidenceFor(state).arrival, guided(state));
    if (!res.ok) {
      return {
        state,
        feedback: { playerId: msg.playerId, ok: false, message: res.message },
        sfx: "error"
      };
    }
    let next: RoomState = {
      ...state,
      escapeState: {
        ...state.escapeState,
        pathLocked: true,
        navigator: state.players[msg.playerId].name,
        ...(msg.escort && { escort: msg.escort }),
        pathNodes: msg.pathNodes,
        previewPathNodes: msg.pathNodes
      },
      lastCaption: res.message
    };
    next = completeAct3IfReady(next, now);
    return {
      state: next,
      feedback: { playerId: msg.playerId, ok: true, message: res.message },
      sfx: next.phase === "DEBRIEF_HISTORICITY" ? "victory" : "pin"
    };
  }

  if (msg.type === "SUBMIT_GIFT_SEAL") {
    const res = validateGiftSeal(msg.gold, msg.frankincense, msg.myrrh, evidenceFor(state));
    if (!res.ok) {
      return {
        state,
        feedback: { playerId: msg.playerId, ok: false, message: guided(state) ? res.message : "The customs clerk refused the declaration. Check the decree." },
        sfx: "error"
      };
    }
    let next: RoomState = {
      ...state,
      escapeState: {
        ...state.escapeState,
        giftSealLocked: true,
        giftSealCode: `${msg.gold}-${msg.frankincense}-${msg.myrrh}`
      },
      lastCaption: res.message
    };
    next = completeAct3IfReady(next, now);
    return {
      state: next,
      feedback: { playerId: msg.playerId, ok: true, message: res.message },
      sfx: next.phase === "DEBRIEF_HISTORICITY" ? "victory" : "wax"
    };
  }

  if (msg.type === "HOST_COMMAND") {
    const a = msg.action;
    if (a === "GUIDED" || a === "ESCAPE_ROOM" || a === "MASTER_DETECTIVE") {
      return { state: { ...state, guidance: a }, sfx: "click" };
    }
    if (a === "NEXT_WATCH") {
      const watch = nextWatch(state.escapeState.watch);
      return {
        state: { ...state, casebookVersion: 1, escapeState: { ...state.escapeState, watch } },
        sfx: "slide"
      };
    }
    if (a === "START_GAME") {
      return {
        state: {
          ...state,
          phase: "ACT_1_ONBOARDING",
          paused: false,
          timerEndsAt: now + DEFAULT_DURATION_MS,
          activeSince: now,
          elapsedMs: 0,
          lastCaption: SCRIPTS.act1Opening,
          storySlide: { deckId: "INTRO", index: 0, resumePhase: "ACT_1_ONBOARDING" }
        },
        sfx: "twist"
      };
    }
    if (a === "TOGGLE_PAUSE") {
      if (!state.paused && state.timerEndsAt) {
        return {
          state: {
            ...state,
            remainingMsWhenPaused: Math.max(0, state.timerEndsAt - now),
            elapsedMs: elapsedAt(state, now),
            activeSince: null,
            timerEndsAt: null,
            paused: true
          }
        };
      }
      if (state.paused) {
        return {
          state: {
            ...state,
            timerEndsAt: now + state.remainingMsWhenPaused,
            elapsedMs: elapsedAt(state, now),
            activeSince: now,
            paused: false
          }
        };
      }
      return { state };
    }
    if (a === "ADJUST_TIMER_PLUS5") {
      return {
        state: {
          ...state,
          timerEndsAt: state.timerEndsAt ? Math.max(now, state.timerEndsAt) + 5 * 60 * 1000 : null,
          remainingMsWhenPaused: state.timerEndsAt ? state.remainingMsWhenPaused : state.remainingMsWhenPaused + 5 * 60 * 1000
        }
      };
    }
    if (a === "ADJUST_TIMER_MINUS5") {
      return {
        state: {
          ...state,
          timerEndsAt: state.timerEndsAt ? Math.max(now, state.timerEndsAt - 5 * 60 * 1000) : null,
          remainingMsWhenPaused: state.timerEndsAt
            ? state.remainingMsWhenPaused
            : Math.max(0, state.remainingMsWhenPaused - 5 * 60 * 1000)
        }
      };
    }
    if (a === "COURIER_BURST_IN") {
      const findings = findingsFor(evidenceFor(state));
      const nextPinned = { ...state.pinnedFindings };
      (["A", "B", "C", "D"] as TrayId[]).forEach((t) => {
        if (!nextPinned[t]) {
          nextPinned[t] = {
            tray: t,
            code: findings[t].code,
            evidence: findings[t].evidence,
            label: findings[t].label,
            pinnedBy: "Courier Dispatch",
            pinnedAt: now
          };
        }
      });
      return {
        state: {
          ...state,
          pinnedFindings: nextPinned,
          phase: "TWIST_CIPHER",
          cipherDials: [0, 0, 0, 0],
          storySlide: { deckId: "ACT2_DISCOVERY", index: 0, resumePhase: "TWIST_CIPHER" },
          lastCaption: "Courier packet seized: remaining ledgers forced open on the desk."
        },
        sfx: "twist"
      };
    }
    if (a === "TOGGLE_FOG") {
      const fogActive = !state.escapeState.fogActive;
      return {
        state: {
          ...state,
          escapeState: { ...state.escapeState, fogActive },
          lastCaption: fogActive
            ? "Southern mist covers one patrol crossing. The first gate still checks your folio."
            : "Mist lifted."
        },
        sfx: "click"
      };
    }
    if (a === "ADVANCE_PHASE") {
      const order: RoomPhase[] = [
        "LOBBY",
        "ACT_1_ONBOARDING",
        "ACT_2_DOSSIER",
        "TWIST_CIPHER",
        "ACT_3_ESCAPE_MAP",
        "DEBRIEF_HISTORICITY"
      ];
      const idx = order.indexOf(state.phase);
      if (idx < order.length - 1) {
        const nextPhase = order[idx + 1];
        const deck = getDeckForPhase(nextPhase);
        if (nextPhase === "DEBRIEF_HISTORICITY") {
          const remainingMs = state.paused
            ? state.remainingMsWhenPaused
            : state.timerEndsAt
              ? Math.max(0, state.timerEndsAt - now)
              : 0;
          const completedElapsedMs = elapsedAt(state, now);
          return {
            state: {
              ...state,
              phase: nextPhase,
              paused: true,
              remainingMsWhenPaused: remainingMs,
              timerEndsAt: null,
              completedElapsedMs,
              activeSince: null,
              elapsedMs: completedElapsedMs,
              debriefCardIdx: 0,
              storySlide: deck ? { deckId: deck, index: 0, resumePhase: nextPhase } : null
            }
          };
        }
        return {
          state: {
            ...state,
            phase: nextPhase,
            storySlide: deck ? { deckId: deck, index: 0, resumePhase: nextPhase } : null
          }
        };
      }
      return { state };
    }
    if (a === "STORY_NEXT") {
      if (!state.storySlide) return { state };
      const slides = STORY_DECKS[state.storySlide.deckId];
      if (state.storySlide.index < slides.length - 1) {
        return {
          state: {
            ...state,
            storySlide: { ...state.storySlide, index: state.storySlide.index + 1 }
          },
          sfx: "click"
        };
      }
      return {
        state: {
          ...state,
          storySlide: null
        },
        sfx: "click"
      };
    }
    if (a === "STORY_PREV") {
      if (!state.storySlide) return { state };
      return {
        state: {
          ...state,
          storySlide: { ...state.storySlide, index: Math.max(0, state.storySlide.index - 1) }
        },
        sfx: "click"
      };
    }
    if (a === "STORY_DISMISS") {
      return {
        state: {
          ...state,
          storySlide: null
        },
        sfx: "click"
      };
    }
    if (a === "REPLAY_STORY") {
      const deck = getDeckForPhase(state.phase);
      if (!deck) return { state };
      return {
        state: {
          ...state,
          storySlide: { deckId: deck, index: 0, resumePhase: state.phase }
        },
        sfx: "click"
      };
    }
    if (a === "DEBRIEF_NEXT") {
      return {
        state: {
          ...state,
          debriefCardIdx: Math.min(HISTORICITY_CARDS.length - 1, state.debriefCardIdx + 1)
        },
        sfx: "click"
      };
    }
    if (a === "DEBRIEF_PREV") {
      return {
        state: {
          ...state,
          debriefCardIdx: Math.max(0, state.debriefCardIdx - 1)
        },
        sfx: "click"
      };
    }
  }

  return { state };
}
