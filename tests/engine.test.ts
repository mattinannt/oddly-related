import { journal } from "../src/game/journal";
import { describe, expect, it } from "vitest";
import { deal, split } from "../src/game/deal";
import { deckFor } from "../src/game/deck";
import { join, nextDeadline, startBlocker, viewFor } from "../src/game/engine";
import { HOST_GRACE_MS, MAX_PLAYERS, RuleError, STOP, otherTeam } from "../src/game/types";
import { Table, seeded, startedTable } from "./helpers";

describe("the deal", () => {
  it("gives the starting team one more fragment than the other", () => {
    expect(split(12)).toEqual({ first: 5, second: 4, strays: 2 });
    expect(split(20)).toEqual({ first: 8, second: 7, strays: 4 });
  });

  it("puts every fragment of a twelve-fragment deck on the page once", () => {
    const { page, key, startingTeam } = deal(deckFor("classic").slice(0, 12), seeded(7));
    expect(new Set(page).size).toBe(12);
    const owners = Object.values(key);
    expect(owners.filter((o) => o === startingTeam)).toHaveLength(5);
    expect(owners.filter((o) => o === otherTeam(startingTeam))).toHaveLength(4);
    expect(owners.filter((o) => o === "stray")).toHaveLength(2);
    expect(owners.filter((o) => o === "nightmare")).toHaveLength(1);
  });
});

describe("the lobby", () => {
  it("balances teams as players join and makes the first player host", () => {
    const table = new Table().sit("Ada", "Ben", "Cal", "Dee", "Eve");
    const teams = table.room.players.map((p) => p.team);
    expect(teams.filter((t) => t === "sun")).toHaveLength(3);
    expect(teams.filter((t) => t === "moon")).toHaveLength(2);
    expect(table.room.hostId).toBe("ada");
  });

  it("tells two players with the same name apart", () => {
    const table = new Table().sit("Ada");
    table.room = join(table.room, { id: "second", name: "  ada " }, table.ctx);
    table.room = join(table.room, { id: "third", name: "Ada" }, table.ctx);
    expect(table.room.players.map((p) => p.name)).toEqual(["Ada", "ada 2", "Ada 3"]);
    expect(() => join(table.room, { id: "fourth", name: "   " }, table.ctx)).toThrow(/enter a name/);
  });

  it("refuses to start until each team has a Dreamer and a Friend", () => {
    const table = new Table().sit("Ada", "Ben", "Cal");
    expect(startBlocker(table.room)).toMatch(/Each team needs/);
    expect(() => table.do("ada", { type: "start" })).toThrow(RuleError);
  });

  it("only lets the host start or shuffle", () => {
    const table = new Table().sit("Ada", "Ben", "Cal", "Dee");
    expect(() => table.do("ben", { type: "start" })).toThrow(/Only the host/);
    expect(() => table.do("ben", { type: "shuffleTeams" })).toThrow(/Only the host/);
  });

  it("keeps teams balanced when the host shuffles", () => {
    const table = new Table(3).sit("Ada", "Ben", "Cal", "Dee", "Eve", "Fay").do("ada", { type: "shuffleTeams" });
    expect(table.room.players.filter((p) => p.team === "sun")).toHaveLength(3);
  });

  it("makes a volunteer the Dreamer", () => {
    const table = new Table().sit("Ada", "Ben", "Cal", "Dee");
    const cal = table.room.players.find((p) => p.id === "cal")!;
    table.do("cal", { type: "volunteer", on: true }).do("ada", { type: "start" });
    expect(table.game.dreamers[cal.team]).toBe("cal");
  });

  it("lets a player switch teams before the game but not during it", () => {
    const table = new Table().sit("Ada", "Ben", "Cal", "Dee", "Eve");
    const before = table.room.players.find((p) => p.id === "eve")!.team;
    table.do("eve", { type: "switchTeam" });
    expect(table.room.players.find((p) => p.id === "eve")!.team).toBe(otherTeam(before));
    table.do("ada", { type: "start" });
    expect(() => table.do("eve", { type: "switchTeam" })).toThrow(/lobby/);
  });

  it("stops taking players when the room is full", () => {
    const table = new Table();
    table.sit(...Array.from({ length: MAX_PLAYERS }, (_, i) => `P${i}`));
    expect(() => table.sit("Late")).toThrow(/full/);
  });
});

