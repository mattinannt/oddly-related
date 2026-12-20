import { useState } from "react";
import { currentTurn } from "../../game/engine";
import { STOP, type GameView, type Player, type RoomView } from "../../game/types";
import { FragmentTile } from "../components/FragmentTile";
import { Reveal } from "../components/Reveal";
import { TeamPanel } from "../components/TeamPanel";
import { TurnBanner } from "../components/TurnBanner";
import { inkDelay, useInkIntro } from "../lib/ink";
import type { RoomConnection } from "../lib/useRoom";
import { useRemaining } from "../lib/useRemaining";

export interface GameScreenProps {
  room: RoomConnection;
  view: RoomView;
  game: GameView;
  me: Player;
  dealtHere: boolean;
}

export function GameScreen(props: GameScreenProps) {
  const { room, view, game, me } = props;
  const ink = useInkIntro(view.code, game, props.dealtHere);
  const turn = currentTurn(game);
  const iAmDreamer = game.dreamers[me.team] === me.id;
  const canPropose = !game.winner && Boolean(turn.clue) && turn.team === me.team && !iAmDreamer;
  const myProposal = game.proposals[me.id];
  const [initiallyRevealed] = useState(game.revealed);
  const lastTurn = game.turns.findLast((t) => t.guesses.length > 0);
  const last = lastTurn?.guesses.at(-1);
  const matched = last && last.owner === lastTurn?.team && !(last.fragmentId in initiallyRevealed)
    ? last.fragmentId : null;

  const proposers = new Map<string, Player[]>();
  for (const player of view.players) {
    const target = game.proposals[player.id];
    if (target !== undefined) proposers.set(target, [...(proposers.get(target) ?? []), player]);
  }

  const agreedFragment = game.agreement && game.agreement.target !== STOP ? game.agreement : null;
  const seconds = Math.ceil(useRemaining(agreedFragment?.deadline ?? null, room.clockOffset, view.agreementMs) / 1000);

  const columns = game.page.length > 12 ? 5 : 4;
  const rows = Math.ceil(game.page.length / columns);
  const pageStyle: React.CSSProperties & Record<"--page-max", string> = {
    "--page-max": `max(26rem, calc((100dvh - ${iAmDreamer && !turn.clue && turn.team === me.team ? 17 : 15}rem) * ${columns} / ${rows}))`,
  };
  const panelProps = {
    game,
    players: view.players,
    youId: view.youId,
    hostId: view.hostId,
    isHost: view.hostId === me.id,
    onAssignDreamer: (playerId: string) => room.send({ type: "assignDreamer", playerId }),
    onRemove: (playerId: string) => room.send({ type: "remove", playerId }),
  };

  return (
    <div className="flex flex-col gap-5">
      <link rel="preload" as="image" href="/nightmare.webp" fetchPriority="low" />
      <Reveal game={game} team={me.team} />
      <TurnBanner view={view} game={game} me={me} clockOffset={room.clockOffset} send={room.send} />

      <div className="grid gap-5 lg:grid-cols-[17rem_minmax(0,1fr)_17rem] lg:items-start">
        <div className="order-2 lg:order-1">
          <TeamPanel team="sun" {...panelProps} />
        </div>

        <div
          className="board order-1 mx-auto w-full lg:order-2 lg:max-w-(--page-max)"
          // Keeps the whole page on screen on a laptop: as wide as the height allows.
          style={pageStyle}
        >
          <div
            role="group"
            aria-label="The page of dream fragments"
            data-testid="page"
            data-ink={ink}
            className={`grid gap-1.5 sm:gap-2.5 ${columns === 5 ? "grid-cols-4 sm:grid-cols-5" : "grid-cols-3 sm:grid-cols-4"}`}
          >
            {game.page.map((id, index) => (
              <FragmentTile
                key={id}
                id={id}
                number={index + 1}
                revealed={game.revealed[id] ?? null}
                matched={matched === id}
                keyOwner={game.key?.[id] ?? null}
                proposers={proposers.get(id) ?? []}
                mine={myProposal === id}
                canPropose={canPropose}
                lockingIn={agreedFragment?.target === id ? seconds : null}
                agreementMs={view.agreementMs}
                ink={ink === "settled" ? undefined : { delay: ink === "playing" ? inkDelay(index) : null }}
                onPropose={() => room.send({ type: "propose", target: myProposal === id ? null : id })}
              />
            ))}
          </div>
          {!game.winner && (
            <p className="mt-3 text-center text-sm text-muted">
              {game.key ? "Only the Dreamers see these marks. Dashed rings are strays. Red marks the Nightmare." : "One fragment hides the Nightmare. Lock it in and your team loses."}
            </p>
          )}
        </div>

        <div className="order-3">
          <TeamPanel team="moon" {...panelProps} />
        </div>
      </div>
    </div>
  );
}
