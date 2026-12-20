import type { Owner, Player } from "../../game/types";
import { OWNER_LABEL, TEAM_STYLE, fragmentDescription, fragmentSrc } from "../lib/teams";
import { InkReveal } from "./InkReveal";
import { TeamMark } from "./TeamMark";

const KEY_WASH: Record<Owner, string> = {
  sun: "bg-apricot/20 ring-1 ring-apricot/60",
  moon: "bg-indigo/15 ring-1 ring-indigo/40",
  nightmare: "bg-rose-200 ring-2 ring-rose-800",
  stray: "outline-1 -outline-offset-1 outline-dashed outline-mist/60",
};

export interface FragmentTileProps {
  id: string;
  /** Place on the page in reading order, starting at 1. */
  number: number;
  /** Set once the fragment is locked in. */
  revealed: Owner | null;
  matched: boolean;
  /** The owner according to the key, for players allowed to see it. */
  keyOwner: Owner | null;
  proposers: Player[];
  mine: boolean;
  canPropose: boolean;
  /** Seconds left before this fragment locks in, or null if no agreement points at it. */
  lockingIn: number | null;
  agreementMs: number;
  onPropose: () => void;
  /** While the page is being painted in: when this fragment's first drop falls, or null before the drops start. */
  ink?: { delay: number | null };
}

export function FragmentTile(props: FragmentTileProps) {
  const { id, number, revealed, keyOwner, proposers, mine, canPropose, lockingIn, agreementMs, onPropose, ink } = props;
  const interactive = canPropose && !revealed;
  const shownOwner = revealed ?? keyOwner;

  const label = [
    `Fragment ${number}`,
    fragmentDescription(id),
    revealed ? `revealed, ${OWNER_LABEL[revealed]}` : null,
    !revealed && keyOwner ? `belongs to ${OWNER_LABEL[keyOwner]}` : null,
    proposers.length > 0 ? `proposed by ${proposers.map((p) => p.name).join(", ")}` : null,
    lockingIn !== null ? "locking in" : null,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <button
      type="button"
      data-testid="fragment"
      data-fragment={id}
      data-match={props.matched || undefined}
      data-state={revealed ?? "hidden"}
      data-proposed={mine ? "mine" : proposers.length > 0 ? "others" : undefined}
      aria-label={label}
      aria-pressed={interactive ? mine : undefined}
      aria-disabled={!interactive}
      onClick={interactive ? onPropose : undefined}
      className={[
        "fragment group relative aspect-square w-full rounded-2xl p-[9%] transition duration-200",
        !keyOwner || revealed ? "bg-paper" : "",
        interactive ? "hover:-translate-y-1 hover:bg-white hover:shadow-md active:scale-[0.98]" : "cursor-default",
        !revealed && keyOwner ? KEY_WASH[keyOwner] : "",
        lockingIn !== null ? "bg-white shadow-lg ring-4 ring-violet" : mine ? "bg-white/80 ring-[3px] ring-violet/70" : "",
      ].join(" ")}
    >
      <img
        src={fragmentSrc(id)}
        alt=""
        draggable={false}
        className={`size-full object-contain select-none ${ink ? "opacity-0" : revealed ? "opacity-25 saturate-50 transition duration-500" : ""}`}
      />
      {ink && ink.delay !== null && <InkReveal id={id} delay={ink.delay} />}

      <span className="absolute top-[6%] left-[8%] text-[0.68rem] font-bold text-muted tabular-nums" aria-hidden="true">
        {number}
      </span>

      {revealed && (
        <span className="absolute inset-0 grid place-items-center">
          <span className="grid size-[42%] animate-settle place-items-center rounded-full bg-paper/90 shadow-sm ring-1 ring-line">
            <TeamMark owner={revealed} className="size-[62%]" />
          </span>
        </span>
      )}

      {!revealed && shownOwner && (
        <span className="absolute top-[5%] right-[6%] grid size-7 place-items-center rounded-full bg-paper/90 ring-1 ring-line">
          <TeamMark owner={shownOwner} className="size-4" />
        </span>
      )}

      {proposers.length > 0 && !revealed && (
        <span className="absolute inset-x-1 bottom-[5%] flex flex-wrap justify-center gap-1">
          {proposers.map((p) => (
            <span
              key={p.id}
              className={`max-w-full animate-rise truncate rounded-full px-2 py-0.5 text-[0.7rem] leading-tight font-semibold shadow-sm ${TEAM_STYLE[p.team].chip}`}
            >
              {p.name}
            </span>
          ))}
        </span>
      )}

      {lockingIn !== null && (
        <>
          <span
            data-testid="locking-in"
            className="absolute top-[5%] right-[6%] grid size-8 place-items-center rounded-full bg-violet text-sm font-bold text-paper tabular-nums shadow"
          >
            {lockingIn}
          </span>
          <span className="absolute inset-x-[12%] top-[2.5%] h-1 overflow-hidden rounded-full bg-violet/20">
            <span
              className="block h-full origin-left bg-violet"
              style={{ animation: `drain ${agreementMs}ms linear both` }}
            />
          </span>
        </>
      )}
    </button>
  );
}
