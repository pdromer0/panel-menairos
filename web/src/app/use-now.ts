import { useEffect, useState } from "react";

/** How often the times «hace …» and «40 min» are recalculated. */
const TICK_MS = 30_000;

/** The current time, again every half minute and whenever `readAt` changes. */
export function useNow(readAt: string | null): number {
  const [now, setNow] = useState(Date.now);
  // `readAt` is only a reason to look at the clock again.
  // biome-ignore lint/correctness/useExhaustiveDependencies: see above
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(timer);
  }, [readAt]);
  return now;
}
