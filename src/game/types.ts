export type Theme = "classic" | "christmas";
export type TeamId = "sun" | "moon";

/** The mark on a fragment in the key. */
export type Owner = TeamId | "stray" | "nightmare";

export const TEAMS: readonly TeamId[] = ["sun", "moon"];

export const otherTeam = (team: TeamId): TeamId => (team === "sun" ? "moon" : "sun");

/** A proposal that points at this value means "we stop here" instead of a fragment. */
export const STOP = "@stop";

export const MAX_PLAYERS = 16;
export const MIN_TEAM_SIZE = 2;
export const MAX_NAME_LENGTH = 20;
export const MAX_CLUE_LENGTH = 24;
/** How long the Friends' agreement has to hold before it locks in. */
export const AGREEMENT_MS = 3000;
/** How long a disconnected host keeps the role before it passes on. */
export const HOST_GRACE_MS = 20_000;

export interface Player {
  id: string;
  name: string;
  team: TeamId;
  bot: boolean;
  connected: boolean;
  joinedAt: number;
  /** Number of the last game this player was the Dreamer in, or 0 if never. */
  lastDreamed: number;
}

export interface Clue {
  word: string;
  count: number;
}

export interface Guess {
  fragmentId: string;
  owner: Owner;
}

export type TurnEnd = "limit" | "stop" | "stray" | "rival" | "nightmare" | "win";

export interface Turn {
  team: TeamId;
  clue: Clue | null;
  guesses: Guess[];
  ended: TurnEnd | null;
}

export interface Agreement {
  /** A fragment id, or STOP. */
  target: string;
  /** Server time at which the agreement locks in. */
  deadline: number;
}

export interface Game {
  number: number;
  /** Fragment ids in reading order. Stable for the whole game. */
  page: string[];
  key: Record<string, Owner>;
  /** Fragments that have been locked in, with their owner. */
  revealed: Record<string, Owner>;
  startingTeam: TeamId;
  dreamers: Record<TeamId, string | null>;
  /** Every turn so far. The last one is the current turn. */
  turns: Turn[];
  /** Player id to a fragment id or STOP. */
  proposals: Record<string, string>;
  agreement: Agreement | null;
  winner: TeamId | null;
}

export interface Room {
  code: string;
  theme: Theme;
  demo: boolean;
  /** Multiplier on bot delays and the agreement countdown. 1 is normal speed. */
  pace: number;
  hostId: string | null;
  hostAwaySince: number | null;
  players: Player[];
  /** Who has asked to be the Dreamer in the next game. */
  volunteers: Record<TeamId, string | null>;
  /** Null while the room is in the lobby. */
  game: Game | null;
  gamesPlayed: number;
  /** Most recent game each fragment appeared in. Private to the room. */
  lastDealt?: Record<string, number>;
  createdAt: number;
}

export type Action =
  | { type: "switchTeam" }
  | { type: "volunteer"; on: boolean }
  | { type: "shuffleTeams" }
  | { type: "start" }
  | { type: "clue"; word: string; count: number }
  | { type: "propose"; target: string | null }
  | { type: "assignDreamer"; playerId: string }
  | { type: "remove"; playerId: string }
  | { type: "leave" }
  | { type: "playAgain" };

export interface Context {
  now: number;
  /** Returns a number in [0, 1). */
  rng: () => number;
  /** Ids of all fragments in the deck. */
  deck: readonly string[];
}

/** A move the rules do not allow. The message is safe to show to the player. */
export class RuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RuleError";
  }
}

/** What one player is allowed to know about the room. */
export interface RoomView {
  code: string;
  theme: Theme;
  demo: boolean;
  youId: string;
  hostId: string | null;
  players: Player[];
  volunteers: Record<TeamId, string | null>;
  game: GameView | null;
  /** Server time when this view was made, so clients can line up countdowns. */
  now: number;
  /** Length of the agreement countdown in this room, in milliseconds. */
  agreementMs: number;
}

export interface GameView extends Omit<Game, "key"> {
  /** The full key for Dreamers and for everyone once the game is over. Otherwise null. */
  key: Record<string, Owner> | null;
  /** How many fragments each dream holds. */
  dreamSize: Record<TeamId, number>;
}
