import { deal, pick, shuffled } from "./deal";
import {
  AGREEMENT_MS,
  HOST_GRACE_MS,
  MAX_CLUE_LENGTH,
  MAX_NAME_LENGTH,
  MAX_PLAYERS,
  MIN_TEAM_SIZE,
  RuleError,
  STOP,
  TEAMS,
  otherTeam,
  type Action,
  type Clue,
  type Context,
  type Game,
  type GameView,
  type Player,
  type Room,
  type RoomView,
  type TeamId,
  type Turn,
  type TurnEnd,
} from "./types";

// ---------------------------------------------------------------------------
// Reading a room
// ---------------------------------------------------------------------------

export function createRoom(code: string, options: { demo: boolean; pace: number; now: number }): Room {
  return {
    code,
    demo: options.demo,
    pace: options.pace,
    hostId: null,
    hostAwaySince: null,
    players: [],
    volunteers: { sun: null, moon: null },
    game: null,
    gamesPlayed: 0,
    createdAt: options.now,
  };
}

export function currentTurn(game: Pick<Game, "turns">): Turn {
  const turn = game.turns.at(-1);
  if (!turn) throw new Error("A game always has a current turn");
  return turn;
}

export function teamPlayers(room: Pick<Room, "players">, team: TeamId): Player[] {
  return room.players.filter((p) => p.team === team);
}

/** The players on a team who guess: everyone but the Dreamer. */
export function friendsOf(players: readonly Player[], game: Pick<Game, "dreamers">, team: TeamId): Player[] {
  return players.filter((p) => p.team === team && p.id !== game.dreamers[team]);
}

export function guessesLeft(turn: Turn): number {
  return turn.clue ? turn.clue.count + 1 - turn.guesses.length : 0;
}

/** How many fragments of a team's dream are already in its journal. */
export function recoveredCount(game: Pick<Game, "revealed">, team: TeamId): number {
  return Object.values(game.revealed).filter((owner) => owner === team).length;
}

function dreamSize(game: Game, team: TeamId): number {
  return Object.values(game.key).filter((owner) => owner === team).length;
}

/** Why the game cannot start yet, or null if it can. */
export function startBlocker(room: Pick<Room, "players">): string | null {
  for (const team of TEAMS) {
    if (teamPlayers(room, team).length < MIN_TEAM_SIZE) {
      return "Each team needs a Dreamer and at least one Friend.";
    }
  }
  return null;
}

/** The earliest moment at which `tick` has something to do, or null. */
export function nextDeadline(room: Room): number | null {
  const deadlines: number[] = [];
  if (room.game?.agreement) deadlines.push(room.game.agreement.deadline);
  if (room.hostAwaySince !== null && nextHost(room, room.hostId) !== null) {
    deadlines.push(room.hostAwaySince + HOST_GRACE_MS);
  }
  return deadlines.length > 0 ? Math.min(...deadlines) : null;
}

// ---------------------------------------------------------------------------
// Joining, leaving, connecting
// ---------------------------------------------------------------------------

function cleanName(raw: string, taken: readonly string[]): string {
  const name = raw.replaceAll(/\s+/gu, " ").trim().slice(0, MAX_NAME_LENGTH).trim();
  if (!name) throw new RuleError("Please enter a name.");
  const used = new Set(taken.map((n) => n.toLowerCase()));
  if (!used.has(name.toLowerCase())) return name;
  for (let n = 2; ; n++) {
    const candidate = `${name} ${n}`;
    if (!used.has(candidate.toLowerCase())) return candidate;
  }
}

function smallerTeam(room: Room): TeamId {
  return teamPlayers(room, "moon").length < teamPlayers(room, "sun").length ? "moon" : "sun";
}

