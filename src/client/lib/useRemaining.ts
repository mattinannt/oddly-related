import { useEffect, useState } from "react";

/** Milliseconds left until a moment on the room's clock, refreshed while it counts down. */
export function useRemaining(deadline: number | null, clockOffset: number): number {
  const left = () => (deadline === null ? 0 : Math.max(0, deadline - (Date.now() + clockOffset)));
  const [remaining, setRemaining] = useState(left);
  useEffect(() => {
    setRemaining(left());
    if (deadline === null) return;
    const timer = setInterval(() => setRemaining(left()), 100);
    return () => clearInterval(timer);
    // Recomputed only when the deadline or the clock changes.
  }, [deadline, clockOffset]);
  return remaining;
}
