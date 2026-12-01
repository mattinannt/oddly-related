import { useId } from "react";
import { INK, landingsFor, type Landing } from "../lib/ink";
import { fragmentSrc } from "../lib/teams";

/** How far pigment must spread from a landing point to cover the whole picture, with room for the rough edge. */
function reach(landing: Landing): number {
  const dx = Math.max(landing.x, 1 - landing.x);
  const dy = Math.max(landing.y, 1 - landing.y);
  return Math.hypot(dx, dy) * 100 + 16;
}

/**
 * Paints a fragment in: a drop of pigment falls onto each landing point, and
 * the picture spreads outwards from exactly where it lands. Purely decorative,
 * so it ignores the pointer and is hidden from screen readers.
 */
export function InkReveal({ id, delay }: { id: string; delay: number }) {
  const uid = useId().replaceAll(/[^a-zA-Z0-9]/gu, "");
  const landings = landingsFor(id);

  return (
    <span data-testid="ink" aria-hidden="true" className="pointer-events-none absolute inset-[7%]">
      <svg viewBox="0 0 100 100" className="size-full overflow-visible">
        <defs>
          {/* Roughens and softens the edge of the spreading pigment. */}
          <filter id={`${uid}-edge`} x="-30%" y="-30%" width="160%" height="160%">
            <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="2" seed={id.length * 7} />
            <feDisplacementMap in="SourceGraphic" scale="16" xChannelSelector="R" yChannelSelector="G" />
            <feGaussianBlur stdDeviation="1.8" />
          </filter>
          <mask id={`${uid}-mask`} maskUnits="userSpaceOnUse" x="-10" y="-10" width="120" height="120">
            <g filter={`url(#${uid}-edge)`}>
              {landings.map((landing, i) => (
                <circle
                  key={`${landing.x}-${landing.y}`}
                  cx={landing.x * 100}
                  cy={landing.y * 100}
                  r={reach(landing)}
                  fill="white"
                  style={{
                    transformBox: "fill-box",
                    transformOrigin: "center",
                    animation: `ink-bloom ${INK.bloom}ms cubic-bezier(0.3, 0.45, 0.55, 1) ${delay + INK.fall + i * INK.second}ms both`,
                  }}
                />
              ))}
            </g>
          </mask>
        </defs>
        <image href={fragmentSrc(id)} width="100" height="100" mask={`url(#${uid}-mask)`} />
      </svg>

      {landings.map((landing, i) => {
        const start = delay + i * INK.second;
        return (
          <span
            key={`${landing.x}-${landing.y}`}
            className="absolute size-0"
            style={{
              left: `${landing.x * 100}%`,
              top: `${landing.y * 100}%`,
              animation: `ink-fall ${INK.fall}ms cubic-bezier(0.5, 0, 0.9, 0.6) ${start}ms both`,
            }}
          >
            <span
              className="absolute -top-[7px] -left-[5px] h-3.5 w-2.5 rounded-[50%]"
              style={{
                backgroundColor: landing.color,
                animation: `ink-splat ${INK.splat}ms ease-out ${start + INK.fall}ms forwards`,
              }}
            />
          </span>
        );
      })}
    </span>
  );
}
