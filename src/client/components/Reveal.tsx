import { useEffect, useState } from "react";
import { otherTeam, type GameView, type TeamId } from "../../game/types";
import { fragmentSrc, TEAM_STYLE } from "../lib/teams";
import "./reveal.css";

interface Moment {
  kind: "perfect" | "win" | "stray" | "rival" | "nightmare";
  title: string;
  detail: string;
  fragments: string[];
}

// Only called on a new lock-in. A stray, rival or bonus guess can already have
// passed the turn by the time the server sends us the next view.
function momentFor(game: GameView, team: TeamId): Moment | null {
  const turn = game.turns.findLast((t) => t.guesses.length > 0);
  const last = turn?.guesses.at(-1);
  if (!turn?.clue || !last) return null;
  const fragments = [last.fragmentId];
  const name = TEAM_STYLE[turn.team].name;
  if (game.winner) {
    const winner = TEAM_STYLE[game.winner].name;
    if (last.owner === "nightmare") {
      return {
        kind: "nightmare",
        title: "The Nightmare wakes",
        detail: turn.team === team ? `Your team lost. ${winner} wins.` : `${name} woke the Nightmare. Your team wins!`,
        fragments,
      };
    }
    return {
      kind: "win",
      title: `${winner} wins!`,
      detail: last.owner !== turn.team
        ? `${name} handed ${winner} the final fragment.`
        : game.winner === team ? "You recovered the whole dream!" : `${winner} recovered the whole dream.`,
      fragments: game.page.filter((id) => game.revealed[id] === game.winner),
    };
  }
  if (last.owner === "stray") {
    return { kind: "stray", title: "A stray!", detail: `${name}’s turn ends here.`, fragments };
  }
  if (last.owner !== turn.team) {
    const rival = TEAM_STYLE[otherTeam(turn.team)].name;
    return { kind: "rival", title: `It belongs to ${rival}!`, detail: `${rival} gets the fragment and the next turn.`, fragments };
  }
  if (turn.guesses.length !== turn.clue.count || turn.clue.count < 2) return null;
  return {
    kind: "perfect",
    title: "Perfect match!",
    detail: `“${turn.clue.word}” · ${turn.clue.count} of ${turn.clue.count} for ${name}`,
    fragments: turn.guesses.map((g) => g.fragmentId),
  };
}

const duration = { win: 4100, perfect: 2400, stray: 1550, rival: 1850, nightmare: 4400 };

export function Reveal({ game, team }: { game: GameView; team: TeamId }) {
  // Start at the current count so a reload never replays old guesses.
  const count = Object.keys(game.revealed).length;
  const [seen, setSeen] = useState(count);
  const [moment, setMoment] = useState<Moment | null>(null);
  if (seen !== count) {
    setSeen(count);
    setMoment(momentFor(game, team));
  }
  useEffect(() => {
    if (!moment) return;
    const dismiss = () => setMoment(null);
    const timer = setTimeout(dismiss, duration[moment.kind]);
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") dismiss();
    };
    window.addEventListener("keydown", escape);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", escape);
    };
  }, [moment]);

  if (!moment) return null;
  const { kind, title, detail, fragments } = moment;
  const success = kind === "perfect" || kind === "win";
  return (
    <button
      key={seen}
      type="button"
      className={`reveal ${kind}`}
      data-testid="reveal"
      data-kind={kind}
      style={{ animationDuration: `${duration[kind]}ms` }}
      onClick={() => setMoment(null)}
    >
      {success && <Sparks />}
      {kind === "nightmare" && <img className="specter" src="/nightmare.webp" alt="" />}
      <span className="fan" aria-hidden="true">
        {fragments.map((id, i) => {
          const offset = i - (fragments.length - 1) / 2;
          const size = Math.min(20, 107 / (fragments.length + 1));
          return (
            <img key={id} src={fragmentSrc(id)} alt="" style={{
              width: `min(${size}vmin, 10rem)`,
              rotate: `${offset * (fragments.length > 4 ? 5 : 10)}deg`,
              translate: `0 ${Math.abs(offset) * 10}%`,
              animationDelay: `${i * 85}ms`,
            }} />
          );
        })}
      </span>
      <span role="status" className="caption">
        <strong>{title}</strong>
        <span>{detail}</span>
      </span>
      <span className="sr-only">Dismiss</span>
    </button>
  );
}

function Sparks() {
  return (
    <span className="sparks" aria-hidden="true">
      {Array.from({ length: 42 }, (_, i) => (
        <i key={i} style={{
          rotate: `${i * 137.5}deg`,
          animationDelay: `${200 + (i % 7) * 64}ms`,
          animationDuration: `${1100 + i % 5 * 200}ms`,
          fontSize: `${12 + i % 4 * 7}px`,
        }}>✦</i>
      ))}
    </span>
  );
}
