import { describe, expect, it } from "vitest";
import { parseAction, parseClientMessage } from "../src/game/protocol";

describe("messages from a browser", () => {
  it("accepts well-formed actions and drops extra fields", () => {
    expect(parseAction({ type: "clue", word: "sea", count: 2, extra: true })).toEqual({ type: "clue", word: "sea", count: 2 });
    expect(parseAction({ type: "propose", target: null })).toEqual({ type: "propose", target: null });
    expect(parseAction({ type: "start" })).toEqual({ type: "start" });
  });

  it("rejects actions with missing or mistyped fields", () => {
    expect(parseAction({ type: "clue", word: "sea", count: "2" })).toBeNull();
    expect(parseAction({ type: "propose", target: { id: "x" } })).toBeNull();
    expect(parseAction({ type: "remove" })).toBeNull();
    expect(parseAction({ type: "unknown" })).toBeNull();
    expect(parseAction("start")).toBeNull();
  });

  it("rejects anything that is not an action message", () => {
    expect(parseClientMessage("not json")).toBeNull();
    expect(parseClientMessage('{"type":"state"}')).toBeNull();
    expect(parseClientMessage('{"type":"action","action":{"type":"leave"}}')).toEqual({
      type: "action",
      action: { type: "leave" },
    });
  });
});
