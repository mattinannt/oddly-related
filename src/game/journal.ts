import type { Clue, Game, TeamId } from "./types";

export type JournalEntry =
  /** One of the team's own clues, with the fragments recovered under it. */
  | { kind: "clue"; turn: number; clue: Clue | null; fragments: string[] }
  /** Fragments the other team handed over by mistake. */
  | { kind: "gift"; turn: number; from: TeamId; fragments: string[] };

export function journal(game: Pick<Game, "turns">, team: TeamId): JournalEntry[] {
  const entries: JournalEntry[] = [];
  game.turns.forEach((turn, index) => {
    const fragments = turn.guesses.filter((g) => g.owner === team).map((g) => g.fragmentId);
    if (turn.team === team) {
      if (turn.clue) entries.push({ kind: "clue", turn: index, clue: turn.clue, fragments });
    } else if (fragments.length > 0) {
      entries.push({ kind: "gift", turn: index, from: turn.team, fragments });
    }
  });
  return entries;
}
