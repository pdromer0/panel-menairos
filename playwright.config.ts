import { mkdirSync, mkdtempSync, renameSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { defineConfig } from "@playwright/test";

const port = 4173;
const url = `http://127.0.0.1:${port}`;

// The tests' server is the real one (`web/src/server/main.ts`), but it never calls GitHub: with
// PANEL_RESPUESTAS it reads the made-up answers of `web/respuestas/`. The list of repos is read from
// `~/.config/panel-menairos/repos`, so the tests have their own HOME, outside the repo.
//
// That HOME is a new folder for each run (`mkdtemp` makes it private to the user, mode 0700), not a
// fixed path in the shared temporary folder. The main process creates it and tells the workers, which
// load this file again, through the environment. Only the process that made the folder removes it,
// when it exits: also after `--list`, a failed build or Ctrl-C, and never one that came from outside.
if (!process.env.PANEL_E2E_HOME) {
  const created = mkdtempSync(path.join(os.tmpdir(), "panel-menairos-e2e-"));
  process.env.PANEL_E2E_HOME = created;
  process.once("exit", () => rmSync(created, { recursive: true, force: true }));
}
export const testHome = process.env.PANEL_E2E_HOME;
export const testRepos = [
  "ejemplo/tienda",
  "ejemplo/recetas",
  "ejemplo/agenda",
  "ejemplo/clima",
  "ejemplo/notas",
  "ejemplo/borrado",
];
// This file is loaded several times (the main process and each worker) while the server already
// runs: the list is written whole to a separate file and renamed, so nobody reads it half-written.
const listFolder = path.join(testHome, ".config", "panel-menairos");
mkdirSync(listFolder, { recursive: true });
const draft = path.join(listFolder, `repos.${process.pid}`);
writeFileSync(
  draft,
  `# Lista de los tests: repos de ejemplo, inventados\n${testRepos.join("\n")}\n`,
);
renameSync(draft, path.join(listFolder, "repos"));

const env = Object.fromEntries(
  Object.entries(process.env).filter((entry): entry is [string, string] => entry[1] !== undefined),
);

export default defineConfig({
  testDir: "web/e2e",
  outputDir: ".cache/playwright",
  forbidOnly: true,
  reporter: "list",
  use: {
    baseURL: url,
    // The browser only reaches the tests' server: everything else goes to a proxy that does not
    // exist, so a capture never shows outside data. Do not widen `bypass`.
    proxy: { server: "http://127.0.0.1:9", bypass: new URL(url).host },
  },
  webServer: {
    command: `npm run build && "${process.execPath}" web/src/server/main.ts`,
    env: {
      ...env,
      PANEL_PUERTO: String(port),
      PANEL_RESPUESTAS: "web/respuestas",
      HOME: testHome,
    },
    url,
    reuseExistingServer: false,
  },
});
