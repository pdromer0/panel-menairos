import { rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";

/** Removes the HOME of this run (see `playwright.config.ts`), and only if it is one of ours. */
export default function globalTeardown() {
  const home = process.env.PANEL_E2E_HOME;
  const prefix = path.join(os.tmpdir(), "panel-menairos-e2e-");
  if (home?.startsWith(prefix)) {
    rmSync(home, { recursive: true, force: true });
  }
}
