import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FRAGMENTS, deckFor } from "../src/game/deck";

describe("fragment artwork", () => {
  it("uses a unique id and WebP for each picture, with a description and a theme", () => {
    const ids = [...deckFor("classic"), ...deckFor("christmas")];
    expect(new Set(ids).size).toBe(FRAGMENTS.length);
    for (const fragment of FRAGMENTS) {
      expect(fragment.src).toBe(`fragments/${fragment.id}.webp`);
      expect(existsSync(`public/${fragment.src}`), fragment.id).toBe(true);
      expect(fragment.description.trim()).not.toBe("");
      expect(fragment.width).toBe(fragment.height);
    }
  });
});
