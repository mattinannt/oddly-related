import { describe, expect, it } from "vitest";
import { BOT_NAMES, WORD_BANK, nextBotStep } from "../src/game/bots";
import { FRAGMENTS } from "../src/game/deck";
import { act, currentTurn, friendsOf, join, setConnected, tick } from "../src/game/engine";
import { Table } from "./helpers";

function demoTable(seed: number): Table {
  const table = new Table(seed, { demo: true, theme: seed % 2 ? "classic" : "christmas" });
  const teams = ["sun", "sun", "moon", "moon", "moon"] as const;
  BOT_NAMES.forEach((name, i) => {
    table.room = join(table.room, { id: `bot-${i}`, name, bot: true, team: teams[i] }, table.ctx);
  });
  table.room = join(table.room, { id: "you", name: "You", team: "sun" }, table.ctx);
  table.room = setConnected(table.room, "you", true, table.ctx);
  return table.do("you", { type: "start" });
}

describe("the word bank", () => {
  it("knows every fragment in the deck", () => {
    for (const { id } of FRAGMENTS) expect(WORD_BANK[id]?.length, id).toBeGreaterThan(3);
  });

  it("holds only words a Dreamer could give as a clue", () => {
    for (const words of Object.values(WORD_BANK)) for (const word of words) expect(word).toMatch(/^[a-z]+$/);
  });
});

describe("a demo game", () => {
  it("keeps the person out of the Dreamer's seat", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const table = demoTable(seed);
      expect(table.game.dreamers.sun).not.toBe("you");
      expect(table.room.players.find((p) => p.id === table.game.dreamers.moon)?.bot).toBe(true);
    }
  });

  it("has the bot teammate follow the person's proposal", () => {
    const table = demoTable(2);
    // Let the bots play until it is the person's turn to guess.
    for (let i = 0; i < 200 && !(currentTurn(table.game).team === "sun" && currentTurn(table.game).clue); i++) {
      advance(table);
    }
    const target = table.hidden("sun")[0] ?? table.game.page.find((id) => !(id in table.game.revealed))!;
    table.do("you", { type: "propose", target });
    const step = nextBotStep(table.room, table.rng);
    expect(step?.action).toEqual({ type: "propose", target });
    table.room = act(table.room, step!.playerId, step!.action, table.ctx);
    expect(table.game.agreement?.target).toBe(target);
    table.do("you", { type: "propose", target: null });
    expect(nextBotStep(table.room, table.rng)?.action).toEqual({ type: "propose", target: null });
  });

  it("always reaches a winner", () => {
    for (let seed = 1; seed <= 40; seed++) {
      const table = demoTable(seed);
      for (let i = 0; i < 2000 && !table.game.winner; i++) {
        const turn = currentTurn(table.game);
        const guessing = friendsOf(table.room.players, table.game, turn.team).some((p) => p.id === "you");
        if (turn.clue && guessing && table.game.proposals.you === undefined) {
          // The person follows the key half of the time and guesses blindly otherwise.
          const pool = table.rng() < 0.5 ? table.hidden("sun") : table.game.page.filter((id) => !(id in table.game.revealed));
          table.do("you", { type: "propose", target: pool[0] ?? table.game.page.find((id) => !(id in table.game.revealed))! });
        }
        advance(table);
      }
      expect(table.game.winner, `seed ${seed}`).not.toBeNull();
    }
  });
});

/** Runs the next bot step, or lets time pass when the bots are waiting. */
function advance(table: Table): void {
  const step = nextBotStep(table.room, table.rng);
  if (step) table.room = act(table.room, step.playerId, step.action, table.ctx);
  else {
    table.now += 3000;
    table.room = tick(table.room, table.ctx);
  }
}
