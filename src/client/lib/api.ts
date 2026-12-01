import { isJoinResult, isRecord, type CreateRoomRequest, type JoinResult } from "../../game/protocol";

export async function createRoom(options: CreateRoomRequest = {}): Promise<string> {
  const response = await fetch("/api/rooms", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(options),
  });
  if (!response.ok) throw new Error("Could not create a room. Please try again.");
  const body: unknown = await response.json();
  if (!isRecord(body) || typeof body.code !== "string") throw new Error("Could not create a room. Please try again.");
  return body.code;
}

export async function joinRoom(code: string, token: string, name: string): Promise<JoinResult> {
  const response = await fetch(`/api/rooms/${code}/join`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, name }),
  });
  try {
    const result: unknown = await response.json();
    if (isJoinResult(result)) return result;
    const message = isRecord(result) && typeof result.message === "string" ? result.message : "Could not join the room.";
    return { ok: false, reason: "invalid", message };
  } catch {
    return { ok: false, reason: "invalid", message: "Could not reach the room. Please try again." };
  }
}
