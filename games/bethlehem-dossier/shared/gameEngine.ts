import { HISTORICITY_CARDS, SCRIPTS, STORY_DECKS } from "./puzzleData";
import type { ClientMessage, RoomPhase, RoomState, StoryDeckId, TrayId } from "./types";
import {
  FINDINGS,
  validateAct1,
  validateEscapePath,
  validateGiftSeal,
  validateMagiReroute,
  validateTrayPin,
  validateTwist
} from "./validation";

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
    phase: "LOBBY",
    paused: false,
    timerEndsAt: null,
    remainingMsWhenPaused: DEFAULT_DURATION_MS,
    players: {},
    trayOwners: { A: null, B: null, C: null, D: null },
    act1Solved: false,
    act1PinnedBy: null,
    pinnedFindings: {},
    twistDecoded: false,
    escapeState: {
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
  if (phase === "ACT_1_ONBOARDING" || phase === "ACT_2_DOSSIER") return "INTRO";
  if (phase === "TWIST_CIPHER") return "ACT2_DISCOVERY";
  if (phase === "ACT_3_ESCAPE_MAP") return "TWIST_REVEAL";
  if (phase === "DEBRIEF_HISTORICITY") return "ESCAPE_VICTORY";
  return null;
}

function completeAct3IfReady(state: RoomState, now = Date.now()): RoomState {
  const e = state.escapeState;
  if (e.magiRerouted && e.pathLocked && e.giftSealLocked) {
    const remainingMs = state.paused
      ? state.remainingMsWhenPaused
      : state.timerEndsAt
        ? Math.max(0, state.timerEndsAt - now)
        : 0;
    const completedElapsedMs = Math.max(0, DEFAULT_DURATION_MS - remainingMs);
    return {
      ...state,
      phase: "DEBRIEF_HISTORICITY",
      paused: true,
      remainingMsWhenPaused: remainingMs,
      timerEndsAt: null,
      completedElapsedMs,
      lastCaption: SCRIPTS.closingVictory,
      storySlide: { deckId: "ESCAPE_VICTORY", index: 0, resumePhase: "DEBRIEF_HISTORICITY" },
      debriefCardIdx: 0
    };
  }
  return state;
}

export function reduceRoomMessage(state: RoomState, msg: ClientMessage, now = Date.now()): ReduceResult {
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

  if (msg.type === "SET_ASTROLABE_ROTATION") {
    const norm = ((Math.round(msg.rotationDeg / 15) * 15) % 360 + 360) % 360;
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

  if (msg.type === "SET_CIPHER_DIALS") {
    const dials: [number, number, number, number] = [
      ((msg.dials[0] % 10) + 10) % 10,
      ((msg.dials[1] % 10) + 10) % 10,
      ((msg.dials[2] % 10) + 10) % 10,
      ((msg.dials[3] % 10) + 10) % 10
    ];
    return {
      state: {
        ...state,
        cipherDials: dials
      }
    };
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
    return {
      state: {
        ...state,
        hintsUsedCount: state.hintsUsedCount + 1
      }
    };
  }

  if (msg.type === "SUBMIT_ACT1") {
    const res = validateAct1(msg.dispatchId);
    if (!res.ok) {
      return {
        state,
        feedback: { playerId: msg.playerId, ok: false, message: res.message },
        sfx: "error"
      };
    }
    const actor = state.players[msg.playerId]?.name ?? "Analyst";
    return {
      state: {
        ...state,
        act1Solved: true,
        act1PinnedBy: actor,
        phase: "ACT_2_DOSSIER",
        storySlide: null,
        lastCaption: "DISP-53 verified. Four ledgers unsealed on the desk."
      },
      feedback: { playerId: msg.playerId, ok: true, message: res.message },
      sfx: "pin"
    };
  }

  if (msg.type === "PIN_FINDING") {
    const res = validateTrayPin(msg.tray, msg.code);
    if (!res.ok) {
      return {
        state,
        feedback: { playerId: msg.playerId, ok: false, message: res.message },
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
        pinnedBy: actor,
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
        feedback: { playerId: msg.playerId, ok: false, message: res.message },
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
    const res = validateMagiReroute(msg.road, msg.signal);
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
    const res = validateEscapePath(msg.pathNodes, state.escapeState.fogActive);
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
    const res = validateGiftSeal(msg.gold, msg.frankincense, msg.myrrh);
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
    if (a === "START_GAME") {
      return {
        state: {
          ...state,
          phase: "ACT_1_ONBOARDING",
          paused: false,
          timerEndsAt: now + DEFAULT_DURATION_MS,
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
          timerEndsAt: state.timerEndsAt ? state.timerEndsAt + 5 * 60 * 1000 : null,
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
      const nextPinned = { ...state.pinnedFindings };
      (["A", "B", "C", "D"] as TrayId[]).forEach((t) => {
        if (!nextPinned[t]) {
          nextPinned[t] = {
            tray: t,
            code: FINDINGS[t].code,
            label: FINDINGS[t].label,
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
            ? "Mist settles over southern Judea: patrol sightlines shortened along Beersheba and Gaza."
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
          const completedElapsedMs = state.completedElapsedMs ?? Math.max(0, DEFAULT_DURATION_MS - remainingMs);
          return {
            state: {
              ...state,
              phase: nextPhase,
              paused: true,
              remainingMsWhenPaused: remainingMs,
              timerEndsAt: null,
              completedElapsedMs,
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
