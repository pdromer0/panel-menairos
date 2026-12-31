import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Summary } from "../shared/api.ts";
import { createApp } from "./app.ts";
import { createGitHub, type GitHub, type GitHubResult } from "./github.ts";
import { READ_TTL_MS } from "./read-cache.ts";
import { RECORDINGS } from "./testing/recorded.ts";

const PORT = 4317;
const HOST = `127.0.0.1:${PORT}`;

let folder: string;
let listPath: string;

beforeEach(async () => {
  folder = await mkdtemp(path.join(os.tmpdir(), "app-"));
  listPath = path.join(folder, "repos");
});

afterEach(async () => {
  await rm(folder, { recursive: true, force: true });
});

function stubGitHub(
  answer: (route: string) => Promise<GitHubResult<unknown>> | GitHubResult<unknown>,
) {
  const getJson = vi.fn(async (_method: string, route: string) => answer(route));
  const github: GitHub = {
    getJson,
    getText: vi.fn(async () => ({ ok: true, data: "" }) as const),
  };
  return { github, getJson };
}

/** A repo that reads fine and has nothing in it: empty lists and no `director` branch. */
const okRepo = (route: string): GitHubResult<unknown> => {
  if (/^repos\/[^/]+\/[^/]+\/(milestones|issues|pulls|issues\/comments|releases)\?/.test(route)) {
    return { ok: true, data: [] };
  }
  if (route.includes("/contents/")) {
    return { ok: false, failure: { kind: "http", status: 404 } };
  }
  return { ok: true, data: { route } };
};

/** How many times the repo itself (`repos/OWNER/REPO`) was read: once per read of the repo. */
const readsOf = (getJson: ReturnType<typeof stubGitHub>["getJson"], repo: string) =>
  getJson.mock.calls.filter(([, route]) => route === `repos/${repo}`).length;

function request(
  app: ReturnType<typeof createApp>,
  route: string,
  init: { method?: string; host?: string | null; origin?: string } = {},
) {
  const headers = new Headers();
  if (init.host !== null) {
    headers.set("host", init.host ?? HOST);
  }
  if (init.origin !== undefined) {
    headers.set("origin", init.origin);
  }
  return app.request(`http://${HOST}${route}`, { method: init.method ?? "GET", headers });
}

async function summary(app: ReturnType<typeof createApp>, route = "/api/resumen") {
  const response = await request(app, route);
  expect(response.status).toBe(200);
  return (await response.json()) as Summary;
}

describe("Host", () => {
  it.each([HOST, `localhost:${PORT}`, `LOCALHOST:${PORT}`])("admite %s", async (host) => {
    const app = createApp({
      port: PORT,
      github: stubGitHub(okRepo).github,
      repoListPath: listPath,
    });
    const response = await request(app, "/api/resumen", { host });
    expect(response.status).toBe(200);
  });

  it.each([
    "127.0.0.1:4318",
    "localhost:80",
    "127.0.0.1",
    "localhost",
    `evil.example:${PORT}`,
    `127.0.0.1.evil.example:${PORT}`,
    `[::1]:${PORT}`,
    `0.0.0.0:${PORT}`,
    null,
  ])("rechaza %s con 403", async (host) => {
    const { github, getJson } = stubGitHub(okRepo);
    await writeFile(listPath, "ejemplo/tienda\n");
    const app = createApp({ port: PORT, github, repoListPath: listPath });
    const response = await request(app, "/api/resumen", { host });
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      error: "host-no-permitido",
      detalle: "El panel solo responde en 127.0.0.1 y localhost.",
    });
    expect(getJson).not.toHaveBeenCalled();
  });

  it("con otro puerto configurado, solo vale ese", async () => {
    const app = createApp({
      port: 8080,
      github: stubGitHub(okRepo).github,
      repoListPath: listPath,
    });
    expect((await request(app, "/api/resumen", { host: "127.0.0.1:8080" })).status).toBe(200);
    expect((await request(app, "/api/resumen", { host: HOST })).status).toBe(403);
    expect((await request(app, "/api/resumen", { host: "127.0.0.1" })).status).toBe(403);
  });

  it("en el puerto 80 vale también el Host sin puerto, que es el que manda el navegador", async () => {
    const app = createApp({ port: 80, github: stubGitHub(okRepo).github, repoListPath: listPath });
    for (const host of ["127.0.0.1:80", "localhost:80", "127.0.0.1", "localhost"]) {
      expect((await request(app, "/api/resumen", { host })).status, host).toBe(200);
    }
    expect((await request(app, "/api/resumen", { host: HOST })).status).toBe(403);
    expect((await request(app, "/api/resumen", { host: "evil.example" })).status).toBe(403);
  });
});

