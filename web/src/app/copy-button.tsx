import { useCallback, useEffect, useRef, useState } from "react";
import { COPIED_MS, type CopyEvent, type CopyPhase, copyStep } from "./copy-state.ts";

/** What the clipboard says to a copy: `true` if it worked. It never throws. */
async function writeClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * The button «Copiar» of one order and the state that goes with it (hito-1.md, «Estados del botón
 * «Copiar»»). Each order has its own: this is used once per list item.
 */
export function CopyButton({ command }: { command: string }) {
  const [phase, setPhase] = useState<CopyPhase>("copy");
  const [warn, setWarn] = useState(false);
  const warned = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stopTimer = useCallback(() => {
    if (timer.current !== null) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);

  // The page can go away while «Copiada» is showing.
  useEffect(() => stopTimer, [stopTimer]);

  const apply = useCallback(
    (event: CopyEvent) => {
      const step = copyStep(event, warned.current);
      warned.current = step.warn;
      setPhase(step.phase);
      setWarn(step.warn);
      if (step.restart) {
        stopTimer();
        timer.current = setTimeout(() => apply("elapsed"), COPIED_MS);
      }
    },
    [stopTimer],
  );

  const press = useCallback(async () => {
    const copied = await writeClipboard(command);
    if (!copied) {
      stopTimer();
    }
    apply(copied ? "copied" : "failed");
  }, [command, apply, stopTimer]);

  return (
    <>
      <button type="button" className="copy" onClick={press}>
        {phase === "copied" ? "Copiada" : "Copiar"}
      </button>
      <span className="copy-status" role="status">
        {phase === "copied" ? "Orden copiada" : ""}
        {warn ? "No se pudo copiar: selecciona la orden y cópiala a mano." : ""}
      </span>
    </>
  );
}
