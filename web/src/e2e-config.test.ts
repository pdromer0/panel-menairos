// La configuración de las pruebas de Playwright: servidor real, respuestas grabadas, lista propia y
// ninguna salida del navegador que no sea el propio servidor.
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import config, { testHome, testRepos } from "../../playwright.config.ts";
import globalTeardown from "../e2e/global-teardown.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const server = config.webServer as Exclude<typeof config.webServer, unknown[] | undefined>;

// Importar la configuración crea el HOME de esta ejecución: no se deja en el temporal.
afterAll(() => {
  rmSync(testHome, { recursive: true, force: true });
});

describe("el servidor de las pruebas de Playwright", () => {
  it("es el de verdad, construido antes: web/src/server/main.ts", () => {
    expect(server.command).toMatch(/^npm run build && ".+" web\/src\/server\/main\.ts$/);
    expect(existsSync(path.join(root, "web", "src", "server", "main.ts"))).toBe(true);
  });

  it("lee las respuestas grabadas de una carpeta del repo, así que no ejecuta gh", () => {
    const folder = server.env?.PANEL_RESPUESTAS ?? "";
    expect(folder).not.toBe("");
    expect(existsSync(path.join(root, folder, "repos"))).toBe(true);
  });

  it("escucha en el puerto de la URL que Playwright espera", () => {
    const port = server.env?.PANEL_PUERTO;
    expect(server.url).toBe(`http://127.0.0.1:${port}`);
    expect(config.use?.baseURL).toBe(server.url);
  });

  it("lleva su propio HOME, fuera del repo y distinto del de quien lo lanza", () => {
    expect(server.env?.HOME).toBe(testHome);
    expect(testHome).not.toBe(os.homedir());
    expect(path.relative(root, testHome).startsWith("..")).toBe(true);
  });

  it("su HOME es una carpeta nueva y privada de cada ejecución, no una ruta fija y conocida", () => {
    expect(path.dirname(testHome)).toBe(os.tmpdir());
    expect(path.basename(testHome)).toMatch(/^panel-menairos-e2e-[A-Za-z0-9]{6}$/);
    expect(statSync(testHome).mode & 0o777).toBe(0o700);
    // Los workers de Playwright cargan la configuración otra vez: reciben el mismo HOME por el entorno.
    expect(process.env.PANEL_E2E_HOME).toBe(testHome);
  });

  it("el cierre de Playwright borra ese HOME, y solo uno de los suyos", () => {
    expect(config.globalTeardown).toBe("./web/e2e/global-teardown.ts");
    const other = mkdtempSync(path.join(os.tmpdir(), "otra-cosa-"));
    process.env.PANEL_E2E_HOME = other;
    globalTeardown();
    expect(existsSync(other)).toBe(true);
    rmSync(other, { recursive: true });

    const ours = mkdtempSync(path.join(os.tmpdir(), "panel-menairos-e2e-"));
    process.env.PANEL_E2E_HOME = ours;
    globalTeardown();
    expect(existsSync(ours)).toBe(false);
    process.env.PANEL_E2E_HOME = testHome;
  });

  it("su lista de repos solo tiene repos de ejemplo", () => {
    const list = readFileSync(path.join(testHome, ".config", "panel-menairos", "repos"), "utf8");
    const repos = list.split("\n").filter((line) => line !== "" && !line.startsWith("#"));
    expect(repos).toEqual(testRepos);
    for (const repo of repos) {
      expect(repo.startsWith("ejemplo/"), repo).toBe(true);
    }
  });

  it("el navegador solo llega al servidor de los tests", () => {
    const proxy = config.use?.proxy;
    expect(proxy?.server).toBe("http://127.0.0.1:9");
    expect(proxy?.bypass).toBe("127.0.0.1:4173");
  });
});
