import manifest from "./fragments.json";

export interface Fragment {
  id: string;
  src: string;
  description: string;
  width: number;
  height: number;
}

export const FRAGMENTS: readonly Fragment[] = manifest;

/** The ids of every fragment that can be dealt onto a page. */
export const DECK: readonly string[] = FRAGMENTS.map((f) => f.id);
