import type { Owner } from "../../game/types";

const COLOR: Record<Owner, string> = {
  sun: "text-apricot",
  moon: "text-indigo",
  stray: "text-mist",
  nightmare: "text-rose-800",
};

/**
 * The shape that stands for an owner. Shape carries the meaning as well as
 * colour, so the marks stay readable next to the artwork.
 */
export function TeamMark({ owner, className = "size-5" }: { owner: Owner; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`${COLOR[owner]} ${className} shrink-0`}>
      {owner === "sun" && (
        <g fill="currentColor" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
          <circle cx="12" cy="12" r="5" stroke="none" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
            <line key={angle} x1="12" y1="2.6" x2="12" y2="4.4" transform={`rotate(${angle} 12 12)`} />
          ))}
        </g>
      )}
      {owner === "moon" && <path fill="currentColor" d="M20.2 15.1A9 9 0 0 1 9 3.2a9.2 9.2 0 1 0 11.2 11.9z" />}
      {owner === "nightmare" && (
        <path fill="currentColor" fillRule="evenodd" d="M1 3 7 6Q12 4 17 6L23 3 21 15 16 22 12 18 8 22 3 15ZM5 9Q6 16 11 13ZM19 9Q18 16 13 13Z" />
      )}
      {owner === "stray" && (
        <circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeDasharray="3.2 3.6" />
      )}
    </svg>
  );
}
