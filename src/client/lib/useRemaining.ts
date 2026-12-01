import { useEffect, useState } from "react";

/**
 * Milliseconds left until a moment on the room's clock, refreshed while it
 * counts down. `whenNew` is what to report for the instant before the first
 * reading of a new deadline: the full length of the countdown.
 */
export function useRemaining(deadline: number | null, clockOffset: number, whenNew: number): number {
  const [reading, setReading] = useState<{ deadline: number | null; now: number }>({ deadline: null, now: 0 });
  useEffect(() => {
    if (deadline === null) return;
    const read = () => {
      setReading({ deadline, now: Date.now() });
    };
    const first = setTimeout(read, 0);
    const timer = setInterval(read, 100);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [deadline]);

  if (deadline === null) return 0;
  if (reading.deadline !== deadline) return whenNew;
  return Math.max(0, deadline - (reading.now + clockOffset));
}