describe("solo GET", () => {
  it.each(["POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"])(
    "%s recibe 405 con Allow: GET",
    async (method) => {
      const { github, getJson } = stubGitHub(okRepo);
      await writeFile(listPath, "ejemplo/tienda\n");
      const app = createApp({ port: PORT, github, repoListPath: listPath });
      const response = await request(app, "/api/resumen", { method });
      expect(response.status).toBe(405);
      expect(response.headers.get("allow")).toBe("GET");
      if (method !== "HEAD") {
        expect(await response.json()).toEqual({
          error: "metodo-no-permitido",
          detalle: "El panel solo admite GET.",
        });
      }
      expect(getJson).not.toHaveBeenCalled();
    },
  );

  it("con un Host ajeno, el 403 va antes que el 405", async () => {
    const app = createApp({
      port: PORT,
      github: stubGitHub(okRepo).github,
      repoListPath: listPath,
    });
    const response = await request(app, "/api/resumen", { method: "POST", host: "evil.example" });
    expect(response.status).toBe(403);
  });

  it("ninguna respuesta abre CORS", async () => {
    const app = createApp({
      port: PORT,
      github: stubGitHub(okRepo).github,
      repoListPath: listPath,
    });
    const origin = "https://evil.example";
    for (const method of ["GET", "OPTIONS", "POST"]) {
      const response = await request(app, "/api/resumen", { method, origin });
      expect(response.headers.get("access-control-allow-origin")).toBeNull();
    }
  });

  it("una ruta que no existe da 404 con su código", async () => {
    const app = createApp({
      port: PORT,
      github: stubGitHub(okRepo).github,
      repoListPath: listPath,
    });
    const response = await request(app, "/api/otra");
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      error: "ruta-no-encontrada",
      detalle: "Esa ruta no existe.",
    });
  });
});

