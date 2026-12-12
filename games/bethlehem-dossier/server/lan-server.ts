import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { networkInterfaces } from "node:os";
import { mkdir, readFile, realpath, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createInitialState, reduceRoomMessage } from "../shared/gameEngine";
import type { ClientMessage, RoomState } from "../shared/types";

const MAX_BODY_BYTES = 64 * 1024;
const ROOM_CODE_RE = /^[A-Z0-9]{2,12}$/;

const MIME_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon"
};

export function localAddresses(): string[] {
  let interfaces: ReturnType<typeof networkInterfaces>;
  try {
    interfaces = networkInterfaces();
  } catch {
    return [];
  }
  const values = Object.values(interfaces).flat().filter(Boolean);
  const addresses = values
    .filter((item) => item && item.family === "IPv4" && !item.internal)
    .map((item) => item!.address);
  const isPrivate = (ip: string) => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);
  return [...new Set(addresses)].sort((a, b) => Number(isPrivate(b)) - Number(isPrivate(a)));
}

function escapeAttr(val: string): string {
  return String(val).replace(/[&<>"']/g, (ch) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch] ?? ch)
  );
}

function respondJson(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  res.end(JSON.stringify(body));
}

async function readBody(req: IncomingMessage, limit = MAX_BODY_BYTES): Promise<Buffer> {
  const declared = Number(req.headers["content-length"]);
  if (Number.isFinite(declared) && declared > limit) {
    req.resume();
    throw Object.assign(new Error("Request body too large."), { status: 413 });
  }
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    const clean = () => {
      req.off("data", onData);
      req.off("end", onEnd);
      req.off("error", onErr);
    };
    const onErr = (err: Error) => {
      clean();
      reject(err);
    };
    const onEnd = () => {
      clean();
      resolve(Buffer.concat(chunks));
    };
    const onData = (chunk: Buffer) => {
      size += chunk.length;
      if (size > limit) {
        clean();
        req.resume();
        reject(Object.assign(new Error("Request body too large."), { status: 413 }));
      } else {
        chunks.push(chunk);
      }
    };
    req.on("data", onData);
    req.once("end", onEnd);
    req.once("error", onErr);
  });
}

interface SseClient {
  code: string;
  playerId: string;
  role: "host" | "player";
  res: ServerResponse;
  heartbeat: ReturnType<typeof setInterval>;
  closed: boolean;
}

export interface StartLanOptions {
  rootDir?: string;
  distDir?: string;
  databasePath?: string;
  host?: string;
  port?: number;
  heartbeatMs?: number;
}

export interface LanServerHandle {
  port: number;
  origin: string;
  urls: string[];
  databasePath: string;
  close: () => Promise<void>;
}

