import { deckFor } from "../src/game/deck";
import { act, createRoom, currentTurn, join, setConnected, tick } from "../src/game/engine";
import { otherTeam, type Action, type Context, type Owner, type Room, type TeamId, type Theme } from "../src/game/types";

/** A small seeded generator so every test run deals the same pages. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Table {
  room: Room;
  now = 1_000;
  rng: () => number;

  constructor(seed = 1, options: { demo?: boolean; theme?: Theme } = {}) {
    this.rng = seeded(seed);
    this.room = createRoom("TEST", { theme: options.theme, demo: options.demo ?? false, pace: 1, now: this.now });
  }

  get ctx(): Context {
    return { now: this.now, rng: this.rng, deck: deckFor(this.room.theme) };
  }

  get game() {
    if (!this.room.game) throw new Error("No game in progress");
    return this.room.game;
  }

  get turn() {
    return currentTurn(this.game);
  }

  sit(...names: string[]): this {
    for (const name of names) {
      this.now += 10;
      this.room = join(this.room, { id: name.toLowerCase(), name }, this.ctx);
      this.room = setConnected(this.room, name.toLowerCase(), true, this.ctx);
    }
    return this;
  }

  do(playerId: string, action: Action): this {
    this.room = act(this.room, playerId, action, this.ctx);
    return this;
  }

  wait(ms: number): this {
    this.now += ms;
    this.room = tick(this.room, this.ctx);
    return this;
  }

  connect(playerId: string, connected: boolean): this {
    this.room = setConnected(this.room, playerId, connected, this.ctx);
    return this;
  }

  dreamer(team: TeamId): string {
    const id = this.game.dreamers[team];
    if (id === null) throw new Error(`Team ${team} has no Dreamer`);
    return id;
  }

  friends(team: TeamId): string[] {
    return this.room.players.filter((p) => p.team === team && p.id !== this.game.dreamers[team]).map((p) => p.id);
  }

  /** Ids of fragments still hidden that belong to the given owner. */
  hidden(owner: Owner): string[] {
    return this.game.page.filter((id) => this.game.key[id] === owner && !(id in this.game.revealed));
  }

  clue(word = "sea", count = 1): this {
    return this.do(this.dreamer(this.turn.team), { type: "clue", word, count });
  }

  /** Every Friend on the guessing team proposes the target, then the countdown runs out. */
  lockIn(target: string): this {
    for (const id of this.friends(this.turn.team)) this.do(id, { type: "propose", target });
    return this.wait(3000);
  }

  /** The guessing team gives a clue and locks in one fragment of the given owner. */
  guess(owner: Owner | "own" | "rival", count = 1): this {
    const team = this.turn.team;
    const resolved: Owner = owner === "own" ? team : owner === "rival" ? otherTeam(team) : owner;
    if (!this.turn.clue) this.clue("sea", count);
    const target = this.hidden(resolved)[0];
    if (target === undefined) throw new Error(`No hidden fragment left for ${resolved}`);
    return this.lockIn(target);
  }
}

/** Four players, two per team, with a game already started. */
export function startedTable(seed = 1): Table {
  const table = new Table(seed).sit("Ada", "Ben", "Cal", "Dee");
  return table.do("ada", { type: "start" });
}
