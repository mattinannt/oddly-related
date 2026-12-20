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
  "mushroom-house": ["forest", "garden", "home", "mushroom", "door", "light"],
  "fox-moon": ["forest", "sleep", "animal", "moon", "night", "sky"],
  "pine-boot": ["forest", "tree", "shoe", "leather", "travel", "mountain"],
  "jelly-umbrella": ["sea", "rain", "weather", "animal", "pink", "water"],
  "violin-wings": ["wing", "insect", "music", "string", "wood", "flight"],
  "island-turtle": ["sea", "animal", "mountain", "forest", "shell", "water"],
  "galaxy-bottle": ["space", "glass", "night", "star", "magic", "sky"],
  "rose-trumpet": ["garden", "flower", "music", "metal", "brass", "pink"],
  "orange-balloon": ["fruit", "food", "orange", "sky", "flight", "travel"],
  "letter-bird": ["paper", "bird", "letter", "wing", "flight", "secret"],
  "wave-crown": ["sea", "water", "royal", "gold", "wave", "metal"],
  "eye-camera": ["eye", "photo", "glass", "sight", "travel", "memory"],
  "flying-fish": ["sea", "animal", "wing", "insect", "flight", "water"],
  "zip-banana": ["fruit", "food", "zipper", "peel", "clothes", "yellow"],
  "volcano-cone": ["mountain", "heat", "fire", "sweet", "food", "ice"],
  "piano-shell": ["sea", "music", "key", "pink", "shell", "beach"],
  "frog-king": ["animal", "garden", "water", "royal", "gold", "story"],
  "circus-top": ["toy", "circus", "spin", "flag", "stripe", "tent"],
  "star-cat": ["animal", "sleep", "night", "star", "space", "sky"],
  "brain-tree": ["forest", "tree", "memory", "mind", "garden", "leaf"],
  "peacock-pen": ["bird", "feather", "ink", "letter", "story", "writing"],
  "rocket-pencil": ["fire", "flight", "space", "writing", "school", "sky"],
  "donut-planet": ["space", "sky", "sweet", "food", "ring", "pink"],
  "suitcase-croc": ["animal", "travel", "leather", "teeth", "bag", "green"],
  "berry-heart": ["fruit", "food", "love", "garden", "arrow", "red"],
  "banana-phone": ["fruit", "food", "call", "sound", "yellow", "ring"],
  "window-bee": ["insect", "wing", "glass", "garden", "honey", "flight"],
  "watch-compass": ["metal", "time", "direction", "travel", "gold", "compass"],
  "brush-parrot": ["bird", "color", "paint", "feather", "art", "wing"],
  "dice-bug": ["insect", "garden", "luck", "game", "spot", "red"],
  "helmet-fish": ["sea", "water", "metal", "glass", "fish", "gold"],
  "slipper-swan": ["bird", "water", "dance", "shoe", "feather", "lake"],
  "web-guitar": ["music", "string", "web", "spider", "sound", "blue"],
  "cloud-castle": ["sky", "weather", "royal", "story", "tower", "home"],
  "hose-snake": ["water", "garden", "animal", "snake", "coil", "rain"],
  "apple-stairs": ["fruit", "food", "secret", "door", "garden", "home"],
  "mitten-cabin": ["forest", "tree", "wool", "hand", "home", "warm"],
  "cookie-train": ["travel", "sweet", "cookie", "candy", "steam", "toy", "train"],
  "owl-book": ["bird", "wing", "paper", "story", "night", "reading"],
  "globe-boat": ["sea", "glass", "travel", "water", "boat", "gold"],
  "wing-bell": ["gold", "music", "wing", "sound", "angel", "ribbon"],
  "santa-fox": ["forest", "sleep", "hat", "animal", "red", "warm"],
  "wreath-clock": ["time", "forest", "bow", "tree", "circle", "door"],
  "candy-clef": ["music", "sweet", "candy", "stripe", "sound", "holly"],
  "cocoa-snowman": ["drink", "sweet", "carrot", "warm", "kitchen", "chocolate"],
  "gift-whale": ["sea", "gift", "water", "ribbon", "animal", "blue"],
  "moon-skate": ["night", "shoe", "ice", "moon", "sport", "gold"],
  "pine-teapot": ["forest", "tree", "kitchen", "drink", "star", "tea"],
  "banana-stocking": ["fruit", "sock", "wool", "yellow", "gift", "food"],
  "cookie-wings": ["wing", "sweet", "cookie", "flight", "insect", "food"],
  "candle-deer": ["animal", "light", "forest", "antler", "fire", "warm"],
  "house-lantern": ["home", "light", "glass", "fire", "house", "warm"],
  "drum-soldier": ["toy", "music", "drum", "sound", "wood", "uniform"],
  "bunny-cane": ["animal", "candy", "ear", "sweet", "stripe", "forest"],
  "cake-tree": ["tree", "sweet", "cake", "food", "star", "forest"],
  "light-snail": ["light", "animal", "circle", "spiral", "slow", "glow"],
  "ice-bear": ["animal", "bear", "ice", "sea", "scarf", "mountain"],
  "holly-horn": ["music", "gold", "holly", "sound", "berry", "leaf"],
  "quill-sled": ["bird", "feather", "travel", "snow", "writing", "blue"],
  "moon-bauble": ["glass", "night", "moon", "star", "sky", "circle"],
  "poppy-gift": ["flower", "gift", "ribbon", "garden", "red", "box"],
  "piano-penguin": ["bird", "music", "ice", "piano", "sound", "key"],
  "kiwi-ears": ["fruit", "ear", "food", "wool", "green", "warm"],
  "cone-mouse": ["animal", "forest", "tree", "mouse", "wood", "tail"],
  "candy-horse": ["animal", "toy", "candy", "wood", "stripe", "ride"],
  "flake-eye": ["eye", "ice", "glass", "sight", "snow", "blue"],
  "shell-star": ["sea", "star", "gold", "tree", "shell", "water"],
  "pine-mail": ["letter", "tree", "paper", "gift", "red", "post"],
  "swan-bells": ["bird", "bell", "sound", "water", "wing", "ribbon"],
  "planet-hat": ["hat", "wool", "planet", "space", "sky", "warm"],
  "star-train": ["travel", "star", "steam", "sky", "night", "train"],
  "mountain-cone": ["mountain", "ice", "food", "sweet", "snow", "forest"],
  "cracker-firework": ["fire", "light", "sound", "ribbon", "party", "gift"],
  "igloo-fire": ["home", "ice", "smoke", "fire", "warm", "snow"],
  "crown-bear": ["bear", "ice", "toy", "royal", "blue", "animal"],
  "flower-cardinal": ["bird", "flower", "wing", "red", "garden", "leaf"],
  "roll-cat": ["sweet", "animal", "sleep", "spiral", "warm", "food"],
  "holly-compass": ["travel", "gold", "circle", "holly", "direction", "snow"],
  "shark-board": ["sea", "sport", "snow", "ride", "blue", "ice"],
  "antler-scissors": ["antler", "metal", "cut", "gold", "ribbon", "deer"],
  "wing-sleigh": ["travel", "wing", "flight", "insect", "ride", "blue"],
  "plum-dancer": ["fruit", "dance", "shoe", "food", "pink", "skirt"],
  "cookie-tower": ["sea", "light", "cookie", "sweet", "house", "tower"],
  "snake-scarf": ["animal", "wool", "scarf", "stripe", "warm", "green"],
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
