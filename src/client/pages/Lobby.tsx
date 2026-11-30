import { useState } from "react";
import { startBlocker } from "../../game/engine";
import { TEAMS, otherTeam, type Player, type RoomView, type TeamId } from "../../game/types";
import { HowToPlay } from "../components/HowToPlay";
import { TeamMark } from "../components/TeamMark";
import { Button, Card } from "../components/ui";
import { TEAM_STYLE } from "../lib/teams";
import type { RoomConnection } from "../lib/useRoom";

export function Lobby({ room, view }: { room: RoomConnection; view: RoomView }) {
  const me = view.players.find((p) => p.id === view.youId)!;
  const isHost = view.hostId === me.id;
  const host = view.players.find((p) => p.id === view.hostId);
  const blocker = startBlocker(view);
  const link = `${window.location.origin}/r/${view.code}`;
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // The link is visible, so it can still be copied by hand.
    }
  };

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <Card className="p-5 sm:p-6">
        <p className="text-xs font-semibold tracking-[0.14em] text-muted uppercase">Room</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-5 gap-y-3">
          <h1 className="font-serif text-5xl tracking-[0.12em] text-indigo" data-testid="room-code">
            {view.code}
          </h1>
          <div className="min-w-0 flex-1 basis-64">
            <p className="text-[0.95rem] text-muted">Send this link to everyone who is playing.</p>
            <div className="mt-1 flex items-center gap-2">
              <code className="min-w-0 flex-1 truncate rounded-xl bg-paper-deep px-3 py-2 text-sm text-ink" data-testid="invite-link">
                {link}
              </code>
              <Button variant="secondary" onClick={copy}>
                {copied ? "Copied" : "Copy link"}
              </Button>
            </div>
          </div>
        </div>
      </Card>

      <div className="grid gap-5 sm:grid-cols-2">
        {TEAMS.map((team) => (
          <TeamCard key={team} team={team} view={view} me={me} isHost={isHost} room={room} />
        ))}
      </div>

      <Card className="flex flex-wrap items-center gap-x-4 gap-y-3 p-5">
        {isHost ? (
          <>
            <Button onClick={() => room.send({ type: "start" })} disabled={blocker !== null} data-testid="start">
              Start the game
            </Button>
            <Button variant="secondary" onClick={() => room.send({ type: "shuffleTeams" })} disabled={view.players.length < 2}>
              Shuffle teams
            </Button>
            <p className="min-w-0 flex-1 basis-56 text-sm text-muted">
              {blocker ?? "Dreamers who have not volunteered are picked at random when you start."}
            </p>
          </>
        ) : (
          <p className="text-[0.95rem] text-muted">
            {blocker ? `${blocker} ` : ""}
            {host ? `${host.name} starts the game when everyone is here.` : "Waiting for the host."}
          </p>
        )}
      </Card>

      <details className="group rounded-3xl border border-line bg-white/40 p-5">
        <summary className="cursor-pointer font-serif text-xl text-indigo">How to play</summary>
        <div className="mt-5">
          <HowToPlay />
        </div>
      </details>
    </div>
  );
}

function TeamCard(props: { team: TeamId; view: RoomView; me: Player; isHost: boolean; room: RoomConnection }) {
  const { team, view, me, isHost, room } = props;
  const style = TEAM_STYLE[team];
  const members = view.players.filter((p) => p.team === team);
  const volunteer = view.volunteers[team];
  const mine = me.team === team;

  return (
    <section
      aria-label={`Team ${style.name}`}
      data-testid={`lobby-${team}`}
      className={`flex flex-col rounded-3xl border bg-white/60 p-5 ${mine ? style.border : "border-line"}`}
    >
      <header className="flex items-center gap-2">
        <TeamMark owner={team} className="size-8" />
        <h2 className={`font-serif text-3xl ${style.text}`}>{style.name}</h2>
        <span className="ml-auto text-sm text-muted">
          {members.length} {members.length === 1 ? "player" : "players"}
        </span>
      </header>

      <ul className="mt-4 flex-1 space-y-2">
        {members.length === 0 && <li className="text-sm text-muted italic">Nobody here yet.</li>}
        {members.map((p) => {
          const tags = [p.id === me.id ? "you" : null, p.id === view.hostId ? "host" : null, !p.connected ? "away" : null]
            .filter(Boolean)
            .join(" · ");
          return (
            <li key={p.id} className="flex min-h-8 items-center gap-2 text-[0.95rem]">
              <span className={`size-2 rounded-full ${p.connected ? "bg-teal" : "bg-line"}`} aria-hidden="true" />
              <span className="truncate font-semibold">{p.name}</span>
              {volunteer === p.id && (
                <span className="rounded-full bg-violet/15 px-2 py-0.5 text-xs font-semibold text-violet-deep">Dreamer</span>
              )}
              {tags && <span className="text-xs text-muted">{tags}</span>}
              {isHost && p.id !== me.id && (
                <button
                  type="button"
                  onClick={() => room.send({ type: "remove", playerId: p.id })}
                  aria-label={`Remove ${p.name}`}
                  title={`Remove ${p.name}`}
                  className="ml-auto grid size-7 place-items-center rounded-full text-muted hover:bg-line/60 hover:text-ink"
                >
                  <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden="true">
                    <path d="M3 3l10 10M13 3L3 13" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </button>
              )}
            </li>
          );
        })}
      </ul>

      <p className="mt-4 text-sm text-muted">
        {volunteer ? "" : "The Dreamer is picked at random when the game starts."}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {mine ? (
          <Button
            variant="secondary"
            onClick={() => room.send({ type: "volunteer", on: volunteer !== me.id })}
            data-testid="volunteer"
          >
            {volunteer === me.id ? "Step down as Dreamer" : "I'll be the Dreamer"}
          </Button>
        ) : (
          <Button variant="secondary" onClick={() => room.send({ type: "switchTeam" })} data-testid={`join-${team}`}>
            Switch to {TEAM_STYLE[otherTeam(me.team)].name}
          </Button>
        )}
      </div>
    </section>
  );
}
