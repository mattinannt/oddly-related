import { useState, type SubmitEvent } from "react";
import { currentTurn, friendsOf, guessesLeft, recoveredCount } from "../../game/engine";
import { MAX_CLUE_LENGTH, STOP, otherTeam, type Action, type GameView, type Player, type RoomView } from "../../game/types";
import { useRemaining } from "../lib/useRemaining";
import { TEAM_STYLE } from "../lib/teams";
import { TeamMark } from "./TeamMark";
import { Button } from "./ui";

interface BannerProps {
  view: RoomView;
  game: GameView;
  me: Player;
  clockOffset: number;
  send: (action: Action) => void;
}

/** One line about what just happened, so nobody has to ask why the turn changed. */
function lastEvent(game: GameView): string | null {
  const turn = currentTurn(game);
  const team = TEAM_STYLE[turn.team].name;
  if (turn.clue && turn.guesses.length > 0 && !turn.ended) {
    const left = guessesLeft(turn);
    return left === 1 ? `That one belongs to ${team}. Take a bonus guess or stop here.` : `${team} found ${turn.guesses.length} of ${turn.clue.count}.`;
  }
  const previous = game.turns.at(-2);
  if (turn.clue || !previous) return null;
  const before = TEAM_STYLE[previous.team].name;
  switch (previous.ended) {
    case "stray":
      return `${before} found a stray, so the turn passes.`;
    case "rival":
      return `${before} handed a fragment to ${team}.`;
    case "limit":
      return `${before} used all their guesses.`;
    case "stop":
      return `${before} stopped there.`;
    case "nightmare":
    case "win":
    case null:
      return null;
  }
}

export function TurnBanner({ view, game, me, clockOffset, send }: BannerProps) {
  const turn = currentTurn(game);
  const style = TEAM_STYLE[turn.team];
  const dreamer = view.players.find((p) => p.id === game.dreamers[turn.team]);
  const iAmDreamer = game.dreamers[me.team] === me.id;
  const myTeamsTurn = turn.team === me.team;
  const friends = friendsOf(view.players, game, turn.team);
  const isHost = view.hostId === me.id;
  const host = view.players.find((p) => p.id === view.hostId);

  const stopping = game.agreement?.target === STOP ? game.agreement.deadline : null;
  const stopSeconds = Math.ceil(useRemaining(stopping, clockOffset, view.agreementMs) / 1000);

  if (game.winner) {
    const winner = TEAM_STYLE[game.winner];
    const nightmare = turn.ended === "nightmare";
    return (
      <Shell tone={winner.border}>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3" data-testid="winner" data-winner={game.winner}>
          <TeamMark owner={game.winner} className="size-10" />
          <div className="min-w-0 flex-1">
            <p className={`font-serif text-2xl sm:text-3xl ${winner.text}`}>
              {nightmare ? `${style.name} woke the Nightmare. ${winner.name} wins!` : `${winner.name} recovered the whole dream.`}
            </p>
            <p className="mt-1 text-muted">
              {game.winner === me.team ? "Your team won! " : "Your team lost. "}
              The key is open now. Read the journals back and tell the story.
            </p>
          </div>
          {isHost ? (
            <Button onClick={() => send({ type: "playAgain" })}>{view.demo ? "Play another demo" : "Play again"}</Button>
          ) : (
            <p className="text-sm text-muted">Waiting for {host?.name ?? "the host"} to start another game.</p>
          )}
        </div>
      </Shell>
    );
  }

  let status: string;
  if (!dreamer) {
    status = `${style.name} has no Dreamer. ${isHost ? "Pick a teammate in their panel." : "The host can pick a teammate."}`;
  } else if (!turn.clue) {
    status =
      myTeamsTurn && iAmDreamer
        ? "Your friends are waiting. Give them one word and a number."
        : `${dreamer.name} is searching for the right word…`;
  } else if (myTeamsTurn && !iAmDreamer) {
    status =
      friends.length > 1
        ? `Tap the fragment you think ${dreamer.name} means. It locks in when all of you agree.`
        : `Tap the fragment you think ${dreamer.name} means. It locks in after a short countdown.`;
  } else if (myTeamsTurn) {
    status = "Your friends are guessing. Keep a straight face.";
  } else {
    status = `${style.name} is guessing.`;
  }

  const canGuess = Boolean(turn.clue) && myTeamsTurn && !iAmDreamer;
  const myProposal = game.proposals[me.id];
  const stopVoters = friends.filter((p) => game.proposals[p.id] === STOP && p.id !== me.id);
  const event = lastEvent(game);

  return (
    <Shell tone={style.border}>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
        <div className="flex items-center gap-2" data-testid="turn" data-team={turn.team} data-phase={turn.clue ? "guess" : "clue"}>
          <TeamMark owner={turn.team} className="size-8" />
          <span className={`font-serif text-xl ${style.text}`}>
            {myTeamsTurn ? "Your turn" : `${style.name}'s turn`}
          </span>
        </div>

        {turn.clue && (
          <p className="flex min-w-0 flex-wrap items-baseline gap-2 wrap-anywhere" data-testid="clue">
            <span className="font-serif text-3xl leading-none text-ink italic sm:text-4xl">“{turn.clue.word}”</span>
            <span className="font-serif text-2xl text-muted">· {turn.clue.count}</span>
            <span className="ml-1 text-sm text-muted">
              {guessesLeft(turn)} {guessesLeft(turn) === 1 ? "guess" : "guesses"} left
            </span>
          </p>
        )}

        <div className="min-w-0 flex-1 basis-64">
          <p className="text-[0.95rem] wrap-anywhere text-ink" data-testid="status">
            {status}
          </p>
          {event !== null && <p className="text-sm text-muted">{event}</p>}
        </div>

        {canGuess && (
          <Button
            variant="secondary"
            data-testid="stop"
            aria-pressed={myProposal === STOP}
            disabled={turn.guesses.length === 0}
            title={turn.guesses.length === 0 ? "Make at least one guess first" : undefined}
            onClick={() => send({ type: "propose", target: myProposal === STOP ? null : STOP })}
            className={myProposal === STOP ? "border-violet bg-violet/10 ring-2 ring-violet" : ""}
          >
            {stopping !== null ? `Stopping in ${stopSeconds}…` : "Stop here"}
            {stopVoters.length > 0 && stopping === null && (
              <span className="text-xs font-normal text-muted">({stopVoters.map((p) => p.name).join(", ")})</span>
            )}
          </Button>
        )}
      </div>

      {!turn.clue && myTeamsTurn && iAmDreamer && (
        <ClueForm max={game.dreamSize[me.team] - recoveredCount(game, me.team)} onGive={(word, count) => send({ type: "clue", word, count })} />
      )}
      {turn.clue && !myTeamsTurn && iAmDreamer && (
        <p className="mt-2 text-sm text-muted">
          You are {TEAM_STYLE[me.team].name}’s Dreamer. {TEAM_STYLE[otherTeam(me.team)].name} guesses now; your clue comes next.
        </p>
      )}
    </Shell>
  );
}