describe("what players see", () => {
  it("shows the key to Dreamers only", () => {
    const table = startedTable();
    const dreamer = table.dreamer("sun");
    const friend = table.friends("sun")[0]!;
    expect(viewFor(table.room, dreamer, 0).game!.key).toEqual(table.game.key);
    expect(viewFor(table.room, friend, 0).game!.key).toBeNull();
    expect(JSON.stringify(viewFor(table.room, friend, 0))).not.toContain('"stray"');
  });

  it("tells everyone how large each dream is", () => {
    const table = startedTable();
    const size = viewFor(table.room, table.friends("sun")[0]!, 0).game!.dreamSize;
    expect(size[table.game.startingTeam]).toBe(8);
    expect(size[otherTeam(table.game.startingTeam)]).toBe(7);
  });
});

describe("clues", () => {
  it("come from the Dreamer whose turn it is", () => {
    const table = startedTable();
    const team = table.turn.team;
    expect(() => table.do(table.friends(team)[0]!, { type: "clue", word: "sea", count: 1 })).toThrow(/Only the Dreamer/);
    expect(() => table.do(table.dreamer(otherTeam(team)), { type: "clue", word: "sea", count: 1 })).toThrow(
      /Only the Dreamer/,
    );
  });

  it("are one word with a count the team can still reach", () => {
    const table = startedTable();
    const dreamer = table.dreamer(table.turn.team);
    expect(() => table.do(dreamer, { type: "clue", word: "deep sea", count: 1 })).toThrow(/single word/);
    expect(() => table.do(dreamer, { type: "clue", word: "sea2", count: 1 })).toThrow(/single word/);
    expect(() => table.do(dreamer, { type: "clue", word: "sea", count: 0 })).toThrow(/between 1 and 8/);
    expect(() => table.do(dreamer, { type: "clue", word: "sea", count: 9 })).toThrow(/between 1 and 8/);
    table.do(dreamer, { type: "clue", word: " Sea-side ", count: 2 });
    expect(table.turn.clue).toEqual({ word: "Sea-side", count: 2 });
  });
});

/** Six players, so the guessing team has two Friends, with a clue already given. */
function withTwoFriends(): Table {
  const table = new Table(5).sit("Ada", "Ben", "Cal", "Dee", "Eve", "Fay").do("ada", { type: "start" });
  table.clue("sea", 2);
  return table;
}

describe("proposals and agreement", () => {

  it("needs a clue first and comes from Friends on the guessing team", () => {
    const table = startedTable();
    const team = table.turn.team;
    const target = table.game.page[0]!;
    expect(() => table.do(table.friends(team)[0]!, { type: "propose", target })).toThrow(/clue first/);
    table.clue();
    expect(() => table.do(table.dreamer(team), { type: "propose", target })).toThrow(/Only the Friends/);
    expect(() => table.do(table.friends(otherTeam(team))[0]!, { type: "propose", target })).toThrow(/Only the Friends/);
  });

  it("starts a countdown only when every Friend proposes the same fragment", () => {
    const table = withTwoFriends();
    const [one, two] = table.friends(table.turn.team) as [string, string];
    const [a, b] = table.game.page as [string, string];
    table.do(one, { type: "propose", target: a });
    expect(table.game.agreement).toBeNull();
    table.do(two, { type: "propose", target: b });
    expect(table.game.agreement).toBeNull();
    table.do(two, { type: "propose", target: a });
    expect(table.game.agreement).toEqual({ target: a, deadline: table.now + 3000 });
    expect(nextDeadline(table.room)).toBe(table.now + 3000);
  });

  it("cancels the countdown when someone moves their proposal", () => {
    const table = withTwoFriends();
    const [one, two] = table.friends(table.turn.team) as [string, string];
    const [a, b] = table.game.page as [string, string];
    table.do(one, { type: "propose", target: a }).do(two, { type: "propose", target: a });
    table.wait(2000).do(one, { type: "propose", target: b }).wait(2000);
    expect(table.game.revealed).toEqual({});
    table.do(one, { type: "propose", target: null });
    expect(table.game.proposals[one]).toBeUndefined();
  });

  it("locks in when the countdown runs out, and not before", () => {
    const table = withTwoFriends();
    const target = table.hidden(table.turn.team)[0]!;
    for (const id of table.friends(table.turn.team)) table.do(id, { type: "propose", target });
    table.wait(2999);
    expect(table.game.revealed).toEqual({});
    table.wait(1);
    expect(table.game.revealed).toEqual({ [target]: table.game.key[target] });
    expect(table.game.proposals).toEqual({});
  });

  it("ignores a Friend who is disconnected", () => {
    const table = withTwoFriends();
    const [one, two] = table.friends(table.turn.team) as [string, string];
    const target = table.game.page[0]!;
    table.do(one, { type: "propose", target });
    expect(table.game.agreement).toBeNull();
    table.connect(two, false);
    expect(table.game.agreement?.target).toBe(target);
    table.connect(two, true);
    expect(table.game.agreement).toBeNull();
  });
});

