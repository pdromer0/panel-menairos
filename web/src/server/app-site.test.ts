import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "./app.ts";
import type { GitHub } from "./github.ts";
import { createSite } from "./site.ts";

const PORT = 4317;
const HOST = `127.0.0.1:${PORT}`;
const PAGE = "<!doctype html><title>Panel Menairos</title>";

let folder: string;
let client: string;

beforeEach(async () => {
  folder = await mkdtemp(path.join(os.tmpdir(), "app-site-"));
  client = path.join(folder, "client");
  await mkdir(path.join(client, "assets"), { recursive: true });
  await writeFile(path.join(client, "index.html"), PAGE);
  await writeFile(path.join(client, "assets", "app.js"), "export {};");
  await writeFile(path.join(folder, "secreto.txt"), "no se sirve");
});

afterEach(async () => {
  await rm(folder, { recursive: true, force: true });
});

function build(options: { site?: boolean } = {}) {
  const getJson = vi.fn(async () => ({ ok: true, data: {} }) as const);
  const github: GitHub = { getJson, getText: vi.fn(async () => ({ ok: true, data: "" }) as const) };
  const app = createApp({
    port: PORT,
    github,
    repoListPath: path.join(folder, "repos"),
    site: options.site === false ? undefined : createSite(client),
  });
  return { app, getJson };
}

function get(
  app: ReturnType<typeof createApp>,
  route: string,
  init: { method?: string; host?: string } = {},
) {
  return app.request(`http://${HOST}${route}`, {
    method: init.method ?? "GET",
    headers: { host: init.host ?? HOST },
  });
}

describe("el servidor sirve la página construida", () => {
  it("en / da la página", async () => {
    const response = await get(build().app, "/");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("cache-control")).toBe("no-cache");
    expect(await response.text()).toBe(PAGE);
  });

  it.each(["/proyecto/ejemplo/tienda/tareas", "/proyecto/ejemplo/tienda/otra", "/nada"])(
    "%s da la misma página: la ruta la resuelve el navegador",
    async (route) => {
      const response = await get(build().app, route);
      expect(response.status).toBe(200);
      expect(await response.text()).toBe(PAGE);
    },
  );

  it("sirve sus ficheros con su tipo", async () => {
    const response = await get(build().app, "/assets/app.js");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/javascript; charset=utf-8");
    expect(await response.text()).toBe("export {};");
  });

  it("la API sigue siendo la API: /api/resumen no es la página", async () => {
    const { app, getJson } = build();
    const response = await get(app, "/api/resumen");
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(await response.json()).toMatchObject({ list: "missing", repos: [] });
    expect(getJson).not.toHaveBeenCalled();
  });

  it.each(["/api/otra", "/api", "/api/proyectos/ejemplo/tienda/otra", "/%61pi/otra", "/%61pi"])(
    "%s desconocida es 404 JSON, no la página",
    async (route) => {
      const response = await get(build().app, route);
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({
        error: "ruta-no-encontrada",
        detalle: "Esa ruta no existe.",
      });
    },
  );

  it("un fichero de /assets/ que no existe es 404, no la página", async () => {
    const response = await get(build().app, "/assets/falta.js");
    expect(response.status).toBe(404);
    expect(((await response.json()) as { error: string }).error).toBe("ruta-no-encontrada");
  });

  it.each([
    "/../secreto.txt",
    "/%2e%2e/secreto.txt",
    "/assets/..%2f..%2fsecreto.txt",
    "/%252e%252e/secreto.txt",
  ])("%s no lee fuera de la carpeta", async (route) => {
    const response = await get(build().app, route);
    expect(await response.text()).not.toContain("no se sirve");
  });

  it("sin construir, lo dice con un 500", async () => {
    await rm(client, { recursive: true });
    const response = await get(build().app, "/");
    expect(response.status).toBe(500);
    const body = (await response.json()) as { error: string; detalle: string };
    expect(body.error).toBe("error-interno");
    expect(body.detalle).toContain("npm start");
  });

  it("sin página (solo la API), lo que no es la API es 404", async () => {
    const response = await get(build({ site: false }).app, "/");
    expect(response.status).toBe(404);
  });
});

describe("la página tiene las mismas barreras que la API", () => {
  it.each(["evil.example:4317", "127.0.0.1:4318", "127.0.0.1"])(
    "con Host %s da 403, también en /",
    async (host) => {
      const response = await get(build().app, "/", { host });
      expect(response.status).toBe(403);
      expect(await response.text()).not.toContain("Panel Menairos");
    },
  );

  it.each(["POST", "PUT", "DELETE", "PATCH", "HEAD", "OPTIONS"])(
    "%s a / da 405 con Allow: GET",
    async (method) => {
      const response = await get(build().app, "/", { method });
      expect(response.status).toBe(405);
      expect(response.headers.get("allow")).toBe("GET");
    },
  );

  it("no abre el acceso desde otros orígenes", async () => {
    const response = await build().app.request(`http://${HOST}/`, {
      headers: { host: HOST, origin: "https://evil.example" },
    });
    expect(response.headers.get("access-control-allow-origin")).toBeNull();
  });
});
