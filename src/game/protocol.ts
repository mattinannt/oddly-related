import type { Action, RoomView } from "./types";

/** What a browser sends over the room's WebSocket. */
export type ClientMessage = { type: "action"; action: Action };

/** What the room sends back. */
export type ServerMessage =
  | { type: "state"; view: RoomView }
  | { type: "error"; message: string }
  /** The player left or was removed, and should not reconnect. */
  | { type: "removed" };

export type JoinFailure = "not-found" | "full" | "private" | "invalid";

export type JoinResult = { ok: true; playerId: string } | { ok: false; reason: JoinFailure; message: string };

export interface CreateRoomRequest {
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
export const CODE_PATTERN = new RegExp(`^[${CODE_ALPHABET}]{${CODE_LENGTH}}$`);
export const TOKEN_PATTERN = /^[A-Za-z0-9-]{16,64}$/;

/** Close codes the room uses on its WebSockets. */
export const CLOSE_REMOVED = 4002;
export const CLOSE_ROOM_GONE = 4004;
