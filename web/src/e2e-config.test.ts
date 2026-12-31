// La configuración de las pruebas de Playwright: servidor real, respuestas grabadas, lista propia y
// ninguna salida del navegador que no sea el propio servidor.
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
import config, { testHome, testRepos } from "../../playwright.config.ts";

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

  it("quien crea el HOME lo borra al salir, y uno que viene de fuera no se toca", () => {
    const loadInChild = (home: string | undefined): string => {
      const env = { ...process.env };
      delete env.PANEL_E2E_HOME;
      if (home !== undefined) {
        env.PANEL_E2E_HOME = home;
      }
      return execFileSync(
        process.execPath,
        [
          "--input-type=module",
          "-e",
          "await import('./playwright.config.ts'); console.log(process.env.PANEL_E2E_HOME);",
        ],
        { cwd: root, env, encoding: "utf8" },
      ).trim();
    };

    const own = loadInChild(undefined);
    expect(path.basename(own)).toMatch(/^panel-menairos-e2e-[A-Za-z0-9]{6}$/);
    expect(existsSync(own), "el proceso que lo creó ya salió").toBe(false);

    const given = mkdtempSync(path.join(os.tmpdir(), "panel-menairos-e2e-"));
    try {
      expect(loadInChild(given)).toBe(given);
      expect(existsSync(path.join(given, ".config", "panel-menairos", "repos"))).toBe(true);
    } finally {
      rmSync(given, { recursive: true, force: true });
    }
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