describe("GET /api/resumen", () => {
  it("sin fichero de lista", async () => {
    const app = createApp({
      port: PORT,
      github: stubGitHub(okRepo).github,
      repoListPath: listPath,
    });
    expect(await summary(app)).toEqual({
      readAt: null,
      list: "missing",
      repos: [],
      toca: [],
      projects: [],
    });
  });

  it("con la lista vacía", async () => {
    await writeFile(listPath, "# nada todavía\n\n");
    const app = createApp({
      port: PORT,
      github: stubGitHub(okRepo).github,
      repoListPath: listPath,
    });
    expect(await summary(app)).toEqual({
      readAt: null,
      list: "empty",
      repos: [],
      toca: [],
      projects: [],
    });
  });

  it("500 lista-no-legible si la lista no se entiende", async () => {
    await writeFile(listPath, "ejemplo/tienda\nesto no es un repo\n");
    const { github, getJson } = stubGitHub(okRepo);
    const app = createApp({ port: PORT, github, repoListPath: listPath });
    const response = await request(app, "/api/resumen");
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      error: "lista-no-legible",
      detalle: "Línea 2: «esto no es un repo» no empieza por dueño/repo.",
    });
    expect(getJson).not.toHaveBeenCalled();
  });

  it("da la hora de lectura y el estado de cada repo, en el orden de la lista", async () => {
    const now = Date.parse("2026-12-30T10:00:00Z");
    await writeFile(listPath, "ejemplo/tienda /home/x/tienda\nejemplo/borrado\nejemplo/sin-red\n");
    const { github } = stubGitHub((route) => {
      if (route === "repos/ejemplo/borrado") {
        return { ok: false, failure: { kind: "http", status: 404 } };
      }
      if (route === "repos/ejemplo/sin-red") {
        return { ok: false, failure: { kind: "no-response", detail: "tiempo agotado" } };
      }
      return okRepo(route);
    });
    const app = createApp({ port: PORT, github, repoListPath: listPath, now: () => now });
    expect(await summary(app)).toEqual({
      readAt: "2026-12-30T10:00:00.000Z",
      list: "ok",
      repos: [
        { repo: "ejemplo/tienda", readAt: "2026-12-30T10:00:00.000Z", error: null, notices: [] },
        {
          repo: "ejemplo/borrado",
          readAt: "2026-12-30T10:00:00.000Z",
          error: {
            error: "repo-no-encontrado",
            detalle: "GitHub no encuentra ejemplo/borrado, o tu sesión de gh no puede verlo.",
          },
          notices: [],
        },
        {
          repo: "ejemplo/sin-red",
          readAt: "2026-12-30T10:00:00.000Z",
          error: {
            error: "github-no-responde",
            detalle: "GitHub no respondió al leer ejemplo/sin-red (tiempo agotado).",
          },
          notices: [],
        },
      ],
      toca: [],
      // Only the repo that was read is a project: the others are in «Repos que no se pudieron leer».
      projects: [
        {
          repo: "ejemplo/tienda",
          milestone: null,
          tasksDone: 0,
          tasksTotal: 0,
          taskStates: [],
          sessions: null,
          tocaCount: 0,
        },
      ],
    });
  });

  it("la hora de arriba es la de la lectura más antigua", async () => {
    let now = Date.parse("2026-12-30T10:00:00Z");
    await writeFile(listPath, "ejemplo/a\n");
    const app = createApp({
      port: PORT,
      github: stubGitHub(okRepo).github,
      repoListPath: listPath,
      now: () => now,
    });
    await summary(app);
    now += 3 * 60 * 1000;
    await writeFile(listPath, "ejemplo/b\nejemplo/a\n");
    const result = await summary(app);
    expect(result.readAt).toBe("2026-12-30T10:00:00.000Z");
    expect(result.repos.map((repo) => repo.readAt)).toEqual([
      "2026-12-30T10:03:00.000Z",
      "2026-12-30T10:00:00.000Z",
    ]);
  });

  it("gh-no-instalado y gh-sin-sesion salen como error de todos los repos", async () => {
    await writeFile(listPath, "ejemplo/a\nejemplo/b\n");
    for (const [failure, code] of [
      [{ kind: "not-installed" }, "gh-no-instalado"],
      [{ kind: "no-session" }, "gh-sin-sesion"],
    ] as const) {
      const app = createApp({
        port: PORT,
        github: stubGitHub(() => ({ ok: false, failure })).github,
        repoListPath: listPath,
      });
      const result = await summary(app);
      expect(result.repos.map((repo) => repo.error?.error)).toEqual([code, code]);
    }
  });

  it("el fallo de un repo no impide leer los demás, aunque la lectura lance", async () => {
    await writeFile(listPath, "ejemplo/a\nejemplo/roto\nejemplo/b\n");
    const { github } = stubGitHub((route) => {
      if (route === "repos/ejemplo/roto") {
        throw new Error("algo inesperado");
      }
      return okRepo(route);
    });
    const app = createApp({ port: PORT, github, repoListPath: listPath });
    const result = await summary(app);
    expect(result.repos.map((repo) => [repo.repo, repo.error?.error ?? null])).toEqual([
      ["ejemplo/a", null],
      ["ejemplo/roto", "github-no-responde"],
      ["ejemplo/b", null],
    ]);
  });

  it("lee los repos en paralelo", async () => {
    await writeFile(listPath, "ejemplo/a\nejemplo/b\n");
    const waiting: (() => void)[] = [];
    // Each repo waits on its own route: both are asked before either one is answered.
    const { github, getJson } = stubGitHub((route) =>
      /^repos\/[^/]+\/[^/]+$/.test(route)
        ? new Promise((resolve) => {
            waiting.push(() => resolve(okRepo(route)));
          })
        : okRepo(route),
    );
    const app = createApp({ port: PORT, github, repoListPath: listPath });
    const pending = summary(app);
    await vi.waitFor(() => expect(getJson).toHaveBeenCalledTimes(2));
    for (const release of waiting) {
      release();
    }
    expect((await pending).repos).toHaveLength(2);
  });

  it("usa la caché y ?recargar=1 la descarta", async () => {
    let now = Date.parse("2026-12-30T10:00:00Z");
    await writeFile(listPath, "ejemplo/a\n");
    const { github, getJson } = stubGitHub(okRepo);
    const app = createApp({ port: PORT, github, repoListPath: listPath, now: () => now });
    await summary(app);
    await summary(app);
    await summary(app, "/api/resumen?recargar=0");
    expect(readsOf(getJson, "ejemplo/a")).toBe(1);
    now += 1000;
    expect((await summary(app, "/api/resumen?recargar=1")).readAt).toBe("2026-12-30T10:00:01.000Z");
    expect(readsOf(getJson, "ejemplo/a")).toBe(2);
    now += READ_TTL_MS;
    await summary(app);
    expect(readsOf(getJson, "ejemplo/a")).toBe(3);
  });

  it("un repo escrito con otras mayúsculas comparte su lectura", async () => {
    await writeFile(listPath, "ejemplo/a\n");
    const { github, getJson } = stubGitHub(okRepo);
    const app = createApp({ port: PORT, github, repoListPath: listPath });
    await summary(app);
    await writeFile(listPath, "Ejemplo/A\n");
    const result = await summary(app);
    expect(result.repos[0]?.repo).toBe("Ejemplo/A");
    expect(readsOf(getJson, "ejemplo/a")).toBe(1);
  });

  it("con respuestas grabadas, sin ejecutar gh", async () => {
    const recordings = RECORDINGS;
    await writeFile(listPath, "ejemplo/tienda\nejemplo/borrado\nejemplo/sin-fichero\n");
    const run = vi.fn();
    const app = createApp({
      port: PORT,
      github: createGitHub({ recordings, run }),
      repoListPath: listPath,
    });
    const result = await summary(app);
    expect(result.repos.map((repo) => repo.error?.error ?? null)).toEqual([
      null,
      "repo-no-encontrado",
      "github-no-responde",
    ]);
    expect(run).not.toHaveBeenCalled();
  });
});
