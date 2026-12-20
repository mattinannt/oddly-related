import { DurableObject } from "cloudflare:workers";
import { BOT_NAMES, nextBotStep } from "../game/bots";
import { deckFor } from "../game/deck";
import { act, createRoom, join, nextDeadline, setConnected, tick, viewFor } from "../game/engine";
import {
  CLOSE_REMOVED,
  CLOSE_ROOM_GONE,
  isRecord,
  parseClientMessage,
  type JoinResult,
  type ServerMessage,
} from "../game/protocol";
import { RuleError, type Context, type Room, type TeamId, type Theme } from "../game/types";

/** A room deletes itself after this long without anyone doing anything. */
const IDLE_MS = 24 * 60 * 60 * 1000;
const DEMO_IDLE_MS = 2 * 60 * 60 * 1000;

/** Which team each demo bot plays on. The person joins Sun as the third player. */
const DEMO_BOT_TEAMS: readonly TeamId[] = ["sun", "sun", "moon", "moon", "moon"];

interface Stored {
  room: Room;
  /** Secret browser token to player id. Never sent to clients. */
  tokens: Record<string, string>;
  /** When the next bot step is due, if one is waiting. */
  botAt: number | null;
  lastActivityAt: number;
}

interface Attachment {
  playerId: string;
}

/**
 * One room: its players, its game and the WebSockets of everyone in it.
 * All rules live in src/game; this class stores the state, runs the clock and
 * sends each player the part of the state they are allowed to see.
 */
