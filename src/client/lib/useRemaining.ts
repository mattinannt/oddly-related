import { useEffect, useState } from "react";

const until = (deadline: number | null, clockOffset: number): number =>
  deadline === null ? 0 : Math.max(0, deadline - (Date.now() + clockOffset));

/** Milliseconds left until a moment on the room's clock, refreshed while it counts down. */
export function useRemaining(deadline: number | null, clockOffset: number): number {
  const [remaining, setRemaining] = useState(() => until(deadline, clockOffset));
  useEffect(() => {
    setRemaining(until(deadline, clockOffset));
    if (deadline === null) return;
    const timer = setInterval(() => setRemaining(until(deadline, clockOffset)), 100);
    return () => clearInterval(timer);
  }, [deadline, clockOffset]);
  return remaining;
}
