import type { ClientMessage, RoomState } from "../../shared/types";

// Sofa Arcade owns credentials, room revisions, retry IDs and event streams.
// Only room creation and taking a seat happen before the shared client starts.
const GAME = "bethlehem-dossier";
const CODE = /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$/;
const TOKEN = /^[A-Za-z0-9_-]{24,128}$/;

type Command<T> = T extends { type: "JOIN_ROOM" } ? never : Omit<T, "playerId">;
type Action = Command<ClientMessage>;
export type Send = (action: Action) => void;
export type Feedback = { ok: boolean; message: string };
export type Projection = { matchId: string; phaseId: string; game: RoomState };
type Room = { code: string; gameId: string; state: Projection; players: Record<string, { connected: boolean }> };
type Session = { token: string; playerId: string };
export type Request = { mode: "host" | "join"; code: string; name?: string };
type Status = { state: string; message?: string };
type Client = {
  submit(action: Action & { matchId: string; phaseId: string }): Promise<Room>;
  receive(room: Room): boolean;
  reconnect(): Promise<Room>;
  dispose(): void;
};
export type Platform = {
  joinOrigin: string;
  subscribeRoom(options: {
    code: string; token: string;
    onRoom(room: Room): void;
    onStatus(status: Status): void;
  }): () => void;
  createRoomClient(options: {
    code: string; token: string; playerId: string; groupGameId: string;
    initialRoom: Room; onRoom(room: Room): void; onFeedback(value: Feedback): void;
  }): Client;
};

export function validCode(code: string) {
  return CODE.test(code);
}

function sessionKey({ mode, code }: Request) {
  return `sofa:${GAME}:${mode}:${code}`;
}

function readSession(route: Request): Session | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(sessionKey(route)) ?? "null");
    if (TOKEN.test(saved?.token) && (route.mode === "host" ? saved?.playerId === "host" : /^p[1-6]$/.test(saved?.playerId))) {
      return saved;
    }
  } catch { /* Session storage may be disabled. */ }
  return null;
}

function forgetSession(route: Request) {
  try { sessionStorage.removeItem(sessionKey(route)); } catch { /* No saved access. */ }
}

function getClientId(code: string) {
  const key = `sofa:${GAME}:client:${code}`;
  const random = crypto.getRandomValues(new Uint8Array(24));
  const id = Array.from(random, byte => byte.toString(16).padStart(2, "0")).join("");
  try {
    const saved = sessionStorage.getItem(key);
    if (saved && TOKEN.test(saved)) return saved;
    sessionStorage.setItem(key, id);
  } catch { /* The current page can still join. */ }
  return id;
}

class RoomError extends Error {}

async function openCase(route: Request, signal: AbortSignal) {
  const { mode, code, name } = route;
  const host = mode === "host";
  if (code && !validCode(code)) throw new RoomError("Enter the six-character code shown on the TV.");
  const saved = code && name === undefined ? readSession(route) : null;
  if (!saved && !host && !name) return null;
  if (!saved && host && code) throw new RoomError("Only the TV that opened this case can host it. Return to that screen or start a new case.");

  const path = saved ? `/${code}` : host ? "" : `/${code}/join`;
  const response = await fetch(`/api/rooms${path}`, {
    signal, cache: "no-store",
    ...(saved ? { headers: { Authorization: `Bearer ${saved.token}` } } : {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(host ? { gameId: GAME } : { name, clientId: getClientId(code) })
    })
  });
  if (!response.ok) {
    if (saved && [401, 403, 404, 410].includes(response.status)) forgetSession(route);
    if (saved && [401, 403].includes(response.status)) throw new RoomError(host
      ? "This TV session ended. Open another case from the arcade."
      : "This seat is no longer active. Take a seat again to rejoin.");
    if (response.status === 410) throw new RoomError("This case has expired. Start another on the TV.");
    if (response.status === 429) throw new RoomError("Too many requests. Wait a moment and try again.");
    if (!host && response.status === 409) {
      const error = await response.json() as { code?: string };
      if (error.code === "game_started") throw new RoomError("This case is already under way.");
      throw new RoomError("No seat is available. Ask the host to free a seat or check the case code.");
    }
    if (!host && response.status < 500) throw new RoomError("Check the six-character case code on the TV and your clerk name.");
    throw new RoomError("The TV could not open the case. Try again.");
  }
  const room = await response.json() as Room & {playerId: string; hostToken: string; playerToken: string};
  const session = saved || {
    playerId: host ? "host" : room.playerId,
    token: host ? room.hostToken : room.playerToken,
  };
  if (room.gameId !== GAME || !validCode(room.code) || (code && room.code !== code)
      || !TOKEN.test(session.token) || !room.state?.game || (!host && !room.state.game.players?.[session.playerId])) {
    throw new RoomError("Check that the TV is hosting The Bethlehem Dossier.");
  }
  if (signal.aborted) return null;
  const active = { mode, code: room.code };
  try { sessionStorage.setItem(sessionKey(active), JSON.stringify(session)); } catch { /* Keep this tab open. */ }
  history.replaceState(null, "", `/?dossier=${mode}&code=${room.code}`);
  return { session, room, active };
}

export function connectCase(platform: Platform, route: Request, events: {
  onRoom(state: Projection, playerId: string): void;
  onFeedback(feedback: Feedback): void;
  onOffline(offline: boolean): void;
  onClose(reason?: string): void;
}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12_000);
  let client: Client | undefined;
  let stop: (() => void) | undefined;
  let closed = false;
  function close() {
    closed = true;
    clearTimeout(timer);
    controller.abort();
    stop?.();
    client?.dispose();
  }
  void openCase(route, controller.signal).then(result => {
    clearTimeout(timer);
    if (closed) return;
    if (!result) return events.onClose();
    const { room, session, active } = result;
    const { playerId, token } = session;
    const { code } = active;
    const commands = platform.createRoomClient({
      code, token, playerId, groupGameId: GAME, initialRoom: room,
      onRoom(next) {
        // Presence can change between game revisions. Only the shared room
        // envelope is refreshed in that case. This projection is a private copy.
        for (const player of Object.values(next.state.game.players)) {
          player.connected = next.players[player.id]?.connected === true;
        }
        events.onRoom(next.state, playerId);
      },
      onFeedback: events.onFeedback
    });
    client = commands;
    stop = platform.subscribeRoom({
      code, token, onRoom: commands.receive,
      onStatus(status) {
        if (closed) return;
        if (status.state === "error") {
          close();
          forgetSession(active);
          events.onClose("This session ended. Check the case code and rejoin from the TV.");
        } else if (status.state !== "connecting") {
          events.onOffline(status.state !== "connected");
        }
      }
    });
  }).catch(error => {
    if (closed) return;
    close();
    events.onClose(error instanceof RoomError ? error.message : "Could not reach the TV. Check your Wi-Fi and try again.");
  });
  return {
    close,
    async submit({ matchId, phaseId }: Projection, action: Action) {
      try {
        await client?.submit({ ...action, matchId, phaseId });
      } catch (error) {
        if (closed) return;
        if ((error as {code?: string}).code === "unconfirmed_action") {
          try { await client?.reconnect(); return; } catch { /* Keep the original message. */ }
        }
        if (!closed) events.onFeedback({ ok: false, message: error instanceof Error ? error.message : "Check the board and try again." });
      }
    }
  };
}