export async function startLanServer(options: StartLanOptions = {}): Promise<LanServerHandle> {
  const defaultRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const rootDir = await realpath(options.rootDir ?? defaultRoot);
  const distDir = await realpath(options.distDir ?? path.join(rootDir, "dist"));
  const databasePath = options.databasePath ?? path.join(rootDir, ".bethlehem-lan", "rooms.sqlite");
  const bindHost = options.host ?? "0.0.0.0";
  const requestedPort = options.port ?? 4177;
  const heartbeatMs = options.heartbeatMs ?? 15_000;

  if (databasePath !== ":memory:") {
    await mkdir(path.dirname(databasePath), { recursive: true, mode: 0o700 });
  }

  const db = new DatabaseSync(databasePath);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;");
  db.exec(`
    CREATE TABLE IF NOT EXISTS bethlehem_rooms (
      room_code TEXT PRIMARY KEY NOT NULL,
      state_json TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    );
  `);

  const selectStmt = db.prepare("SELECT state_json FROM bethlehem_rooms WHERE room_code = ?");
  const upsertStmt = db.prepare(
    "INSERT INTO bethlehem_rooms (room_code, state_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(room_code) DO UPDATE SET state_json = excluded.state_json, updated_at = excluded.updated_at"
  );

  const addresses = localAddresses();
  const allowedHosts = new Set(["localhost", "127.0.0.1", "[::1]", ...addresses]);
  const streams = new Map<string, Set<SseClient>>();
  const wrongAttempts = new Map<string, { count: number; cooldownUntil: number }>();

  let actualPort = requestedPort;
  let closed = false;

  function loadRoom(code: string): RoomState {
    const row = selectStmt.get(code) as { state_json: string } | undefined;
    if (row?.state_json) {
      try {
        const parsed = JSON.parse(row.state_json) as RoomState;
        const base = createInitialState(code);
        return {
          ...base,
          ...parsed,
          escapeState: { ...base.escapeState, ...(parsed.escapeState ?? {}) }
        };
      } catch {
        // fall back to fresh state if corrupt
      }
    }
    const init = createInitialState(code);
    upsertStmt.run(code, JSON.stringify(init), Date.now());
    return init;
  }

  function saveRoom(code: string, state: RoomState) {
    upsertStmt.run(code, JSON.stringify(state), Date.now());
  }

  function broadcastState(code: string, state: RoomState) {
    const roomStreams = streams.get(code);
    if (!roomStreams) return;
    const payload = `event: state\ndata: ${JSON.stringify(state)}\n\n`;
    for (const client of [...roomStreams]) {
      if (client.closed || client.res.destroyed) continue;
      if (client.res.writableLength > 1024 * 1024) {
        removeStream(client);
        client.res.destroy();
        continue;
      }
      client.res.write(payload);
    }
  }

  function countPlayerStreams(code: string, playerId: string): number {
    const roomStreams = streams.get(code);
    if (!roomStreams) return 0;
    let count = 0;
    for (const c of roomStreams) {
      if (!c.closed && c.role === "player" && c.playerId === playerId) count += 1;
    }
    return count;
  }

  function setPlayerPresence(code: string, playerId: string, connected: boolean) {
    const state = loadRoom(code);
    const existing = state.players[playerId];
    if (!existing || existing.connected === connected) return;
    const next: RoomState = {
      ...state,
      players: {
        ...state.players,
        [playerId]: { ...existing, connected }
      }
    };
    saveRoom(code, next);
    broadcastState(code, next);
  }

  function removeStream(client: SseClient) {
    if (client.closed) return;
    client.closed = true;
    clearInterval(client.heartbeat);
    const roomStreams = streams.get(client.code);
    if (roomStreams) {
      roomStreams.delete(client);
      if (roomStreams.size === 0) streams.delete(client.code);
    }
    if (!closed && client.role === "player" && countPlayerStreams(client.code, client.playerId) === 0) {
      setPlayerPresence(client.code, client.playerId, false);
    }
  }

  function checkCooldown(key: string): number {
    const rec = wrongAttempts.get(key);
    if (rec && Date.now() < rec.cooldownUntil) return rec.cooldownUntil - Date.now();
    return 0;
  }

  function recordFailure(key: string): number | undefined {
    const rec = wrongAttempts.get(key) ?? { count: 0, cooldownUntil: 0 };
    rec.count += 1;
    if (rec.count >= 3) {
      rec.count = 0;
      rec.cooldownUntil = Date.now() + 15_000;
      wrongAttempts.set(key, rec);
      return 15_000;
    }
    wrongAttempts.set(key, rec);
    return undefined;
  }

  function validateOriginAndHost(req: IncomingMessage): { ok: true; url: URL; origin: string } | { ok: false; status: number; code: string } {
    const rawHost = req.headers.host;
    if (typeof rawHost !== "string") return { ok: false, status: 421, code: "host_rejected" };
    let authority: URL;
    try {
      authority = new URL(`http://${rawHost}`);
    } catch {
      return { ok: false, status: 421, code: "host_rejected" };
    }
    if (!allowedHosts.has(authority.hostname) || Number(authority.port || 80) !== actualPort) {
      return { ok: false, status: 421, code: "host_rejected" };
    }

    const originHeader = req.headers.origin;
    if (originHeader !== undefined && originHeader !== authority.origin) {
      return { ok: false, status: 403, code: "origin_rejected" };
    }
    const rawUrl = req.url ?? "/";
    if (rawUrl.startsWith("//")) return { ok: false, status: 400, code: "address_rejected" };

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawUrl, authority.origin);
    } catch {
      return { ok: false, status: 400, code: "address_rejected" };
    }
    if (parsedUrl.origin !== authority.origin) return { ok: false, status: 400, code: "address_rejected" };
    if (parsedUrl.pathname.startsWith("/api/") && !["GET", "HEAD"].includes(req.method ?? "GET")) {
      if (originHeader !== authority.origin) return { ok: false, status: 403, code: "origin_rejected" };
    }
    return { ok: true, url: parsedUrl, origin: authority.origin };
  }

  function getHostOrigins(requestOrigin?: string): { primaryOrigin: string; lanOrigins: string[] } {
    const lanOrigins = addresses.map((ip) => `http://${ip}:${actualPort}`);
    let primaryOrigin = lanOrigins[0] ?? requestOrigin ?? `http://127.0.0.1:${actualPort}`;
    if (requestOrigin) {
      try {
        const host = new URL(requestOrigin).hostname;
        if (!["localhost", "127.0.0.1", "[::1]"].includes(host)) {
          primaryOrigin = requestOrigin;
        }
      } catch {
        // ignore
      }
    }
    return { primaryOrigin, lanOrigins };
  }

  async function serveStatic(req: IncomingMessage, res: ServerResponse, url: URL, requestOrigin: string) {
    if (!["GET", "HEAD"].includes(req.method ?? "GET")) {
      return respondJson(res, 405, { error: "Method not allowed." });
    }

    let decodedPath: string;
    try {
      decodedPath = decodeURIComponent(url.pathname);
    } catch {
      return respondJson(res, 404, { error: "Not found." });
    }
    if (decodedPath.includes("\\") || decodedPath.split("/").some((seg) => seg === "..")) {
      return respondJson(res, 404, { error: "Not found." });
    }

    const isSpaRoute =
      decodedPath === "/" ||
      decodedPath === "/host" ||
      decodedPath.startsWith("/host/") ||
      decodedPath === "/play" ||
      decodedPath.startsWith("/play/");

    let targetFile = isSpaRoute ? path.join(distDir, "index.html") : path.join(distDir, "." + decodedPath);
    let resolvedFile: string;
    try {
      resolvedFile = await realpath(targetFile);
      const st = await stat(resolvedFile);
      if (!st.isFile() || (resolvedFile !== distDir && !resolvedFile.startsWith(distDir + path.sep))) {
        return respondJson(res, 404, { error: "Not found." });
      }
    } catch {
      return respondJson(res, 404, { error: "Not found." });
    }

    const ext = path.extname(resolvedFile).toLowerCase();
    if (ext === ".html") {
      const rawHtml = await readFile(resolvedFile, "utf8");
      const { primaryOrigin } = getHostOrigins(requestOrigin);
      const metaTags =
        `<meta name="bethlehem-transport" content="lan">` +
        `<meta name="bethlehem-join-origin" content="${escapeAttr(primaryOrigin)}">`;
      const injected = rawHtml.replace("</head>", `${metaTags}</head>`);
      res.writeHead(200, {
        "Content-Type": MIME_TYPES[".html"],
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff"
      });
      res.end(req.method === "HEAD" ? undefined : injected);
      return;
    }

    const contents = await readFile(resolvedFile);
    res.writeHead(200, {
      "Content-Type": MIME_TYPES[ext] ?? "application/octet-stream",
      "Cache-Control": decodedPath.startsWith("/assets/") ? "public, max-age=3600" : "no-cache",
      "X-Content-Type-Options": "nosniff"
    });
    res.end(req.method === "HEAD" ? undefined : contents);
  }

  const server = createServer(async (req, res) => {
    try {
      if (closed) return respondJson(res, 503, { error: "LAN host shutting down." });
      const check = validateOriginAndHost(req);
      if (!check.ok) {
        return respondJson(res, check.status, { error: "Rejected host or cross-origin request.", code: check.code });
      }
      const { url, origin } = check;

      if (url.pathname === "/api/host-info" && req.method === "GET") {
        const { primaryOrigin, lanOrigins } = getHostOrigins(origin);
        return respondJson(res, 200, { mode: "lan", port: actualPort, primaryOrigin, lanOrigins });
      }

      const eventsMatch = /^\/api\/rooms\/([^/]+)\/events$/.exec(url.pathname);
      if (eventsMatch && req.method === "GET") {
        const code = eventsMatch[1].toUpperCase();
        if (!ROOM_CODE_RE.test(code)) return respondJson(res, 400, { error: "Invalid room code." });
        const role = url.searchParams.get("role") === "host" ? "host" : "player";
        const playerId = (url.searchParams.get("playerId") || (role === "host" ? "host" : "anon")).slice(0, 64);

        res.writeHead(200, {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-store, private",
          Connection: "keep-alive",
          "X-Accel-Buffering": "no",
          "X-Content-Type-Options": "nosniff"
        });
        res.flushHeaders();

        const client: SseClient = {
          code,
          playerId,
          role,
          res,
          closed: false,
          heartbeat: setInterval(() => {
            if (!client.closed && !client.res.destroyed) {
              client.res.write(": ping\n\n");
            }
          }, heartbeatMs)
        };
        client.heartbeat.unref();

        const set = streams.get(code) ?? new Set<SseClient>();
        set.add(client);
        streams.set(code, set);
        req.on("close", () => removeStream(client));
        res.on("close", () => removeStream(client));

        if (role === "player") {
          setPlayerPresence(code, playerId, true);
        }
        const currentState = loadRoom(code);
        res.write(`event: state\ndata: ${JSON.stringify(currentState)}\n\n`);
        return;
      }

      const msgMatch = /^\/api\/rooms\/([^/]+)\/message$/.exec(url.pathname);
      if (msgMatch && req.method === "POST") {
        const code = msgMatch[1].toUpperCase();
        if (!ROOM_CODE_RE.test(code)) return respondJson(res, 400, { error: "Invalid room code." });

        const contentType = String(req.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
        if (contentType !== "application/json") {
          return respondJson(res, 415, { error: "Content-Type must be application/json." });
        }

        const buf = await readBody(req, MAX_BODY_BYTES);
        let msg: ClientMessage;
        try {
          msg = JSON.parse(buf.toString("utf8")) as ClientMessage;
        } catch {
          return respondJson(res, 400, { error: "Invalid JSON payload." });
        }

        if (msg.type === "SUBMIT_ACT1") {
          const cd = checkCooldown(`${code}:ACT1`);
          if (cd > 0) {
            return respondJson(res, 200, {
              ok: true,
              state: loadRoom(code),
              feedback: {
                playerId: msg.playerId,
                ok: false,
                message: "Herod's clerks are watching—wait a moment before resubmitting.",
                cooldownMs: cd
              }
            });
          }
        } else if (msg.type === "PIN_FINDING") {
          const cd = checkCooldown(`${code}:TRAY_${msg.tray}`);
          if (cd > 0) {
            return respondJson(res, 200, {
              ok: true,
              state: loadRoom(code),
              feedback: {
                playerId: msg.playerId,
                ok: false,
                message: "Herod's clerks are watching—brief cooldown active.",
                cooldownMs: cd
              }
            });
          }
        }

        if (msg.type === "HOST_COMMAND" && msg.action === "RESET_ROOM") {
          for (const key of [...wrongAttempts.keys()]) {
            if (key.startsWith(`${code}:`)) wrongAttempts.delete(key);
          }
        }

        const current = loadRoom(code);
        const result = reduceRoomMessage(current, msg, Date.now());
        let nextState = result.state;
        if (msg.type === "JOIN_ROOM" && msg.role === "player" && nextState.players[msg.playerId]) {
          nextState = {
            ...nextState,
            players: {
              ...nextState.players,
              [msg.playerId]: { ...nextState.players[msg.playerId], connected: true }
            }
          };
        }

        saveRoom(code, nextState);
        broadcastState(code, nextState);

        let feedback = result.feedback;
        if (feedback && !feedback.ok) {
          let cooldownMs: number | undefined;
          if (msg.type === "SUBMIT_ACT1") cooldownMs = recordFailure(`${code}:ACT1`);
          else if (msg.type === "PIN_FINDING") cooldownMs = recordFailure(`${code}:TRAY_${msg.tray}`);
          if (cooldownMs) feedback = { ...feedback, cooldownMs };
        }

        return respondJson(res, 200, { ok: true, state: nextState, feedback });
      }

      await serveStatic(req, res, url, origin);
    } catch (err) {
      const status = (err as { status?: number })?.status ?? 500;
      if (!res.headersSent && !res.destroyed) {
        respondJson(res, status, { error: status === 413 ? "Request body too large." : "Internal server error." });
      } else if (!res.destroyed) {
        res.end();
      }
    }
  });

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(requestedPort, bindHost, () => {
      server.off("error", reject);
      resolve();
    });
  });

  const addr = server.address();
  actualPort = typeof addr === "object" && addr ? addr.port : requestedPort;

  return {
    port: actualPort,
    origin: `http://127.0.0.1:${actualPort}`,
    urls: addresses.map((ip) => `http://${ip}:${actualPort}/`),
    databasePath,
    async close() {
      if (closed) return;
      closed = true;
      for (const roomSet of streams.values()) {
        for (const client of [...roomSet]) {
          removeStream(client);
          client.res.end();
        }
      }
      await new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
      db.close();
    }
  };
}
