import PartySocket from "partysocket";
import { createInitialState, reduceRoomMessage } from "../../shared/gameEngine";
import type { ClientMessage, RoomState, ServerMessage } from "../../shared/types";

const PARTYKIT_HOST = import.meta.env.VITE_PARTYKIT_HOST as string | undefined;

export type TransportMode = "partykit" | "lan" | "local-tabs";

export function getTransportMode(): TransportMode {
  if (PARTYKIT_HOST) return "partykit";
  if (typeof document !== "undefined") {
    const meta = document.querySelector('meta[name="bethlehem-transport"]');
    if (meta?.getAttribute("content") === "lan") return "lan";
  }
  return "local-tabs";
}

export function getInitialJoinOrigin(): string {
  if (typeof document !== "undefined") {
    const meta = document.querySelector('meta[name="bethlehem-join-origin"]');
    const content = meta?.getAttribute("content");
    if (content) return content;
  }
  return typeof window !== "undefined" ? window.location.origin : "";
}

export function getOrCreatePlayerId(): string {
  const key = "bethlehem_dossier_player_id";
  let id = localStorage.getItem(key);
  if (!id) {
    id = "p_" + Math.random().toString(36).slice(2, 10);
    localStorage.setItem(key, id);
  }
  return id;
}

export function createInitialLocalState(roomCode: string): RoomState {
  return createInitialState(roomCode);
}

/**
 * Unified room client:
 * 1. PartyKit WebSockets when VITE_PARTYKIT_HOST is configured.
 * 2. Home Wi-Fi LAN HTTP + SSE when served by server/lan-server.ts.
 * 3. BroadcastChannel + localStorage fallback for multi-tab local dev.
 */
export class RoomClient {
  private socket: PartySocket | null = null;
  private eventSource: EventSource | null = null;
  private channel: BroadcastChannel | null = null;
  private mode: TransportMode;
  private roomCode: string;
  private isHost: boolean;
  private playerId: string;
  private onState: (s: RoomState) => void;
  private onFeedback: (f: Extract<ServerMessage, { type: "SUBMISSION_FEEDBACK" }>) => void;
  private onVisibilityChange: (() => void) | null = null;

  constructor(
    roomCode: string,
    isHost: boolean,
    onState: (s: RoomState) => void,
    onFeedback: (f: Extract<ServerMessage, { type: "SUBMISSION_FEEDBACK" }>) => void,
    playerId?: string
  ) {
    this.roomCode = roomCode.toUpperCase();
    this.isHost = isHost;
    this.playerId = playerId ?? (isHost ? "host" : getOrCreatePlayerId());
    this.onState = onState;
    this.onFeedback = onFeedback;
    this.mode = getTransportMode();

    if (this.mode === "partykit" && PARTYKIT_HOST) {
      this.socket = new PartySocket({ host: PARTYKIT_HOST, room: this.roomCode });
      this.socket.onmessage = (e) => {
        const msg = JSON.parse(e.data) as ServerMessage;
        if (msg.type === "STATE_SYNC") this.onState(msg.state);
        if (msg.type === "SUBMISSION_FEEDBACK") this.onFeedback(msg);
      };
    } else if (this.mode === "lan") {
      this.connectLanSse();
      if (typeof document !== "undefined") {
        this.onVisibilityChange = () => {
          if (document.visibilityState === "visible" && this.eventSource?.readyState === EventSource.CLOSED) {
            this.connectLanSse();
          }
        };
        document.addEventListener("visibilitychange", this.onVisibilityChange);
      }
    } else {
      this.channel = new BroadcastChannel(`bethlehem_room_${this.roomCode}`);
      this.channel.onmessage = (e) => {
        const data = e.data;
        if (data.kind === "SERVER") {
          const msg = data.msg as ServerMessage;
          if (msg.type === "STATE_SYNC") this.onState(msg.state);
          if (msg.type === "SUBMISSION_FEEDBACK") this.onFeedback(msg);
        } else if (data.kind === "CLIENT" && this.isHost) {
          this.processLocalMessage(data.msg as ClientMessage);
        }
      };
      const saved = this.loadLocalState();
      this.onState(saved);
    }
  }

  private connectLanSse() {
    this.eventSource?.close();
    const role = this.isHost ? "host" : "player";
    const url = `/api/rooms/${encodeURIComponent(this.roomCode)}/events?playerId=${encodeURIComponent(this.playerId)}&role=${role}`;
    const es = new EventSource(url);
    es.addEventListener("state", (ev) => {
      try {
        const parsed = JSON.parse((ev as MessageEvent).data) as RoomState;
        this.onState(parsed);
      } catch {
        // ignore parse errors
      }
    });
    this.eventSource = es;
  }

  private storageKey() {
    return `bethlehem_local_state_${this.roomCode}`;
  }

  private loadLocalState(): RoomState {
    const raw = localStorage.getItem(this.storageKey());
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as RoomState;
        const base = createInitialLocalState(this.roomCode);
        return {
          ...base,
          ...parsed,
          escapeState: { ...base.escapeState, ...(parsed.escapeState ?? {}) }
        };
      } catch {
        // ignore corrupt state
      }
    }
    const init = createInitialLocalState(this.roomCode);
    localStorage.setItem(this.storageKey(), JSON.stringify(init));
    return init;
  }

  private saveAndBroadcastLocal(state: RoomState) {
    localStorage.setItem(this.storageKey(), JSON.stringify(state));
    this.onState(state);
    this.channel?.postMessage({ kind: "SERVER", msg: { type: "STATE_SYNC", state } });
  }

  private emitLocalFeedback(playerId: string, ok: boolean, message: string) {
    const fb: ServerMessage = { type: "SUBMISSION_FEEDBACK", playerId, ok, message };
    this.onFeedback(fb);
    this.channel?.postMessage({ kind: "SERVER", msg: fb });
  }

  send(msg: ClientMessage) {
    if (this.socket) {
      this.socket.send(JSON.stringify(msg));
    } else if (this.mode === "lan") {
      void this.sendLan(msg);
    } else if (this.isHost) {
      this.processLocalMessage(msg);
    } else {
      this.channel?.postMessage({ kind: "CLIENT", msg });
    }
  }

  private async sendLan(msg: ClientMessage) {
    try {
      const res = await fetch(`/api/rooms/${encodeURIComponent(this.roomCode)}/message`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(msg)
      });
      if (!res.ok) return;
      const payload = (await res.json()) as {
        state?: RoomState;
        feedback?: { playerId: string; ok: boolean; message: string; cooldownMs?: number };
      };
      if (payload.state) this.onState(payload.state);
      if (payload.feedback) {
        this.onFeedback({ type: "SUBMISSION_FEEDBACK", ...payload.feedback });
      }
    } catch {
      // network blip; SSE reconnect will catch up
    }
  }

  private processLocalMessage(msg: ClientMessage) {
    const current = this.loadLocalState();
    const res = reduceRoomMessage(current, msg, Date.now());
    this.saveAndBroadcastLocal(res.state);
    if (res.feedback) {
      this.emitLocalFeedback(res.feedback.playerId, res.feedback.ok, res.feedback.message);
    }
  }

  close() {
    this.socket?.close();
    this.eventSource?.close();
    this.channel?.close();
    if (this.onVisibilityChange && typeof document !== "undefined") {
      document.removeEventListener("visibilitychange", this.onVisibilityChange);
    }
  }
}
