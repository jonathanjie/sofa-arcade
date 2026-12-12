import type * as Party from "partykit/server";
import type { ClientMessage, RoomState, ServerMessage } from "../shared/types";
import { createInitialState, reduceRoomMessage } from "../shared/gameEngine";

export default class BethlehemRoom implements Party.Server {
  state: RoomState;
  wrongAttempts: Record<string, { count: number; cooldownUntil: number }> = {};

  constructor(readonly room: Party.Room) {
    this.state = createInitialState(room.id);
  }

  async onStart() {
    const saved = await this.room.storage.get<RoomState>("roomState");
    if (saved) this.state = saved;
  }

  async saveAndBroadcast() {
    await this.room.storage.put("roomState", this.state);
    const msg: ServerMessage = { type: "STATE_SYNC", state: this.state };
    this.room.broadcast(JSON.stringify(msg));
  }

  sendFeedback(conn: Party.Connection, playerId: string, ok: boolean, message: string, cooldownMs?: number) {
    const msg: ServerMessage = { type: "SUBMISSION_FEEDBACK", playerId, ok, message, cooldownMs };
    conn.send(JSON.stringify(msg));
  }

  checkCooldown(key: string): number {
    const rec = this.wrongAttempts[key];
    if (rec && Date.now() < rec.cooldownUntil) {
      return rec.cooldownUntil - Date.now();
    }
    return 0;
  }

  recordFailure(key: string): number | undefined {
    const rec = this.wrongAttempts[key] ?? { count: 0, cooldownUntil: 0 };
    rec.count += 1;
    if (rec.count >= 3) {
      rec.count = 0;
      rec.cooldownUntil = Date.now() + 15000;
      this.wrongAttempts[key] = rec;
      return 15000;
    }
    this.wrongAttempts[key] = rec;
    return undefined;
  }

  onConnect(conn: Party.Connection) {
    const msg: ServerMessage = { type: "STATE_SYNC", state: this.state };
    conn.send(JSON.stringify(msg));
  }

  async onMessage(raw: string, sender: Party.Connection) {
    let msg: ClientMessage;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }

    if (msg.type === "SUBMIT_ACT1") {
      const cd = this.checkCooldown("ACT1");
      if (cd > 0) {
        this.sendFeedback(sender, msg.playerId, false, "Herod's clerks are watching—wait a moment before resubmitting.", cd);
        return;
      }
    } else if (msg.type === "PIN_FINDING") {
      const cd = this.checkCooldown(`TRAY_${msg.tray}`);
      if (cd > 0) {
        this.sendFeedback(sender, msg.playerId, false, "Herod's clerks are watching—brief cooldown active.", cd);
        return;
      }
    }

    if (msg.type === "HOST_COMMAND" && msg.action === "RESET_ROOM") {
      this.wrongAttempts = {};
    }

    const result = reduceRoomMessage(this.state, msg, Date.now());
    this.state = result.state;
    await this.saveAndBroadcast();

    if (result.feedback) {
      let cooldownMs: number | undefined;
      if (!result.feedback.ok && msg.type === "SUBMIT_ACT1") {
        cooldownMs = this.recordFailure("ACT1");
      } else if (!result.feedback.ok && msg.type === "PIN_FINDING") {
        cooldownMs = this.recordFailure(`TRAY_${msg.tray}`);
      }
      this.sendFeedback(sender, result.feedback.playerId, result.feedback.ok, result.feedback.message, cooldownMs);
    }
  }
}
