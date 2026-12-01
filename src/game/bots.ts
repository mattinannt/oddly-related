import { pick } from "./deal";
import { currentTurn, friendsOf } from "./engine";
import { STOP, type Action, type Game, type Room, type TeamId } from "./types";

/**
 * The words a bot can connect to each fragment. Bot Dreamers pick their clues
 * from here, and bot Friends use it to work out what a clue points at.
 */
export const WORD_BANK: Record<string, readonly string[]> = {
  "whale-cloud": ["sea", "sky", "animal", "weather", "sleep", "giant", "whale"],
  "wave-book": ["sea", "paper", "water", "story", "storm", "wave"],
  "sailboat-cup": ["sea", "paper", "water", "kitchen", "voyage", "tea"],
  "pear-bulb": ["light", "food", "glow", "glass", "garden", "pear"],
  "flamingo-umbrella": ["rain", "animal", "weather", "bird", "fold", "pink"],
  "moon-spoon": ["night", "kitchen", "sky", "food", "glow", "sleep", "moon"],
  "rainbow-watering-can": ["rain", "garden", "water", "weather", "metal", "color"],
  "paper-fan-moth": ["paper", "animal", "night", "fold", "wing", "insect"],
  "candle-lighthouse": ["light", "sea", "night", "glow", "fire", "tower"],
  "clock-snail": ["time", "animal", "garden", "slow", "shell", "clock"],
  "sunflower-key": ["garden", "metal", "flower", "lock", "secret", "door"],
  "desert-hourglass": ["time", "glass", "sand", "heat", "dry", "cactus"],
};

export const BOT_NAMES = ["Juniper", "Marlow", "Odette", "Pip", "Wren"] as const;

/** How often a bot Friend guessing on its own picks something the clue does not point at. */
const MISTAKE_RATE = 0.2;

export interface BotStep {
  playerId: string;
  action: Action;
  /** How long the bot waits before acting, in milliseconds at normal pace. */
  delay: number;
}

const tagsOf = (fragmentId: string): readonly string[] => WORD_BANK[fragmentId] ?? [];

const hidden = (game: Game): string[] => game.page.filter((id) => !(id in game.revealed));

function chooseClue(game: Game, team: TeamId, rng: () => number): { word: string; count: number } {
  const mine = hidden(game).filter((id) => game.key[id] === team);
  const others = hidden(game).filter((id) => game.key[id] !== team);
  const used = new Set(game.turns.flatMap((t) => (t.team === team && t.clue ? [t.clue.word] : [])));

  let best: { word: string; count: number; score: number }[] = [];
  for (const word of new Set(mine.flatMap((id) => tagsOf(id)))) {
    const count = mine.filter((id) => tagsOf(id).includes(word)).length;
    const misleading = others.filter((id) => tagsOf(id).includes(word)).length;
    // A clue that also fits someone else's fragment costs more than it gains.
    const score = count * 2 - misleading * 3 - (used.has(word) ? 4 : 0);
    const top = best[0]?.score;
    if (top === undefined || score > top) best = [{ word, count, score }];
    else if (score === top) best.push({ word, count, score });
  }
  if (best.length === 0) {
    // A fragment the word bank does not know. Any clue keeps the game moving.
    return { word: "dream", count: 1 };
  }
  const { word, count } = pick(best, rng);
  return { word, count };
}

function chooseGuess(game: Game, rng: () => number): string {
  const turn = currentTurn(game);
  const clue = turn.clue;
  if (!clue) throw new Error("Bots only guess once there is a clue");
  // Bots do not use the bonus guess.
  if (turn.guesses.length >= clue.count) return STOP;
  const fitting = hidden(game).filter((id) => tagsOf(id).includes(clue.word.toLowerCase()));
  const rest = hidden(game).filter((id) => !fitting.includes(id));
  if (fitting.length === 0) return turn.guesses.length > 0 ? STOP : pick(hidden(game), rng);
  if (rest.length > 0 && rng() < MISTAKE_RATE) return pick(rest, rng);
  return pick(fitting, rng);
}

/**
 * The next thing a bot wants to do in this room, or null if the bots are
 * waiting. Bots follow a person on their team and only decide for themselves
 * when a team has no person guessing.
 */
export function nextBotStep(room: Room, rng: () => number): BotStep | null {
  const game = room.game;
  if (!game || game.winner) return null;
  const turn = currentTurn(game);

  if (!turn.clue) {
    const dreamer = room.players.find((p) => p.id === game.dreamers[turn.team]);
    if (dreamer?.bot !== true) return null;
    return { playerId: dreamer.id, action: { type: "clue", ...chooseClue(game, turn.team, rng) }, delay: 2600 };
  }

  if (game.agreement) return null;
  const friends = friendsOf(room.players, game, turn.team);
  const bots = friends.filter((p) => p.bot);
  const leader = friends.find((p) => !p.bot && p.connected);

  if (leader) {
    const lead = game.proposals[leader.id] ?? null;
    const follower = bots.find((p) => (game.proposals[p.id] ?? null) !== lead);
    return follower ? { playerId: follower.id, action: { type: "propose", target: lead }, delay: 700 } : null;
  }

  const target = bots.map((p) => game.proposals[p.id]).find((proposal) => proposal !== undefined);
  if (target === undefined) {
    const opener = bots[0];
    return opener
      ? { playerId: opener.id, action: { type: "propose", target: chooseGuess(game, rng) }, delay: 1800 }
      : null;
  }
  const follower = bots.find((p) => game.proposals[p.id] !== target);
  return follower ? { playerId: follower.id, action: { type: "propose", target }, delay: 1100 } : null;
}