export function join(
  room: Room,
  input: { id: string; name: string; bot?: boolean; team?: TeamId },
  ctx: Pick<Context, "now">,
): Room {
  const draft = structuredClone(room);
  if (draft.players.length >= MAX_PLAYERS) throw new RuleError("This room is full.");
  const player: Player = {
    id: input.id,
    name: cleanName(
      input.name,
      draft.players.map((p) => p.name),
    ),
    team: input.team ?? smallerTeam(draft),
    bot: input.bot ?? false,
    connected: input.bot ?? false,
    joinedAt: ctx.now,
    lastDreamed: 0,
  };
  draft.players.push(player);
  if (draft.hostId === null && !player.bot) draft.hostId = player.id;
  settle(draft, ctx.now);
  return draft;
}

export function setConnected(room: Room, playerId: string, connected: boolean, ctx: Pick<Context, "now">): Room {
  const draft = structuredClone(room);
  const player = draft.players.find((p) => p.id === playerId);
  if (!player) return room;
  player.connected = connected;
  if (draft.hostId === playerId) draft.hostAwaySince = connected ? null : ctx.now;
  if (draft.hostId === null && connected && !player.bot) draft.hostId = playerId;
  settle(draft, ctx.now);
  return draft;
}

/** The player who takes over as host: the connected human who has been here longest. */
function nextHost(room: Room, excludeId: string | null): string | null {
  const candidates = room.players
    .filter((p) => !p.bot && p.connected && p.id !== excludeId)
    .toSorted((a, b) => a.joinedAt - b.joinedAt);
  return candidates[0]?.id ?? null;
}

function removePlayer(draft: Room, playerId: string): void {
  const player = draft.players.find((p) => p.id === playerId);
  if (!player) return;
  draft.players = draft.players.filter((p) => p.id !== playerId);
  for (const team of TEAMS) {
    if (draft.volunteers[team] === playerId) draft.volunteers[team] = null;
    if (draft.game?.dreamers[team] === playerId) draft.game.dreamers[team] = null;
  }
  if (draft.game) delete draft.game.proposals[playerId];
  if (draft.hostId === playerId) {
    draft.hostId = nextHost(draft, playerId) ?? draft.players.find((p) => !p.bot)?.id ?? null;
    draft.hostAwaySince = null;
  }
}

// ---------------------------------------------------------------------------
// Player actions
// ---------------------------------------------------------------------------

