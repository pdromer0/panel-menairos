// The button «Copiar» (hito-1.md, «Estados del botón «Copiar»»): one function, no effects. Each order
// has its own button, with its own state.

/** What the button says: «Copiar» or «Copiada». */
export type CopyPhase = "copy" | "copied";

export type CopyEvent =
  /** It was pressed and the order was copied. */
  | "copied"
  /** The moment passed. */
  | "elapsed"
  /** It was pressed and the clipboard failed. */
  | "failed";

export interface CopyStep {
  phase: CopyPhase;
  /** The page says the order could not be copied. */
  warn: boolean;
  /** The moment starts again from zero. */
  restart: boolean;
}

/** How long «Copiada» lasts. */
export const COPIED_MS = 1500;

/** The next state. `warn` stays until the next press: a copy that works clears it. */
export function copyStep(event: CopyEvent, warned: boolean): CopyStep {
  switch (event) {
    case "copied":
      // «Copiar» and «Copiada» do the same: copy, show «Copiada» and start the moment again.
      return { phase: "copied", warn: false, restart: true };
    case "elapsed":
      // In «Copiar» nothing happens; in «Copiada» it goes back to «Copiar». Either way, «Copiar».
      return { phase: "copy", warn: warned, restart: false };
    case "failed":
      // From either one: warn, and show «Copiar».
      return { phase: "copy", warn: true, restart: false };
  }
}
