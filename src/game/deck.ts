import type { Theme } from "./types";
import manifest from "./fragments.json";

export interface Fragment {
  theme: string;
  id: string;
  src: string;
  description: string;
  width: number;
  height: number;
}

export const FRAGMENTS: readonly Fragment[] = manifest;

const idsFor = (theme: Theme) => FRAGMENTS.filter((f) => f.theme === theme).map((f) => f.id);
const decks = { classic: idsFor("classic"), christmas: idsFor("christmas") };

export const deckFor = (theme: Theme): readonly string[] => decks[theme];