export function act(room: Room, playerId: string, action: Action, ctx: Context): Room {
  const draft = structuredClone(room);
  const me = draft.players.find((p) => p.id === playerId);
  if (!me) throw new RuleError("You are not in this room.");
  const game = draft.game;
  const requireHost = () => {
    if (draft.hostId !== me.id) throw new RuleError("Only the host can do that.");
  };
  const requireLobby = () => {
    if (game) throw new RuleError("That is only possible in the lobby.");
  };

  switch (action.type) {
    case "switchTeam": {
      requireLobby();
      if (draft.volunteers[me.team] === me.id) draft.volunteers[me.team] = null;
      me.team = otherTeam(me.team);
      break;
    }
    case "volunteer": {
      requireLobby();
      if (action.on) draft.volunteers[me.team] = me.id;
      else if (draft.volunteers[me.team] === me.id) draft.volunteers[me.team] = null;
      break;
    }
    case "shuffleTeams": {
      requireHost();
      requireLobby();
      const order = shuffled(draft.players, ctx.rng);
      const sunFirst = ctx.rng() < 0.5;
      order.forEach((p, i) => {
        p.team = (i % 2 === 0) === sunFirst ? "sun" : "moon";
      });
      draft.volunteers = { sun: null, moon: null };
      break;
    }
    case "start": {
      requireHost();
      requireLobby();
      startGame(draft, ctx);
      break;
    }
    case "clue": {
      if (!game || game.winner) throw new RuleError("There is no game in progress.");
      const turn = currentTurn(game);
      if (turn.team !== me.team || game.dreamers[me.team] !== me.id) {
        throw new RuleError("Only the Dreamer whose turn it is can give a clue.");
      }
      if (turn.clue) throw new RuleError("This turn already has a clue.");
      turn.clue = checkClue(game, me.team, action.word, action.count);
      break;
    }
    case "propose": {
      if (!game || game.winner) throw new RuleError("There is no game in progress.");
      const turn = currentTurn(game);
      if (turn.team !== me.team || game.dreamers[me.team] === me.id) {
        throw new RuleError("Only the Friends on the guessing team can propose.");
      }
      if (!turn.clue) throw new RuleError("Wait for the clue first.");
      if (action.target === null) {
        delete game.proposals[me.id];
      } else if (action.target === STOP) {
        if (turn.guesses.length === 0) throw new RuleError("Make at least one guess before you stop.");
        game.proposals[me.id] = STOP;
      } else {
        if (!game.page.includes(action.target)) throw new RuleError("That fragment is not on the page.");
        if (action.target in game.revealed) throw new RuleError("That fragment is already recovered.");
        game.proposals[me.id] = action.target;
      }
      break;
    }
    case "assignDreamer": {
      requireHost();
      if (!game || game.winner) throw new RuleError("There is no game in progress.");
      const target = draft.players.find((p) => p.id === action.playerId);
      if (!target) throw new RuleError("That player is not in this room.");
      const current = draft.players.find((p) => p.id === game.dreamers[target.team]);
      if (current && (current.connected || current.bot)) {
        throw new RuleError("That team's Dreamer is still here.");
      }
      game.dreamers[target.team] = target.id;
      target.lastDreamed = game.number;
      delete game.proposals[target.id];
      break;
    }
    case "remove": {
      requireHost();
      if (action.playerId === me.id) throw new RuleError("Use Leave to leave the room yourself.");
      removePlayer(draft, action.playerId);
      break;
    }
    case "leave": {
      removePlayer(draft, me.id);
      break;
    }
    case "playAgain": {
      requireHost();
      if (!game?.winner) throw new RuleError("The game is not over yet.");
      draft.game = null;
      if (draft.demo) {
        startGame(draft, ctx);
      } else {
        // Offer the next Dreamers in rotation. Anyone can still take over in the lobby.
        for (const team of TEAMS) draft.volunteers[team] = chooseDreamer(draft, team, ctx.rng);
      }
      break;
    }
  }

  settle(draft, ctx.now);
  return draft;
}

function checkClue(game: Game, team: TeamId, rawWord: string, count: number): Clue {
  const word = rawWord.trim();
  if (!word) throw new RuleError("Type a word for your clue.");
  if (word.length > MAX_CLUE_LENGTH) throw new RuleError(`A clue can be at most ${MAX_CLUE_LENGTH} letters.`);
  if (!/^\p{L}+(?:-\p{L}+)*$/u.test(word)) throw new RuleError("A clue is a single word, letters only.");
  const left = dreamSize(game, team) - recoveredCount(game, team);
  if (!Number.isInteger(count) || count < 1 || count > left) {
    throw new RuleError(`The count must be between 1 and ${left}.`);
  }
  return { word, count };
}

/** Picks a team's Dreamer: the volunteer, or else whoever has waited longest for the role. */
function chooseDreamer(room: Room, team: TeamId, rng: () => number): string | null {
  const members = teamPlayers(room, team);
  const volunteer = members.find((p) => p.id === room.volunteers[team]);
  if (volunteer) return volunteer.id;
  // In a demo game the person plays as a Friend, so only bots dream.
  const pool = room.demo ? members.filter((p) => p.bot) : members;
  if (pool.length === 0) return null;
  const longestWait = Math.min(...pool.map((p) => p.lastDreamed));
  return pick(
    pool.filter((p) => p.lastDreamed === longestWait),
    rng,
  ).id;
}

function startGame(draft: Room, ctx: Context): void {
  const blocker = startBlocker(draft);
  if (blocker !== null) throw new RuleError(blocker);
  const number = draft.gamesPlayed + 1;
  const dreamers = {
    sun: chooseDreamer(draft, "sun", ctx.rng),
    moon: chooseDreamer(draft, "moon", ctx.rng),
  };
  for (const player of draft.players) {
    if (player.id === dreamers.sun || player.id === dreamers.moon) player.lastDreamed = number;
  }
  const { page, key, startingTeam } = deal(ctx.deck, ctx.rng);
  draft.gamesPlayed = number;
  draft.volunteers = { sun: null, moon: null };
  draft.game = {
    number,
    page,
    key,
    revealed: {},
    startingTeam,
    dreamers,
    turns: [{ team: startingTeam, clue: null, guesses: [], ended: null }],
    proposals: {},
    agreement: null,
    winner: null,
  };
}