export class RoomObject extends DurableObject<Env> {
  private stored: Stored | null;
  /** Set when a bot step failed, so the bots wait for a person to move before trying again. */
  private botsStalled = false;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.stored = ctx.storage.kv.get<Stored>("room") ?? null;
    // Answered by the runtime, so a heartbeat does not wake a hibernating room.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair("ping", "pong"));
  }

  // -- Called by the Worker -------------------------------------------------

  /** Sets the room up. Returns false if this code is already taken. */
  async create(input: { code: string; theme: Theme; demo: boolean; pace: number }): Promise<boolean> {
    if (this.stored) return false;
    const now = Date.now();
    let room = createRoom(input.code, { theme: input.theme, demo: input.demo, pace: input.pace, now });
    if (input.demo) {
      BOT_NAMES.forEach((name, i) => {
        room = join(room, { id: `bot-${i + 1}`, name, bot: true, team: DEMO_BOT_TEAMS[i] }, { now });
      });
    }
    this.stored = { room, tokens: {}, botAt: null, lastActivityAt: now };
    await this.commit();
    return true;
  }

  /** Gives the browser holding this token a seat, or finds the seat it already has. */
  async join(token: string, name: string): Promise<JoinResult> {
    const stored = this.stored;
    if (!stored) return { ok: false, reason: "not-found", message: "This room does not exist any more." };
    const known = stored.tokens[token];
    if (known !== undefined) return { ok: true, playerId: known };
    if (stored.room.demo && stored.room.players.some((p) => !p.bot)) {
      return { ok: false, reason: "private", message: "This is someone's demo game. Start your own from the home page." };
    }

    const playerId = crypto.randomUUID().slice(0, 8);
    try {
      let room = join(stored.room, { id: playerId, name, team: stored.room.demo ? "sun" : undefined }, this.context());
      if (room.demo) room = act(room, playerId, { type: "start" }, this.context());
      stored.room = room;
    } catch (error) {
      if (!(error instanceof RuleError)) throw error;
      const full = error.message.includes("full");
      return { ok: false, theme: stored.room.theme, reason: full ? "full" : "invalid", message: error.message };
    }
    stored.tokens[token] = playerId;
    await this.commit({ activity: true });
    return { ok: true, playerId };
  }

  /** Opens the WebSocket for a player who has already joined. */
  override async fetch(request: Request): Promise<Response> {
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
      return new Response("Expected a WebSocket", { status: 426 });
    }
    const token = new URL(request.url).searchParams.get("token") ?? "";
    const playerId = this.stored?.tokens[token];
    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server, playerId === undefined ? [] : [playerId]);
    if (!this.stored || playerId === undefined) {
      // A browser cannot read the body of a failed upgrade, so accept and say why.
      server.close(this.stored ? CLOSE_REMOVED : CLOSE_ROOM_GONE, "Not a member of this room");
      return new Response(null, { status: 101, webSocket: client });
    }
    server.serializeAttachment({ playerId } satisfies Attachment);
    this.stored.room = setConnected(this.stored.room, playerId, true, this.context());
    await this.commit({ activity: true });
    return new Response(null, { status: 101, webSocket: client });
  }

  // -- WebSocket events -----------------------------------------------------

  override async webSocketMessage(ws: WebSocket, raw: string | ArrayBuffer): Promise<void> {
    const stored = this.stored;
    const playerId = this.playerOf(ws);
    if (!stored || playerId === null || typeof raw !== "string") return;
    try {
      const message = parseClientMessage(raw);
      if (!message) throw new RuleError("That message was not understood.");
      stored.room = act(stored.room, playerId, message.action, this.context());
      this.botsStalled = false;
    } catch (error) {
      if (!(error instanceof RuleError)) console.error("Could not handle message", error);
      const message = error instanceof RuleError ? error.message : "That did not work. Please try again.";
      this.send(ws, { type: "error", message });
      return;
    }
    await this.commit({ activity: true });
  }

  override async webSocketClose(ws: WebSocket, code: number): Promise<void> {
    try {
      ws.close(code === 1005 || code === 1006 ? 1000 : code);
    } catch {
      // Already closed.
    }
    await this.dropped(ws);
  }

  override async webSocketError(ws: WebSocket): Promise<void> {
    await this.dropped(ws);
  }

  private async dropped(ws: WebSocket): Promise<void> {
    const stored = this.stored;
    const playerId = this.playerOf(ws);
    if (!stored || playerId === null) return;
    // A player with a second tab open is still here.
    const stillOpen = this.ctx.getWebSockets(playerId).some((s) => s !== ws && s.readyState === WebSocket.OPEN);
    if (stillOpen) return;
    stored.room = setConnected(stored.room, playerId, false, this.context());
    await this.commit();
  }

  // -- The clock ------------------------------------------------------------

  override async alarm(): Promise<void> {
    const stored = this.stored;
    if (!stored) return;
    const now = Date.now();
    if (now >= this.expiresAt(stored)) {
      for (const ws of this.ctx.getWebSockets()) ws.close(CLOSE_ROOM_GONE, "The room has expired");
      await this.ctx.storage.deleteAll();
      this.stored = null;
      return;
    }

    stored.room = tick(stored.room, { now });
    if (stored.botAt !== null && now >= stored.botAt) {
      stored.botAt = null;
      const step = nextBotStep(stored.room, Math.random);
      if (step) {
        try {
          stored.room = act(stored.room, step.playerId, step.action, this.context());
        } catch (error) {
          console.error("A bot tried something the rules do not allow", error);
          this.botsStalled = true;
        }
      }
    }
    await this.commit();
  }

  // -- Internals ------------------------------------------------------------

  private context(): Context {
    return { now: Date.now(), rng: Math.random, deck: deckFor(this.stored?.room.theme ?? "classic") };
  }

  private expiresAt(stored: Stored): number {
    return stored.lastActivityAt + (stored.room.demo ? DEMO_IDLE_MS : IDLE_MS);
  }

  /** Stores the room, sets the next alarm and tells every player what they may see. */
  private async commit(options: { activity?: boolean } = {}): Promise<void> {
    const stored = this.stored;
    if (!stored) return;
    const now = Date.now();
    if (options.activity) stored.lastActivityAt = now;

    const present = new Set(stored.room.players.map((p) => p.id));
    for (const [token, playerId] of Object.entries(stored.tokens)) {
      if (!present.has(playerId)) delete stored.tokens[token];
    }

    const step = this.botsStalled ? null : nextBotStep(stored.room, Math.random);
    if (!step) stored.botAt = null;
    else stored.botAt = Math.min(stored.botAt ?? Infinity, now + step.delay * stored.room.pace);

    this.ctx.storage.kv.put("room", stored);
    const due = [this.expiresAt(stored), nextDeadline(stored.room), stored.botAt].filter((t) => t !== null);
    await this.ctx.storage.setAlarm(Math.min(...due));

    for (const ws of this.ctx.getWebSockets()) {
      const playerId = this.playerOf(ws);
      if (playerId === null) continue;
      if (present.has(playerId)) {
        this.send(ws, { type: "state", view: viewFor(stored.room, playerId, now) });
      } else {
        this.send(ws, { type: "removed" });
        ws.close(CLOSE_REMOVED, "Removed from the room");
      }
    }
  }

  /** The player a socket belongs to, as stored on the socket when it was accepted. */
  private playerOf(ws: WebSocket): string | null {
    const attachment: unknown = ws.deserializeAttachment();
    return isRecord(attachment) && typeof attachment.playerId === "string" ? attachment.playerId : null;
  }

  private send(ws: WebSocket, message: ServerMessage): void {
    try {
      ws.send(JSON.stringify(message));
    } catch {
      // The socket closed between the check and the send.
    }
  }
}
