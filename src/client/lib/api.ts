import type { CreateRoomRequest, CreateRoomResponse, JoinResult } from "../../game/protocol";

export async function createRoom(options: CreateRoomRequest = {}): Promise<string> {
  const response = await fetch("/api/rooms", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(options),
  });
  if (!response.ok) throw new Error("Could not create a room. Please try again.");
  return ((await response.json()) as CreateRoomResponse).code;
}

export async function joinRoom(code: string, token: string, name: string): Promise<JoinResult> {
  const response = await fetch(`/api/rooms/${code}/join`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, name }),
  });
  try {
    const result = (await response.json()) as Partial<JoinResult> & { message?: string };
    if (typeof result.ok === "boolean") return result as JoinResult;
    return { ok: false, reason: "invalid", message: result.message ?? "Could not join the room." };
  } catch {
    return { ok: false, reason: "invalid", message: "Could not reach the room. Please try again." };
  }
}
