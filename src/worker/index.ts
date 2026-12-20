import {
  CODE_ALPHABET,
  CODE_LENGTH,
  CODE_PATTERN,
  TOKEN_PATTERN,
  isRecord,
  type CreateRoomResponse,
  type JoinResult,
} from "../game/protocol";

export { RoomObject } from "./room";

function randomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
}

async function readJson(request: Request): Promise<Record<string, unknown>> {
  try {
    const body: unknown = await request.json();
    return isRecord(body) ? body : {};
  } catch {
    return {};
  }
}

const problem = (status: number, message: string) => Response.json({ message }, { status });

async function createRoom(request: Request, env: Env): Promise<Response> {
  const body = await readJson(request);
  const theme = body.theme ?? "classic";
  if (theme !== "classic" && theme !== "christmas") return problem(400, "Unknown theme.");
  const demo = body.demo === true;
  const pace = demo && typeof body.pace === "number" ? Math.min(1, Math.max(0.05, body.pace)) : 1;
  for (let attempt = 0; attempt < 8; attempt++) {
    const code = randomCode();
    // One try at a time: the next code is only needed if this one is taken.
    // oxlint-disable-next-line no-await-in-loop
    if (await env.ROOMS.getByName(code).create({ code, demo, pace, theme })) {
      return Response.json({ code } satisfies CreateRoomResponse, { status: 201 });
    }
  }
  return problem(503, "Could not find a free room code. Please try again.");
}

async function joinRoom(request: Request, env: Env, code: string): Promise<Response> {
  const body = await readJson(request);
  if (typeof body.token !== "string" || !TOKEN_PATTERN.test(body.token) || typeof body.name !== "string") {
    return problem(400, "A name and a valid token are required.");
  }
  const result: JoinResult = await env.ROOMS.getByName(code).join(body.token, body.name);
  const status = result.ok ? 200 : result.reason === "not-found" ? 404 : result.reason === "invalid" ? 400 : 409;
  return Response.json(result, { status });
}

export default {
  fetch(request, env): Response | Promise<Response> {
    const { pathname } = new URL(request.url);
    const parts = pathname.split("/").filter(Boolean);
    if (parts[0] !== "api" || parts[1] !== "rooms") return problem(404, "Not found.");

    if (parts.length === 2) {
      return request.method === "POST" ? createRoom(request, env) : problem(405, "Use POST to create a room.");
    }

    const code = (parts[2] ?? "").toUpperCase();
    if (!CODE_PATTERN.test(code)) {
      const reply: JoinResult = { ok: false, reason: "not-found", message: "That is not a room code." };
      return Response.json(reply, { status: 404 });
    }
    if (parts[3] === "join" && request.method === "POST") return joinRoom(request, env, code);
    if (parts[3] === "ws" && request.method === "GET") return env.ROOMS.getByName(code).fetch(request);
    return problem(404, "Not found.");
  },
} satisfies ExportedHandler<Env>;
