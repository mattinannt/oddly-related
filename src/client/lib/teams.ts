import { FRAGMENTS } from "../../game/deck";
import type { Owner, TeamId } from "../../game/types";

interface TeamStyle {
  name: string;
  /** Text in the team's colour, dark enough to read on paper. */
  text: string;
  /** A solid chip in the team's colour. */
  chip: string;
  /** A faint wash of the team's colour. */
  wash: string;
  border: string;
}

export const TEAM_STYLE: Record<TeamId, TeamStyle> = {
  sun: {
    name: "Sun",
    text: "text-apricot-deep",
    chip: "bg-apricot text-ink",
    wash: "bg-apricot/15",
    border: "border-apricot/60",
  },
  moon: {
    name: "Moon",
    text: "text-indigo",
    chip: "bg-indigo text-paper",
    wash: "bg-indigo/10",
    border: "border-indigo/40",
  },
};

export const OWNER_LABEL: Record<Owner, string> = {
  sun: "Sun",
  moon: "Moon",
  stray: "a stray",
  nightmare: "the Nightmare",
};

const fragments = new Map(FRAGMENTS.map((f) => [f.id, f]));
export const fragmentDescription = (id: string): string => fragments.get(id)?.description ?? "";

/** Where a fragment's picture is served from, according to the manifest. */
export const fragmentSrc = (id: string): string => `/${fragments.get(id)?.src ?? ""}`;
