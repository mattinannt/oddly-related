import { journal } from "../../game/journal";
import { recoveredCount } from "../../game/engine";
import type { GameView, Player, TeamId } from "../../game/types";
import { TEAM_STYLE, fragmentDescription, fragmentSrc } from "../lib/teams";
import { TeamMark } from "./TeamMark";

export interface TeamPanelProps {
  team: TeamId;
  game: GameView;
  players: Player[];
  youId: string;
  hostId: string | null;
  isHost: boolean;
  onAssignDreamer: (playerId: string) => void;
  onRemove: (playerId: string) => void;
}

export function TeamPanel({ team, game, players, youId, hostId, isHost, onAssignDreamer, onRemove }: TeamPanelProps) {
  const style = TEAM_STYLE[team];
  const members = players.filter((p) => p.team === team);
  const dreamer = members.find((p) => p.id === game.dreamers[team]);
  const friends = members.filter((p) => p.id !== dreamer?.id);
  const dreamerMissing = !game.winner && (!dreamer || (!dreamer.connected && !dreamer.bot));
  const recovered = recoveredCount(game, team);
  const total = game.dreamSize[team];
  const onTurn = !game.winner && game.turns.at(-1)?.team === team;
  const entries = journal(game, team);

  return (
    <section
      aria-label={`Team ${style.name}`}
      data-testid={`team-${team}`}
      className={`rounded-3xl border bg-white/60 p-4 transition-colors ${onTurn ? style.border : "border-line"}`}
    >
      <header className="flex items-center gap-2">
        <TeamMark owner={team} className="size-7" />
        <h2 className={`font-serif text-2xl ${style.text}`}>{style.name}</h2>
        <span className="ml-auto text-sm font-semibold whitespace-nowrap text-muted tabular-nums" data-testid={`progress-${team}`}>
          {recovered} of {total}
        </span>
      </header>
      <div className="mt-2 flex gap-1" aria-hidden="true">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={`h-1.5 flex-1 rounded-full ${i < recovered ? style.chip : "bg-line"}`} />
        ))}
      </div>
      {game.winner === team && recovered === total && <p className="mt-2 text-sm font-semibold text-violet-deep">Whole dream recovered</p>}

      <ul className="mt-4 space-y-1.5 text-[0.95rem]">
        {dreamer && (
          <PlayerRow player={dreamer} badge="Dreamer" youId={youId} hostId={hostId} onRemove={isHost ? onRemove : undefined} />
        )}
        {!dreamer && <li className="text-sm text-muted italic">No Dreamer right now.</li>}
        {friends.map((p) => (
          <PlayerRow
            key={p.id}
            player={p}
            youId={youId}
            hostId={hostId}
            onRemove={isHost ? onRemove : undefined}
            onMakeDreamer={isHost && dreamerMissing && p.connected ? onAssignDreamer : undefined}
          />
        ))}
      </ul>

      <h3 className="mt-5 text-xs font-semibold tracking-[0.14em] text-muted uppercase">Journal</h3>
      {entries.length === 0 ? (
        <p className="mt-2 text-sm text-muted italic">Nothing remembered yet.</p>
      ) : (
        <ol className="mt-2 space-y-3">
          {entries.map((entry) => (
            <li key={`${entry.kind}-${entry.turn}`} className="animate-rise">
              {entry.kind === "clue" ? (
                <p className="font-serif text-lg leading-tight wrap-anywhere text-ink italic">
                  “{entry.clue?.word}” <span className="text-muted not-italic">· {entry.clue?.count}</span>
                </p>
              ) : (
                <p className="text-sm text-muted">Handed over by {TEAM_STYLE[entry.from].name}</p>
              )}
              {entry.fragments.length > 0 ? (
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {entry.fragments.map((id) => (
                    <img
                      key={id}
                      src={fragmentSrc(id)}
                      alt={fragmentDescription(id)}
                      className={`size-12 rounded-xl p-1 ${style.wash}`}
                      data-testid="journal-fragment"
                    />
                  ))}
                </div>
              ) : (
                <p className="mt-0.5 text-sm text-muted">Nothing came back.</p>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function PlayerRow(props: {
  player: Player;
  badge?: string;
  youId: string;
  hostId: string | null;
  onRemove?: (playerId: string) => void;
  onMakeDreamer?: (playerId: string) => void;
}) {
  const { player, badge, youId, hostId, onRemove, onMakeDreamer } = props;
  const away = !player.connected && !player.bot;
  const tags = [player.id === youId ? "you" : null, player.bot ? "bot" : null, player.id === hostId ? "host" : null, away ? "away" : null]
    .filter(Boolean)
    .join(" · ");
  return (
    <li className="flex min-h-8 items-center gap-2">
      <span className={`size-2 shrink-0 rounded-full ${away ? "bg-line" : "bg-teal"}`} aria-hidden="true" />
      <span className={`truncate font-semibold ${away ? "text-muted" : ""}`}>{player.name}</span>
      {badge !== undefined && (
        <span className="rounded-full bg-violet/15 px-2 py-0.5 text-xs font-semibold text-violet-deep">{badge}</span>
      )}
      {tags && <span className="shrink-0 text-xs text-muted">{tags}</span>}
      <span className="ml-auto flex shrink-0 items-center gap-2">
        {onMakeDreamer && (
          <button
            type="button"
            onClick={() => onMakeDreamer(player.id)}
            className="rounded-full border border-violet/40 px-2 py-0.5 text-xs font-semibold text-violet-deep hover:bg-violet/10"
          >
            Make Dreamer
          </button>
        )}
        {onRemove && player.id !== youId && !player.bot && (
          <button
            type="button"
            onClick={() => onRemove(player.id)}
            aria-label={`Remove ${player.name}`}
            title={`Remove ${player.name}`}
            className="grid size-7 place-items-center rounded-full text-muted hover:bg-line/60 hover:text-ink"
          >
            <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden="true">
              <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        )}
      </span>
    </li>
  );
}
