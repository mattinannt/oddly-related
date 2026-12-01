import { useEffect, useState } from "react";
import type { GameView } from "../../game/types";
import { fragmentSrc } from "./teams";

/** Where a drop of pigment lands on a fragment, as a share of the picture's width and height. */
export interface Landing {
  x: number;
  y: number;
  /** Taken from the artwork at that spot, so it says nothing about who owns the fragment. */
  color: string;
}

export const LANDINGS: Record<string, readonly Landing[]> = {
  "whale-cloud": [
    { x: 0.5, y: 0.62, color: "#3a3186" },
    { x: 0.38, y: 0.33, color: "#f6b58c" },
  ],
  "wave-book": [
    { x: 0.62, y: 0.42, color: "#1d5f78" },
    { x: 0.3, y: 0.68, color: "#997596" },
  ],
  "candle-lighthouse": [
    { x: 0.5, y: 0.5, color: "#6a2a7a" },
    { x: 0.5, y: 0.17, color: "#f7b765" },
  ],
  "sailboat-cup": [
    { x: 0.42, y: 0.72, color: "#f59377" },
    { x: 0.42, y: 0.44, color: "#4f8f93" },
  ],
  "pear-bulb": [{ x: 0.48, y: 0.5, color: "#f3a94e" }],
  "flamingo-umbrella": [
    { x: 0.5, y: 0.62, color: "#955599" },
    { x: 0.52, y: 0.12, color: "#f25e5e" },
  ],
  "moon-spoon": [{ x: 0.3, y: 0.5, color: "#f7a94a" }],
  "rainbow-watering-can": [
    { x: 0.45, y: 0.68, color: "#4f9a86" },
    { x: 0.66, y: 0.24, color: "#6a95b2" },
  ],
  "paper-fan-moth": [
    { x: 0.25, y: 0.5, color: "#f3a652" },
    { x: 0.75, y: 0.5, color: "#964371" },
  ],
  "clock-snail": [
    { x: 0.62, y: 0.45, color: "#8a55a8" },
    { x: 0.2, y: 0.62, color: "#4f8f8e" },
  ],
  "sunflower-key": [
    { x: 0.6, y: 0.35, color: "#f29a3f" },
    { x: 0.25, y: 0.76, color: "#2a2162" },
  ],
  "desert-hourglass": [{ x: 0.5, y: 0.74, color: "#f0943f" }],
};

const FALLBACK: readonly Landing[] = [{ x: 0.5, y: 0.5, color: "#7b5b9a" }];

export const landingsFor = (id: string): readonly Landing[] => LANDINGS[id] ?? FALLBACK;

/**
 * "?ink=0.2" on the address the app is first opened with plays the reveal at a
 * fifth of its speed. It exists so a frame can be captured mid-spread when
 * tuning the effect.
 */
const speed = Math.min(1, Math.max(0.05, Number(new URLSearchParams(window.location.search).get("ink")) || 1));
const paced = (ms: number) => Math.round(ms / speed);

/** Timings in milliseconds. At full speed the page settles about 1.3 seconds after the first drop appears. */
export const INK = {
  /** First drops start within this window, several at a time. */
  starts: [0, 90, 180, 290, 400].map((ms) => paced(ms)),
  /** How long a drop falls before it lands. */
  fall: paced(180),
  /** How much later a fragment's second drop lands. */
  second: paced(110),
  /** How long the pigment takes to spread across a fragment. */
  bloom: paced(620),
  /** How long the mark a drop leaves takes to fade. */
  splat: paced(260),
};

const INK_TOTAL = Math.max(...INK.starts) + INK.fall + INK.second + INK.bloom + 80;

/** When a fragment's first drop starts to fall, by its place on the page. */
export const inkDelay = (index: number): number => INK.starts[(index * 7 + 3) % INK.starts.length] ?? 0;

export type InkPhase = "waiting" | "playing" | "settled";

const prefersStillness = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function alreadyPlayed(key: string): boolean {
  try {
    return window.sessionStorage.getItem(key) !== null;
  } catch {
    return false;
  }
}

function loaded(src: string): Promise<void> {
  return new Promise((resolve) => {
    const image = new Image();
    const done = () => {
      resolve();
    };
    image.addEventListener("load", done);
    image.addEventListener("error", done);
    image.src = src;
  });
}

/**
 * Runs the ink reveal once for a newly dealt page. `dealtHere` says this
 * browser watched the deal happen; anyone arriving later, reloading or
 * reconnecting gets the settled page straight away.
 */
export function useInkIntro(code: string, game: GameView, dealtHere: boolean): InkPhase {
  const key = `half-awake:ink:${code}:${game.number}`;
  // A string, so the effect below does not restart every time the room sends a fresh copy of the same page.
  const pageIds = game.page.join(",");
  const [phase, setPhase] = useState<InkPhase>(() => {
    const untouched = game.turns.length === 1 && !game.turns[0]?.clue && Object.keys(game.revealed).length === 0;
    return dealtHere && untouched && !prefersStillness() && !alreadyPlayed(key) ? "waiting" : "settled";
  });

  useEffect(() => {
    if (phase !== "waiting") return;
    try {
      window.sessionStorage.setItem(key, "1");
    } catch {
      // Without storage a reload replays the reveal, which is harmless.
    }
    let cancelled = false;
    // Hold the drops until the pictures are in, so pigment never spreads into nothing.
    const pictures = Promise.all(pageIds.split(",").map((id) => loaded(fragmentSrc(id))));
    const patience = new Promise<void>((resolve) => {
      setTimeout(resolve, 1500);
    });
    const start = async () => {
      await Promise.race([pictures, patience]);
      if (!cancelled) setPhase("playing");
    };
    void start();
    return () => {
      cancelled = true;
    };
  }, [phase, key, pageIds]);

  useEffect(() => {
    if (phase !== "playing") return;
    const timer = setTimeout(() => setPhase("settled"), INK_TOTAL);
    return () => clearTimeout(timer);
  }, [phase]);

  return phase;
}
