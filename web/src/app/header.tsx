import { useEffect, useState } from "react";
import { formatAgo, formatExact } from "./format-time.ts";
import { usePanel } from "./panel-context.tsx";

/** How often «hace …» is recalculated. */
const TICK_MS = 30_000;

/** The current time, again every half minute and whenever `readAt` changes. */
function useNow(readAt: string | null): number {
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

export function Header() {
  const { state, reload } = usePanel();
  const readAt = state.summary?.readAt ?? null;
  const now = useNow(readAt);
  const exact = readAt === null ? undefined : formatExact(readAt);
  const busy = state.phase === "loading" || state.phase === "reloading";
  return (
    <header className="site-header">
      <div className="wrap">
        <h1>
          <span className="dot" aria-hidden="true" />
          Panel Menairos
        </h1>
        {readAt !== null && (
          // The exact time shows on hover through `title` and, for the keyboard (which never shows
          // a `title`), after the text while the element has the focus (`data-exact`, in the CSS).
          // biome-ignore lint/a11y/noNoninteractiveTabindex: reachable so the keyboard can read the exact time
          <span className="read-at" title={exact} data-exact={exact} tabIndex={0}>
            Leído de GitHub <time dateTime={readAt}>{formatAgo(readAt, now)}</time>
          </span>
        )}
        <span className="reloading" role="status">
          {state.phase === "reloading" ? "Recargando…" : ""}
        </span>
        <button type="button" onClick={reload} aria-disabled={busy || undefined}>
          Recargar
        </button>
      </div>
    </header>
  );
}