// ---------------------------------------------------------------------------
// Agreement and lock-in
// ---------------------------------------------------------------------------

/**
 * Recomputes the agreement after any change. An agreement exists while every
 * connected Friend on the guessing team holds the same proposal.
 */
function settle(draft: Room, now: number): void {
  const game = draft.game;
  if (!game) return;
  const ids = new Set(draft.players.map((p) => p.id));
  for (const id of Object.keys(game.proposals)) if (!ids.has(id)) delete game.proposals[id];

  const turn = currentTurn(game);
  if (game.winner || !turn.clue) {
    game.agreement = null;
    return;
  }
  const friends = friendsOf(draft.players, game, turn.team).filter((p) => p.connected || p.bot);
  const first = friends[0] ? game.proposals[friends[0].id] : undefined;
  const agreed = first !== undefined && friends.every((p) => game.proposals[p.id] === first);
  if (!agreed) {
    game.agreement = null;
  } else if (game.agreement?.target !== first) {
    game.agreement = { target: first, deadline: now + AGREEMENT_MS * draft.pace };
  }
}

function endTurn(game: Game, reason: TurnEnd): void {
  const turn = currentTurn(game);
  turn.ended = reason;
  if (reason !== "win") game.turns.push({ team: otherTeam(turn.team), clue: null, guesses: [], ended: null });
}

function lockIn(game: Game): void {
  const turn = currentTurn(game);
  const target = game.agreement?.target;
  game.agreement = null;
  game.proposals = {};
  if (target === undefined || !turn.clue) return;
  if (target === STOP) {
    endTurn(game, "stop");
    return;
  }

  const owner = game.key[target];
  if (owner === undefined || target in game.revealed) return;
  game.revealed[target] = owner;
  turn.guesses.push({ fragmentId: target, owner });

  for (const team of [turn.team, otherTeam(turn.team)]) {
    if (recoveredCount(game, team) === dreamSize(game, team)) {
      game.winner = team;
      endTurn(game, "win");
      return;
    }
  }
  if (owner === "stray") endTurn(game, "stray");
  else if (owner !== turn.team) endTurn(game, "rival");
  else if (guessesLeft(turn) <= 0) endTurn(game, "limit");
}

/** Applies everything that is due at `ctx.now`: lock-ins and passing on the host role. */
export function tick(room: Room, ctx: Pick<Context, "now">): Room {
  const draft = structuredClone(room);
  if (draft.game?.agreement && ctx.now >= draft.game.agreement.deadline) lockIn(draft.game);
  if (draft.hostAwaySince !== null && ctx.now >= draft.hostAwaySince + HOST_GRACE_MS) {
    const heir = nextHost(draft, draft.hostId);
    if (heir !== null) {
      draft.hostId = heir;
      draft.hostAwaySince = null;
    }
  }
  settle(draft, ctx.now);
  return draft;
}

// ---------------------------------------------------------------------------
// What a player may see
// ---------------------------------------------------------------------------

export function viewFor(room: Room, playerId: string, now: number): RoomView {
  let game: GameView | null = null;
  if (room.game) {
    const g = room.game;
    const seesKey = g.winner !== null || g.dreamers.sun === playerId || g.dreamers.moon === playerId;
    game = {
      ...g,
      key: seesKey ? g.key : null,
      dreamSize: { sun: dreamSize(g, "sun"), moon: dreamSize(g, "moon") },
    };
  }
  return {
    code: room.code,
    demo: room.demo,
    youId: playerId,
    hostId: room.hostId,
    players: room.players,
    volunteers: room.volunteers,
    game,
    now,
    agreementMs: AGREEMENT_MS * room.pace,
  };
}

// ---------------------------------------------------------------------------
// The journal
// ---------------------------------------------------------------------------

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