function Shell({ tone, children }: { tone: string; children: React.ReactNode }) {
  return (
    <section aria-live="polite" className={`rounded-3xl border bg-white/70 px-5 py-4 shadow-sm ${tone}`}>
      {children}
    </section>
  );
}

function ClueForm({ max, onGive }: { max: number; onGive: (word: string, count: number) => void }) {
  const [word, setWord] = useState("");
  const [count, setCount] = useState(1);
  const trimmed = word.trim();
  const valid = /^\p{L}+(?:-\p{L}+)*$/u.test(trimmed);
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    if (valid) onGive(trimmed, Math.min(count, max));
  };

  return (
    <form onSubmit={submit} className="mt-4 flex flex-wrap items-end gap-x-5 gap-y-3 border-t border-line pt-4" data-testid="clue-form">
      <label className="flex min-w-48 flex-1 flex-col gap-1 text-sm font-semibold text-muted">
        One word
        <input
          value={word}
          onChange={(e) => setWord(e.target.value)}
          maxLength={MAX_CLUE_LENGTH}
          autoFocus
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          placeholder="sea"
          aria-invalid={trimmed.length > 0 && !valid}
          className="h-11 rounded-xl border border-line bg-paper px-3 font-serif text-xl text-ink italic placeholder:text-muted/40"
        />
      </label>
      <fieldset className="flex min-w-0 flex-col gap-1">
        <legend className="mb-1 text-sm font-semibold text-muted">How many fragments</legend>
        <div className="grid grid-cols-4 gap-1.5 sm:flex sm:flex-wrap">
          {Array.from({ length: max }, (_, i) => i + 1).map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={count === n}
              onClick={() => setCount(n)}
              className={`size-11 rounded-xl border text-lg font-semibold tabular-nums transition-colors ${
                count === n ? "border-indigo bg-indigo text-paper" : "border-line bg-paper text-ink hover:border-indigo/50"
              }`}
            >
              {n}
            </button>
          ))}
        </div>
      </fieldset>
      <Button type="submit" disabled={!valid}>
        Give clue
      </Button>
      {trimmed.length > 0 && !valid && (
        <p className="basis-full text-sm text-apricot-deep">A clue is a single word, letters only.</p>
      )}
    </form>
  );
}