describe("guessing", () => {
  it("allows one guess more than the count, then passes the turn", () => {
    const table = startedTable();
    const team = table.game.startingTeam;
    table.clue("sea", 2);
    table.guess("own").guess("own");
    expect(table.turn.team).toBe(team);
    table.guess("own");
    expect(table.game.turns[0]!.ended).toBe("limit");
    expect(table.turn.team).toBe(otherTeam(team));
  });

  it("ends the turn on a stray", () => {
    const table = startedTable();
    const team = table.turn.team;
    table.guess("stray", 3);
    expect(table.game.turns[0]!.ended).toBe("stray");
    expect(table.turn.team).toBe(otherTeam(team));
  });

  it("ends the turn on a rival fragment and hands it to the rival team", () => {
    const table = startedTable();
    const team = table.turn.team;
    table.guess("rival", 3);
    expect(table.game.turns[0]!.ended).toBe("rival");
    expect(journal(table.game, otherTeam(team))).toEqual([
      { kind: "gift", turn: 0, from: team, fragments: [table.game.turns[0]!.guesses[0]!.fragmentId] },
    ]);
  });

  it("lets Friends stop by agreement, but only after a guess", () => {
    const table = startedTable();
    const team = table.turn.team;
    const friend = table.friends(team)[0]!;
    table.clue("sea", 3);
    expect(() => table.do(friend, { type: "propose", target: STOP })).toThrow(/at least one guess/);
    table.guess("own").lockIn(STOP);
    expect(table.game.turns[0]!.ended).toBe("stop");
    expect(table.turn.team).toBe(otherTeam(team));
  });

  it("refuses a proposal on a fragment that is already recovered", () => {
    const table = startedTable();
    table.guess("own", 2);
    const taken = table.game.turns[0]!.guesses[0]!.fragmentId;
    expect(() => table.do(table.friends(table.turn.team)[0]!, { type: "propose", target: taken })).toThrow(
      /already recovered/,
    );
  });
});

describe("winning", () => {
  it("goes to the first team to recover its whole dream", () => {
    const table = startedTable();
    const team = table.game.startingTeam;
    table.clue("sea", 6);
    table.guess("own").guess("own").guess("own");
    table.guess("own").guess("own").guess("own").guess("own");
    table.guess("stray", 1);
    table.guess("own", 1);
    expect(table.game.winner).toBe(team);
    expect(table.turn.ended).toBe("win");
    expect(viewFor(table.room, table.friends(otherTeam(team))[0]!, 0).game!.key).toEqual(table.game.key);
  });

  it("goes to the rival team when a guess completes their dream", () => {
    const table = startedTable();
    const second = otherTeam(table.game.startingTeam);
    // The starting team keeps handing over rival fragments; the second team also recovers one per turn.
    table.guess("rival").guess("own").lockIn(STOP);
    table.guess("rival").guess("own").lockIn(STOP);
    table.guess("rival").guess("own").lockIn(STOP);
    table.guess("rival", 1);
    expect(table.game.winner).toBe(second);
  });

  it("rotates the Dreamers when the host plays again", () => {
    const table = startedTable();
    const first = { sun: table.dreamer("sun"), moon: table.dreamer("moon") };
    table.guess("nightmare");
    expect(() => table.do("ben", { type: "playAgain" })).toThrow(/Only the host/);
    table.do("ada", { type: "playAgain" });
    expect(table.room.game).toBeNull();
    expect(table.room.volunteers.sun).not.toBe(first.sun);
    expect(table.room.volunteers.moon).not.toBe(first.moon);
    table.do("ada", { type: "start" });
    expect(table.game.number).toBe(2);
    expect(table.dreamer("sun")).not.toBe(first.sun);
  });
});

