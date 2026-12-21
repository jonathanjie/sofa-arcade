import type { Guidance, HintStage } from "./guidance";
import type { DispatchAction, DispatchWork } from "./dispatchWork";
import type { RoadAction, RoadId, RoadWork } from "./roadWork";
import type { CaseMaterial } from "./projection";
import type { TableState, TableAction, Grant } from "./tableTypes";
import type { TableWork, WorkAction } from "./tableWork";

export type TrayId = "A" | "B" | "C" | "D";

export type Slip = "gate" | "wax";
export type RecordId = "shelter" | "cache";
export type Watch = 0 | 1 | 2;

export type RoomPhase =
  | "LOBBY"
  | "ACT_1_ONBOARDING"
  | "ACT_2_DOSSIER"
  | "TWIST_CIPHER"
  | "ACT_3_ESCAPE_MAP"
  | "DEBRIEF_HISTORICITY";

export type StoryDeckId =
  | "INTRO"
  | "LEDGERS"
  | "ACT2_DISCOVERY"
  | "TWIST_REVEAL"
  | "MAGI_SAVED"
  | "ESCAPE_VICTORY";

export interface StorySlideState {
  deckId: StoryDeckId;
  index: number;
  resumePhase: RoomPhase;
}

export interface PlayerInfo {
  id: string;
  name: string;
  connected: boolean;
  joinedAt: number;
  seatIndex: number;
}

export interface PinnedFinding {
  tray: TrayId;
  code: string;
  label: string;
  evidence?: number;
  pinnedBy: string;
  readBy?: string;
  pinnedAt: number;
}

export interface EscapeState {
  watch: Watch;
  magiRerouted: boolean;
  magiCode: string | null;
  pathLocked: boolean;
  pathNodes: string[];
  previewPathNodes: string[];
  navigator?: string;
  escort?: RecordId;
  giftSealLocked: boolean;
  giftSealCode: string | null;
  fogActive: boolean;
}

export interface RoomState {
  /** Sent to a particular screen. Never part of an authoritative save. */
  material?: CaseMaterial;
  /** Absent for classic tables, including rooms created before the opt-in. */
  table?: TableState;
  tableWork?: TableWork;
  dispatchWork?: DispatchWork;
  roadWork?: RoadWork;
  /** Set when the case opens. Late arrivals never alter the evidence. */
  damagedRoll?: boolean;
  reportAuthors?: Partial<Record<Slip, string>>;
  /** Rooms created before the alternate ledgers have no version marker. */
  casebookVersion?: 1;
  guidance?: Guidance;
  /** Last page requested per seat. Kept out of room projections. */
  hintReads?: Partial<Record<string, { key: string; hand?: Grant }>>;
  roomCode: string;
  phase: RoomPhase;
  paused: boolean;
  timerEndsAt: number | null;
  remainingMsWhenPaused: number;
  players: Record<string, PlayerInfo>;
  /** Maps TrayId -> playerId currently holding active control (null = Open on Desk) */
  trayOwners: Record<TrayId, string | null>;
  reports?: Partial<Record<Slip, string>>;
  archive?: Partial<Record<RecordId, string>>;
  /** Each hint counts once for the table, even when another phone rereads it. */
  openedHints?: string[];
  /** Active play time survives adjustments to the countdown. */
  activeSince?: number | null;
  elapsedMs?: number;
  act1Solved: boolean;
  act1PinnedBy: string | null;
  pinnedFindings: Partial<Record<TrayId, PinnedFinding>>;
  twistDecoded: boolean;
  escapeState: EscapeState;
  hintsUsedCount: number;
  lastCaption: string;
  /** Live cosmetic telemetry from Tray B astrolabe */
  projectedBearingDeg: number | null;
  astrolabeRotationDeg: number;
  /** Live 4-dial cipher state mirrored on TV & mobile */
  cipherDials: [number, number, number, number];
  /** Last clerk to move each named ring, for the shared press. */
  ringClerks?: Partial<Record<TrayId, string>>;
  /** Active comic slideshow overlay */
  storySlide: StorySlideState | null;
  /** Synced index for closing Historicity Debrief */
  debriefCardIdx: number;
  /** Elapsed mission time (ms) captured when Act 3 completes */
  completedElapsedMs: number | null;
}

export type HostAction =
  | Guidance
  | "TOGGLE_TABLE"
  | "NEXT_WATCH"
  | "START_GAME"
  | "TOGGLE_PAUSE"
  | "ADJUST_TIMER_PLUS5"
  | "ADJUST_TIMER_MINUS5"
  | "COURIER_BURST_IN"
  | "TOGGLE_FOG"
  | "ADVANCE_PHASE"
  | "RESET_ROOM"
  | "STORY_NEXT"
  | "STORY_PREV"
  | "STORY_DISMISS"
  | "REPLAY_STORY"
  | "DEBRIEF_NEXT"
  | "DEBRIEF_PREV";

export type ClientMessage =
  | TableAction
  | WorkAction
  | DispatchAction
  | RoadAction
  | { type: "JOIN_ROOM"; playerId: string; name: string; role: "host" | "player" }
  | { type: "LEAVE_CASE" }
  | { type: "RENAME_PLAYER"; playerId: string; name: string }
  | { type: "HOST_KICK_PLAYER"; targetPlayerId: string; targetJoinedAt?: number }
  | { type: "CLAIM_TRAY"; playerId: string; tray: TrayId }
  | { type: "RELEASE_TRAY"; playerId: string; tray: TrayId }
  | { type: "PROJECT_BEARING"; playerId: string; bearingDeg: number }
  | { type: "STEP_ASTROLABE"; playerId: string; step: -1 | 1 }
  | { type: "SET_ASTROLABE_ROTATION"; playerId: string; rotationDeg: number }
  | { type: "TURN_RING"; playerId: string; ring: number; step: -1 | 1 }
  | { type: "PREVIEW_ESCAPE_PATH"; playerId: string; pathNodes: string[] }
  | { type: "SUBMIT_ACT1"; playerId: string; slip: Slip; dispatchIds: [string, string] }
  | { type: "RESTORE_RECORD"; playerId: string; record: RecordId; answer: string }
  | { type: "PIN_FINDING"; playerId: string; tray: TrayId; code: string; evidence: number }
  | { type: "SUBMIT_TWIST"; playerId: string; phrase: string }
  | { type: "SUBMIT_MAGI"; playerId: string; road: string; signal: string }
  | { type: "SUBMIT_ESCAPE_PATH"; playerId: string; pathNodes: string[]; escort?: RecordId; letter?: RoadId }
  | { type: "SUBMIT_GIFT_SEAL"; playerId: string; gold: number; frankincense: number; myrrh: number }
  | { type: "LOG_HINT_USED"; playerId: string; stage: HintStage; tier: 1 | 2 | 3 }
  | { type: "HOST_COMMAND"; action: HostAction };

export type ServerMessage =
  | { type: "STATE_SYNC"; state: RoomState }
  | { type: "SUBMISSION_FEEDBACK"; playerId: string; ok: boolean; message: string; cooldownMs?: number };
