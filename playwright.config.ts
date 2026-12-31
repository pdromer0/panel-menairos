import { mkdirSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { defineConfig } from "@playwright/test";

const port = 4173;
const url = `http://127.0.0.1:${port}`;

// El servidor de los tests es el de verdad (`web/src/server/main.ts`), pero nunca llama a GitHub:
// con PANEL_RESPUESTAS lee las respuestas inventadas de `web/respuestas/`. La lista de repos se
// lee de `~/.config/panel-menairos/repos`, así que los tests llevan su propio HOME, fuera del repo.
export const testHome = path.join(os.tmpdir(), "panel-menairos-e2e-home");
export const testRepos = ["ejemplo/tienda", "ejemplo/recetas", "ejemplo/borrado"];
mkdirSync(path.join(testHome, ".config", "panel-menairos"), { recursive: true });
writeFileSync(
  path.join(testHome, ".config", "panel-menairos", "repos"),
  `# Lista de los tests: repos de ejemplo, inventados\n${testRepos.join("\n")}\n`,
);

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
    // El navegador solo llega al servidor de los tests: lo demás va a un proxy que no existe. Así una
    // captura no enseña datos de fuera. No amplíes `bypass`.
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