describe("people coming and going", () => {
  it("seats a late joiner as a Friend on the smaller team", () => {
    const table = new Table().sit("Ada", "Ben", "Cal", "Dee", "Eve").do("ada", { type: "start" });
    table.sit("Fay");
    const fay = table.room.players.find((p) => p.id === "fay")!;
    expect(fay.team).toBe("moon");
    expect(table.game.dreamers.moon).not.toBe("fay");
  });

  it("passes the host role on when the host stays away", () => {
    const table = startedTable();
    table.connect("ada", false).wait(HOST_GRACE_MS - 1);
    expect(table.room.hostId).toBe("ada");
    table.wait(1);
    expect(table.room.hostId).toBe("ben");
    expect(nextDeadline(table.room)).toBeNull();
  });

  it("keeps the host role when the host comes back in time", () => {
    const table = startedTable();
    table.connect("ada", false).wait(5_000).connect("ada", true).wait(HOST_GRACE_MS);
    expect(table.room.hostId).toBe("ada");
  });

  it("lets the host hand a missing Dreamer's role to a teammate", () => {
    const table = startedTable();
    const team = table.room.players.find((p) => p.id !== "ada" && table.game.dreamers[p.team] === p.id)!.team;
    const dreamer = table.dreamer(team);
    const friend = table.friends(team)[0]!;
    expect(() => table.do("ada", { type: "assignDreamer", playerId: friend })).toThrow(/still here/);
    table.connect(dreamer, false).do("ada", { type: "assignDreamer", playerId: friend });
    expect(table.game.dreamers[team]).toBe(friend);
    expect(viewFor(table.room, friend, 0).game!.key).not.toBeNull();
  });

  it("removes a player and everything they held", () => {
    const table = startedTable();
    const team = table.turn.team;
    const friend = table.friends(team)[0]!;
    table.clue("sea", 1).do(friend, { type: "propose", target: table.game.page[0]! });
    const remover = friend === "ada" ? friend : "ada";
    if (remover === friend) table.do(friend, { type: "leave" });
    else table.do("ada", { type: "remove", playerId: friend });
    expect(table.room.players.find((p) => p.id === friend)).toBeUndefined();
    expect(table.game.proposals).toEqual({});
    expect(table.game.agreement).toBeNull();
  });

  it("passes the host role on when the host leaves", () => {
    const table = new Table().sit("Ada", "Ben", "Cal", "Dee").do("ada", { type: "leave" });
    expect(table.room.hostId).toBe("ben");
  });
});

describe("the journal", () => {
  it("lists a team's clues in order with the fragments recovered under each", () => {
    const table = startedTable();
    const team = table.game.startingTeam;
    table.clue("sea", 2);
    table.guess("own").guess("stray");
    table.guess("stray", 1);
    table.clue("night", 1);
    table.guess("own");
    const entries = journal(table.game, team);
    expect(entries.map((e) => (e.kind === "clue" ? e.clue?.word : "gift"))).toEqual(["sea", "night"]);
    expect(entries[0]!.fragments).toHaveLength(1);
    expect(entries[1]!.fragments).toHaveLength(1);
  });
});

describe("the Nightmare and rematches", () => {
  it("only loses on lock-in, opens the key, and never goes into either journal", () => {
    const table = startedTable().clue("forest", 3);
    const team = table.turn.team;
    const friend = table.friends(team)[0]!;
    const target = table.hidden("nightmare")[0]!;
    expect(table.hidden("nightmare")).toHaveLength(1);
    expect(JSON.stringify(viewFor(table.room, friend, 0))).not.toContain('"nightmare"');
    table.do(friend, { type: "propose", target }).wait(2999);
    expect(table.game.winner).toBeNull();
    table.do(friend, { type: "propose", target: null }).wait(3000);
    expect(table.game.winner).toBeNull();
    table.guess("own").guess("nightmare");
    expect(table.game.winner).toBe(otherTeam(team));
    expect(table.game.turns).toHaveLength(1);
    expect(table.turn.ended).toBe("nightmare");
    expect(table.game.agreement).toBeNull();
    expect(viewFor(table.room, friend, 0).game!.key).toEqual(table.game.key);
    expect(journal(table.game, team)[0]?.fragments).toHaveLength(1);
    expect(journal(table.game, otherTeam(team))).toHaveLength(0);
    expect(() => table.do(friend, { type: "propose", target: null })).toThrow(/no game in progress/);
  });

  it.each(["classic", "christmas"] as const)("cycles through the %s deck without consecutive repeats", (theme) => {
    const table = new Table(13, { theme }).sit("Ada", "Ben", "Cal", "Dee");
    const deck = deckFor(theme);
    expect(new Set(deck).size).toBeGreaterThanOrEqual(48);
    const seen = new Set<string>();
    let previous: string[] = [];
    for (let i = 0; i < 6; i++) {
      table.do("ada", { type: "start" });
      expect(viewFor(table.room, "ben", 0).theme).toBe(theme);
      expect(new Set(table.game.page).size).toBe(20);
      for (const id of table.game.page) {
        expect(deck).toContain(id);
        expect(previous).not.toContain(id);
      }
      for (const id of table.game.page) seen.add(id);
      expect(seen.size).toBe(Math.min(deck.length, (i + 1) * 20));
      expect(table.hidden("nightmare")).toHaveLength(1);
      expect(table.hidden("stray")).toHaveLength(4);
      previous = table.game.page;
      table.guess("nightmare").do("ada", { type: "playAgain" });
    }
  });
});
