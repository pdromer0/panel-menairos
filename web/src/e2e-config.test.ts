// La configuración de las pruebas de Playwright: servidor real, respuestas grabadas, lista propia y
// ninguna salida del navegador que no sea el propio servidor.
import { existsSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import config, { testHome, testRepos } from "../../playwright.config.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const server = config.webServer as Exclude<typeof config.webServer, unknown[] | undefined>;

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
