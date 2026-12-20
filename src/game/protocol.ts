import type { Action, RoomView, Theme } from "./types";

/** What a browser sends over the room's WebSocket. */
export interface ClientMessage {
  type: "action";
  action: Action;
}

/** What the room sends back. */
export type ServerMessage =
  | { type: "state"; view: RoomView }
  | { type: "error"; message: string }
  /** The player left or was removed, and should not reconnect. */
  | { type: "removed" };

export type JoinFailure = "not-found" | "full" | "private" | "invalid";

export type JoinResult = { ok: true; playerId: string } | { ok: false; reason: JoinFailure; message: string; theme?: Theme };

export interface CreateRoomRequest {
  theme?: Theme;
  demo?: boolean;
  /** Demo games only: a number below 1 makes the bots and the countdown faster. */
  pace?: number;
}

export interface CreateRoomResponse {
  code: string;
}

/** Letters used in room codes. No vowels, so a code never spells a word. */
export const CODE_ALPHABET = "BCDFGHJKLMNPQRSTVWXZ";
export const CODE_LENGTH = 4;
export const CODE_PATTERN = new RegExp(`^[${CODE_ALPHABET}]{${CODE_LENGTH}}$`, "u");
export const TOKEN_PATTERN = /^[A-Za-z0-9-]{16,64}$/u;

/** Close codes the room uses on its WebSockets. */
export const CLOSE_REMOVED = 4002;
export const CLOSE_ROOM_GONE = 4004;

export const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;

/** Reads an action sent by a browser. Returns null for anything that is not a well-formed action. */
export function parseAction(value: unknown): Action | null {
  if (!isRecord(value)) return null;
  switch (value.type) {
    case "switchTeam":
    case "shuffleTeams":
    case "start":
    case "leave":
    case "playAgain":
      return { type: value.type };
    case "volunteer":
      return typeof value.on === "boolean" ? { type: "volunteer", on: value.on } : null;
    case "clue":
      return typeof value.word === "string" && typeof value.count === "number"
        ? { type: "clue", word: value.word, count: value.count }
        : null;
    case "propose":
      return typeof value.target === "string" || value.target === null
        ? { type: "propose", target: value.target }
        : null;
    case "assignDreamer":
    case "remove":
      return typeof value.playerId === "string" ? { type: value.type, playerId: value.playerId } : null;
    default:
      return null;
  }
}

/** Reads a message sent by a browser. */
export function parseClientMessage(raw: string): ClientMessage | null {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(value) || value.type !== "action") return null;
  const action = parseAction(value.action);
  return action ? { type: "action", action } : null;
}

/**
 * Reads a message sent by the room. The room is our own server, so only the
 * envelope is checked here; the shape of a view is covered by the shared types.
 */
export function parseServerMessage(raw: string): ServerMessage | null {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(value)) return null;
  if (value.type === "removed") return { type: "removed" };
  if (value.type === "error" && typeof value.message === "string") return { type: "error", message: value.message };
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- trusted: produced by viewFor on our own server
  if (value.type === "state" && isRecord(value.view)) return { type: "state", view: value.view as unknown as RoomView };
  return null;
}

export function isJoinResult(value: unknown): value is JoinResult {
  if (!isRecord(value)) return false;
  if (value.ok === true) return typeof value.playerId === "string";
  return (
    value.ok === false &&
    typeof value.message === "string" &&
    (value.theme === undefined || value.theme === "classic" || value.theme === "christmas")
  );
}
