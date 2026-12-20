import type { Owner, TeamId } from "./types";

export function shuffled<T>(items: readonly T[], rng: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const a = out[i];
    const b = out[j];
    if (a !== undefined && b !== undefined) [out[i], out[j]] = [b, a];
  }
  return out;
}

export function pick<T>(items: readonly T[], rng: () => number): T {
  const item = items[Math.floor(rng() * items.length)];
  if (item === undefined) throw new Error("Cannot pick from an empty list");
  return item;
}

/** How many fragments go on the page for a deck of the given size. */
export function pageSizeFor(deckSize: number): number {
  return deckSize >= 20 ? 20 : Math.min(deckSize, 12);
}

/**
 * How a page is split. The starting team gets one more fragment than the other,
 * which offsets the advantage of going first. One fragment is the Nightmare.
 */
export function split(pageSize: number): { first: number; second: number; strays: number } {
  const first = Math.round(pageSize * 0.4);
  const second = first - 1;
  return { first, second, strays: pageSize - first - second - 1 };
}

export interface Deal {
  page: string[];
  key: Record<string, Owner>;
  startingTeam: TeamId;
}

export function deal(deck: readonly string[], rng: () => number, lastDealt: Record<string, number> = {}): Deal {
  const size = pageSizeFor(deck.length);
  if (size < 6) throw new Error("The deck is too small to deal a page");
  // Randomize ties, draw the least recently seen, then mix older and new fragments on the page.
  const pool = shuffled(deck, rng).toSorted((a, b) => (lastDealt[a] ?? 0) - (lastDealt[b] ?? 0));
  const page = shuffled(pool.slice(0, size), rng);
  const startingTeam: TeamId = rng() < 0.5 ? "sun" : "moon";
  const secondTeam: TeamId = startingTeam === "sun" ? "moon" : "sun";
  const { first, second } = split(size);

  const key: Record<string, Owner> = {};
  shuffled(page, rng).forEach((id, i) => {
    key[id] = i < first ? startingTeam : i < first + second ? secondTeam : i === size - 1 ? "nightmare" : "stray";
  });
  return { page, key, startingTeam };
}
