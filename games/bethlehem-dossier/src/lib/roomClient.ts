import type { ClientMessage, RoomState } from "../../shared/types";
import { grantsFor } from "../../shared/tableTypes";
import { withHands } from "../../shared/tableWork";

// Sofa Arcade owns credentials, room revisions, retry IDs and event streams.
// Only room creation and taking a seat happen before the shared client starts.
const GAME = "bethlehem-dossier";
const CODE = /^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$/;
const TOKEN = /^[A-Za-z0-9_-]{24,128}$/;

type Command<T> = T extends { type: "JOIN_ROOM" } ? never : Omit<T, "playerId">;
type Action = Command<ClientMessage>;
export type Send = (action: Action) => void;
export type Feedback = { ok: boolean; message: string; source?: Action["type"] };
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
    initialRoom: Room; onRoom(room: Room): void; onFeedback(value: Feedback, source?: Action["type"]): void;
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
    if (TOKEN.test(saved?.token) && (route.mode === "host" ? saved?.playerId === "host" : /^p(?:[1-9]|1[0-6])$/.test(saved?.playerId))) {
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
  const options: RequestInit = {
    signal, cache: "no-store",
    ...(saved ? { headers: { Authorization: `Bearer ${saved.token}` } } : {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(host ? { gameId: GAME } : { name, clientId: getClientId(code) })
    })
  };
  let response = await fetch(`/api/rooms${path}`, options);
  // A burst of QR scans can exhaust the room's bounded join retries.
  // Reuse the same client ID even when session storage is unavailable.
  if (!host && !saved) {
    for (let retry = 0; response.status === 409; retry++) {
      const error = await response.json() as { code?: string };
      if (error.code === "game_started") throw new RoomError("This case is already under way.");
      if (error.code !== "room_changed") throw new RoomError("No seat is available. Ask the host to free a seat or check the case code.");
      if (retry === 2) throw new RoomError("Several clerks are joining at once. Try taking your seat again.");
      await new Promise(resolve => setTimeout(resolve, (retry + 1) * 180 + Math.random() * 250));
      response = await fetch(`/api/rooms${path}`, options);
    }
  }
  if (!response.ok) {
    if (saved && [401, 403, 404, 410].includes(response.status)) forgetSession(route);
    if (saved && [401, 403].includes(response.status)) throw new RoomError(host
      ? "This TV session ended. Open another case from the arcade."
      : "This seat is no longer active. Take a seat again to rejoin.");
    if (response.status === 410) throw new RoomError("This case has expired. Start another on the TV.");
    if (response.status === 429) throw new RoomError("Too many requests. Wait a moment and try again.");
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
  let actor = "";
  let stop: (() => void) | undefined;
  let closed = false;
  let leaving = false;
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
    actor = playerId;
    const { code } = active;
    let projection = room.state;
    const commands = platform.createRoomClient({
      code, token, playerId, groupGameId: GAME, initialRoom: room,
      onRoom(next) {
        if (leaving && !next.state.game) return;
        // Presence can change between game revisions. Only the shared room
        // envelope is refreshed in that case. This projection is a private copy.
        for (const player of Object.values(next.state.game.players)) {
          player.connected = next.players[player.id]?.connected === true;
        }
        projection = next.state;
        events.onRoom(next.state, playerId);
      },
      onFeedback: (value, source) => events.onFeedback({ ...value, source })
    });
    client = commands;
    // Only a visible phone can keep items. A connected event stream or a
    // slow reader's lack of touch input tells us nothing about visibility.
    let recovering = false;
    let renewing: AbortController | undefined;
    const recover = async (resume = false) => {
      if (recovering || closed || document.hidden) return;
      recovering = true;
      events.onOffline(true);
      try {
        await commands.reconnect();
        if (closed || document.hidden) return;
        events.onOffline(false);
      } catch {
        // Wait for the next authenticated stream update to restore the view.
        return;
      } finally { recovering = false; }
      if (resume) void renew();
    };
    const renew = async () => {
      const { matchId, phaseId, game } = projection;
      if (!game.table || document.hidden || closed || recovering || renewing || game.paused || game.storySlide) return;
      const grants = grantsFor(game.table, playerId);
      if (!grants.length) return;
      const request = new AbortController();
      renewing = request;
      const timeout = setTimeout(() => request.abort(), 6000);
      try {
        const response = await fetch(`/api/rooms/${code}/renew`, {
          method: "POST", cache: "no-store", signal: request.signal,
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify({ matchId, phaseId, grants })
        });
        if (response.status === 409 && projection.phaseId === phaseId && grants.some(({ id, gen }) => {
          const item = projection.game.table?.items[id];
          return item?.owner === playerId && item.gen === gen;
        })) await recover();
      } catch { /* Let the room expire a grant if check-ins stop arriving. */ }
      finally { clearTimeout(timeout); renewing = undefined; }
    };
    const onVisibility = () => {
      if (!projection.game.table) return;
      if (document.hidden) {
        renewing?.abort();
        events.onOffline(true);
      } else void recover(true);
    };
    const onRestore = (event: PageTransitionEvent) => {
      if (event.persisted) onVisibility();
    };
    if (playerId !== "host") {
      // A reload can restore an item in the last seconds of its grace period.
      void renew();
      const interval = setInterval(renew, 10_000);
      const { signal } = controller;
      document.addEventListener("visibilitychange", onVisibility, { signal });
      window.addEventListener("pageshow", onRestore, { signal });
      signal.addEventListener("abort", () => { clearInterval(interval); renewing?.abort(); });
    }
    stop = platform.subscribeRoom({
      code, token, onRoom: commands.receive,
      onStatus(status) {
        if (closed) return;
        if (status.state === "error") {
          close();
          forgetSession(active);
          events.onClose(leaving ? undefined : "This session ended. Check the case code and rejoin from the TV.");
        } else if (status.state !== "connecting") {
          if (playerId !== "host" && projection.game.table && (recovering || document.hidden)) return;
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
    async submit(projection: Projection, action: Action) {
      try {
        // Bind at the gesture, before an unrelated room update can advance
        // the queue. A late event must never edit a newly acquired tool.
        const { matchId, phaseId } = projection;
        if (leaving) return;
        leaving = action.type === "LEAVE_CASE";
        await client?.submit({ ...withHands(projection, actor, action), matchId, phaseId });
        if (leaving && !closed) {
          close();
          forgetSession(route);
          events.onClose();
        }
      } catch (error) {
        if (closed) return;
        leaving = false;
        if ((error as {code?: string}).code === "unconfirmed_action") {
          try { await client?.reconnect(); return; } catch { /* Keep the original message. */ }
        }
        if (!closed) events.onFeedback({ ok: false, source: action.type, message: error instanceof Error ? error.message : "Check the board and try again." });
      }
    }
  };
}
