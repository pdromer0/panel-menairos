// T-04: `projects` of /api/resumen and /api/proyectos/DUEÑO/REPO, over the recorded responses of
// `web/respuestas/` and, for lists of more than 100, over a temporary set. What each repo has is
// written here by hand from its recorded files; nothing is computed with the code under test.
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ApiError, ProjectDetail, ProjectSummary, RepoError, Summary } from "../shared/api.ts";
import { createApp } from "./app.ts";
import { createGitHub, type GitHub, type GitHubResult } from "./github.ts";
import { RECORDINGS } from "./testing/recorded.ts";

const PORT = 4317;
const HOST = `127.0.0.1:${PORT}`;
const NOW = Date.parse("2026-12-30T12:00:00Z");

let folder: string;
let listPath: string;

beforeEach(async () => {
  folder = await mkdtemp(path.join(os.tmpdir(), "proyectos-"));
  listPath = path.join(folder, "repos");
});

afterEach(async () => {
  await rm(folder, { recursive: true, force: true });
});

const ALL = [
  "ejemplo/tienda",
  "ejemplo/recetas",
  "ejemplo/agenda",
  "ejemplo/clima",
  "ejemplo/notas",
  "ejemplo/blog",
  "ejemplo/fotos",
  "ejemplo/borrado",
];

function recordedApp(repos: string[] = ALL, github?: GitHub) {
  return writeFile(listPath, `${repos.join("\n")}\n`).then(() =>
    createApp({
      port: PORT,
      github: github ?? createGitHub({ recordings: RECORDINGS }),
      repoListPath: listPath,
      now: () => NOW,
    }),
  );
}

const get = (app: ReturnType<typeof createApp>, route: string) =>
  app.request(`http://${HOST}${route}`, { headers: { host: HOST } });

async function summary(app: ReturnType<typeof createApp>) {
  const response = await get(app, "/api/resumen");
  expect(response.status).toBe(200);
  return (await response.json()) as Summary;
}

async function detail(app: ReturnType<typeof createApp>, repo: string) {
  const response = await get(app, `/api/proyectos/${repo}`);
  expect(response.status, repo).toBe(200);
  return (await response.json()) as ProjectDetail;
}

const project = (partial: Partial<ProjectSummary> & { repo: string }): ProjectSummary => ({
  milestone: null,
  tasksDone: 0,
  tasksTotal: 0,
  taskStates: [],
  sessions: null,
  tocaCount: 0,
  ...partial,
});

describe("/api/resumen: los proyectos", () => {
  it("uno por repo que se pudo leer, en el orden de la lista, con lo que dice su tabla de seguimiento", async () => {
    const result = await summary(await recordedApp());
    // Cuántas cosas le tocan a cada uno: las de `toca`, contadas aquí por repo.
    const toca = (repo: string) => result.toca.filter((item) => item.repo === repo).length;
    expect(result.projects).toEqual([
      project({
        repo: "ejemplo/tienda",
        milestone: { number: 2, title: "Pagos", correction: false },
        tasksDone: 1,
        tasksTotal: 6,
        taskStates: [
          "hecha",
          "en revisión",
          "esperando a Pedro",
          "en curso",
          "esperando a Pedro",
          "pendiente",
        ],
        // 2 + 1 + 1 + 1 + 1 + 0 = 6 sesiones; el límite es el de seguimiento.json del director.
        sessions: { spent: 6, limit: 20 },
        tocaCount: toca("ejemplo/tienda"),
      }),
      project({
        repo: "ejemplo/recetas",
        milestone: { number: 1, title: "Recetario", correction: false },
        tasksDone: 3,
        tasksTotal: 3,
        taskStates: ["hecha", "hecha", "hecha"],
        sessions: { spent: 4, limit: null },
        tocaCount: toca("ejemplo/recetas"),
      }),
      project({
        repo: "ejemplo/agenda",
        milestone: { number: 1, title: "Citas", correction: false },
        tasksDone: 3,
        tasksTotal: 4,
        taskStates: ["hecha", "hecha", "hecha", "local pendiente"],
        sessions: { spent: 4, limit: null },
        tocaCount: toca("ejemplo/agenda"),
      }),
      // La corrección: el hito 1 está cerrado, y solo cuentan las tareas T-04 y T-05 de su milestone.
      project({
        repo: "ejemplo/clima",
        milestone: { number: 1, title: "Corrección", correction: true },
        tasksDone: 0,
        tasksTotal: 2,
        taskStates: ["pendiente", "pendiente"],
        sessions: { spent: 0, limit: null },
        tocaCount: toca("ejemplo/clima"),
      }),
      project({
        repo: "ejemplo/notas",
        milestone: { number: 1, title: "Notas", correction: false },
        tasksDone: 1,
        tasksTotal: 3,
        taskStates: ["hecha", "en curso", "pendiente"],
        sessions: { spent: 2, limit: null },
        tocaCount: toca("ejemplo/notas"),
      }),
      project({ repo: "ejemplo/blog" }),
      // Una tabla con dos filas que no se entienden: solo se lee T-01; el aviso va en `repos`.
      project({
        repo: "ejemplo/fotos",
        milestone: { number: 1, title: "Galería", correction: false },
        tasksTotal: 1,
        taskStates: ["pendiente"],
        sessions: { spent: 0, limit: null },
        tocaCount: toca("ejemplo/fotos"),
      }),
    ]);
    // `ejemplo/borrado` no se pudo leer: sale en `repos` con su error y no es un proyecto.
    expect(result.repos.at(-1)).toMatchObject({
      repo: "ejemplo/borrado",
      error: { error: "repo-no-encontrado" },
    });
  });

  it("la cuenta de lo que le toca es la de la lista, sin interpretar otra vez", async () => {
    const result = await summary(await recordedApp());
    const total = result.projects.reduce((sum, one) => sum + one.tocaCount, 0);
    expect(total).toBe(result.toca.length);
    expect(total).toBeGreaterThan(2);
    // Tienda tiene escalado, retenido, parada, «Otro» y la pregunta del director: al menos cinco.
    expect(result.projects.find((one) => one.repo === "ejemplo/tienda")?.tocaCount).toBeGreaterThan(
      4,
    );
  });

  it("sin lista, o con la lista vacía, no hay proyectos", async () => {
    const app = createApp({
      port: PORT,
      github: createGitHub({ recordings: RECORDINGS }),
      repoListPath: listPath,
    });
    expect((await summary(app)).projects).toEqual([]);
  });
});

describe("/api/proyectos/DUEÑO/REPO", () => {
  it("tienda: el hito 2, sus seis tareas con su issue y su PR, y el hito 1 cerrado", async () => {
    const result = await detail(await recordedApp(), "ejemplo/tienda");
    expect(result).toMatchObject({
      repo: "ejemplo/tienda",
      milestone: { number: 2, title: "Pagos", correction: false },
      sessions: { spent: 6, limit: 20 },
      notices: [],
      links: {
        issues: "https://github.com/ejemplo/tienda/issues",
        pulls: "https://github.com/ejemplo/tienda/pulls",
      },
    });
    expect(Date.parse(result.readAt)).toBe(NOW);
    const issue = (number: number) => ({
      number,
      url: `https://github.com/ejemplo/tienda/issues/${number}`,
    });
    const pull = (number: number, state: "open" | "merged" | "closed") => ({
      number,
      url: `https://github.com/ejemplo/tienda/pull/${number}`,
      state,
    });
    expect(result.tasks).toEqual([
      {
        id: "T-01",
        title: "Modelo de pedidos",
        state: "hecha",
        step: "PR #27 fusionado",
        sessions: 2,
        time: "0:12:40",
        issue: issue(21),
        pull: pull(27, "merged"),
      },
      {
        id: "T-02",
        title: "Pasarela de pago",
        state: "en revisión",
        step: "PR #28 retenido por politica",
        sessions: 1,
        time: "0:08:15",
        issue: issue(22),
        pull: pull(28, "open"),
      },
      {
        id: "T-03",
        title: "Elegir la pasarela",
        state: "esperando a Pedro",
        step: "escalado: elegir la pasarela",
        sessions: 1,
        time: "0:05:02",
        issue: issue(23),
        pull: null,
      },
      {
        id: "T-04",
        title: "Cupones de descuento",
        state: "en curso",
        step: "implementar · intento 1",
        sessions: 1,
        time: "0:03:10",
        issue: issue(24),
        pull: null,
      },
      {
        id: "T-05",
        title: "Devoluciones",
        state: "esperando a Pedro",
        step: "pruébala en tu PC y comenta",
        sessions: 1,
        time: "0:06:30",
        issue: issue(25),
        pull: null,
      },
      {
        id: "T-06",
        title: "Recibos por correo",
        state: "pendiente",
        step: "espera a T-04",
        sessions: 0,
        time: "0:00:00",
        issue: issue(26),
        pull: null,
      },
    ]);
    expect(result.closed).toEqual([
      {
        version: "v0.1.0",
        number: 1,
        title: "Catálogo",
        date: "2026-12-10T18:00:00Z",
        url: "https://github.com/ejemplo/tienda/releases/tag/v0.1.0",
      },
    ]);
  });

  it("una corrección pendiente con el hito N y su seguimiento cerrados: solo sus tareas", async () => {
    const result = await detail(await recordedApp(), "ejemplo/clima");
    expect(result.milestone).toEqual({ number: 1, title: "Corrección", correction: true });
    // T-01 a T-03 son del hito 1 (milestone 1): no salen. T-04 y T-05 son de la corrección.
    expect(
      result.tasks.map((task) => [task.id, task.issue?.number, task.title, task.state]),
    ).toEqual([
      ["T-04", 11, "Ordenar el pronóstico por fecha", "pendiente"],
      ["T-05", 12, "Unidades en Fahrenheit", "pendiente"],
    ]);
    expect(result.tasks.map((task) => task.pull)).toEqual([null, null]);
    expect(result.sessions).toEqual({ spent: 0, limit: null });
    // El hito 1 sigue en «Hitos cerrados».
    expect(result.closed.map((one) => [one.version, one.number, one.title])).toEqual([
      ["v0.1.0", 1, "Pronóstico"],
    ]);
  });

  it("blog: sin hito en curso, y sus hitos cerrados de más reciente a más antiguo", async () => {
    const result = await detail(await recordedApp(), "ejemplo/blog");
    expect(result.milestone).toBeNull();
    expect(result.tasks).toEqual([]);
    expect(result.sessions).toBeNull();
    expect(result.closed).toEqual([
      {
        version: "v0.2.0",
        number: 2,
        title: "Comentarios",
        date: "2026-12-05T18:00:00Z",
        url: "https://github.com/ejemplo/blog/releases/tag/v0.2.0",
      },
      {
        version: "v0.1.0",
        number: 1,
        title: "Entradas",
        date: "2026-11-15T18:00:00Z",
        url: "https://github.com/ejemplo/blog/releases/tag/v0.1.0",
      },
    ]);
    expect(result.notices).toEqual([]);
  });

  it("fotos: una fila que no se reconoce da el aviso con lo que falló y ninguna tarea inventada; las otras se leen", async () => {
    const result = await detail(await recordedApp(), "ejemplo/fotos");
    expect(result.milestone).toEqual({ number: 1, title: "Galería", correction: false });
    // T-02 («sin paso») y T-03 (una celda de menos) no se entienden: solo sale T-01.
    expect(result.tasks.map((task) => task.id)).toEqual(["T-01"]);
    expect(result.notices).toHaveLength(1);
    expect(result.notices[0]).toMatchObject({
      code: "formato-no-reconocido",
      title: "Formato de Menairos no reconocido",
    });
    expect(result.notices[0]?.details.join("\n")).toMatch(/atascada/);
  });

  it("recetas: sin rama director, un hito con todo hecho y sin hitos cerrados", async () => {
    const result = await detail(await recordedApp(), "ejemplo/recetas");
    expect(result.tasks.map((task) => task.state)).toEqual(["hecha", "hecha", "hecha"]);
    expect(result.sessions).toEqual({ spent: 4, limit: null });
    expect(result.closed).toEqual([]);
  });

  it("acepta el repo con otras mayúsculas y devuelve el de la lista", async () => {
    const result = await detail(await recordedApp(), "Ejemplo/TIENDA");
    expect(result.repo).toBe("ejemplo/tienda");
  });

  it("404 repo-fuera-de-la-lista si no está en la lista, aunque exista", async () => {
    const app = await recordedApp(["ejemplo/tienda"]);
    for (const repo of ["ejemplo/clima", "ejemplo/no-existe", "otro/tienda"]) {
      const response = await get(app, `/api/proyectos/${repo}`);
      expect(response.status, repo).toBe(404);
      const body = (await response.json()) as ApiError;
      expect(body.error).toBe("repo-fuera-de-la-lista");
      expect(body.detalle).not.toContain(repo);
    }
  });

  it("sin lista de repos, todo repo está fuera de la lista", async () => {
    const app = createApp({
      port: PORT,
      github: createGitHub({ recordings: RECORDINGS }),
      repoListPath: listPath,
    });
    const response = await get(app, "/api/proyectos/ejemplo/tienda");
    expect(response.status).toBe(404);
    expect(((await response.json()) as ApiError).error).toBe("repo-fuera-de-la-lista");
  });

  it("500 lista-no-legible si la lista existe y no se entiende", async () => {
    await writeFile(listPath, "esto no es un repo\n");
    const app = createApp({
      port: PORT,
      github: createGitHub({ recordings: RECORDINGS }),
      repoListPath: listPath,
    });
    const response = await get(app, "/api/proyectos/ejemplo/tienda");
    expect(response.status).toBe(500);
    expect(((await response.json()) as ApiError).error).toBe("lista-no-legible");
  });

  it("502 con el motivo si el repo no se pudo leer", async () => {
    const app = await recordedApp(["ejemplo/borrado"]);
    const response = await get(app, "/api/proyectos/ejemplo/borrado");
    expect(response.status).toBe(502);
    const body = (await response.json()) as RepoError;
    expect(body.error).toBe("repo-no-encontrado");
    expect(body.detalle).toContain("ejemplo/borrado");
  });

  it("502 github-no-responde, gh-sin-sesion y gh-no-instalado, como en el resumen", async () => {
    const failures = [
      [{ kind: "no-response", detail: "tiempo agotado" }, "github-no-responde"],
      [{ kind: "http", status: 500 }, "github-no-responde"],
      [{ kind: "no-session" }, "gh-sin-sesion"],
      [{ kind: "not-installed" }, "gh-no-instalado"],
    ] as const;
    for (const [failure, code] of failures) {
      const github: GitHub = {
        getJson: async (): Promise<GitHubResult<unknown>> => ({ ok: false, failure }),
        getText: async () => ({ ok: false, failure }),
      };
      const app = await recordedApp(["ejemplo/tienda"], github);
      const response = await get(app, "/api/proyectos/ejemplo/tienda");
      expect(response.status, code).toBe(502);
      expect(((await response.json()) as ApiError).error).toBe(code);
    }
  });

  it("solo GET y solo el Host del panel, como el resto", async () => {
    const app = await recordedApp(["ejemplo/tienda"]);
    const post = await app.request(`http://${HOST}/api/proyectos/ejemplo/tienda`, {
      method: "POST",
      headers: { host: HOST },
    });
    expect(post.status).toBe(405);
    const other = await app.request(`http://${HOST}/api/proyectos/ejemplo/tienda`, {
      headers: { host: "ejemplo.org" },
    });
    expect(other.status).toBe(403);
  });

  it("lee la caché del resumen: pedir el detalle no vuelve a leer el repo", async () => {
    let reads = 0;
    const inner = createGitHub({ recordings: RECORDINGS });
    const github: GitHub = {
      getJson: async (method, route) => {
        if (route === "repos/ejemplo/tienda") {
          reads += 1;
        }
        return inner.getJson(method, route);
      },
      getText: inner.getText,
    };
    const app = await recordedApp(["ejemplo/tienda"], github);
    await summary(app);
    await detail(app, "ejemplo/tienda");
    await detail(app, "ejemplo/tienda");
    expect(reads).toBe(1);
  });
});

describe("más de 100 elementos en dos páginas", () => {
  const base = "repos/ejemplo/paginas";
  const APP = { login: "menairos-agente[bot]", id: 362780672, type: "Bot" };
  const USER = { login: "ejemplo-persona", id: 9200001, type: "User" };
  /** The owner of `ejemplo/paginas`: the issues of task and the milestones are his. */
  const OWNER = { login: "ejemplo", id: 9200000, type: "User" };

  async function record(route: string, data: unknown, extension = "json") {
    const file = path.join(folder, "respuestas", `${route.replace("?", "@")}.${extension}`);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, JSON.stringify(data));
  }

  const filler = (start: number, make: (n: number) => unknown) =>
    Array.from({ length: 100 }, (_, index) => make(start + index));
  const issue = (number: number, extra: Record<string, unknown> = {}) => ({
    number,
    title: `Issue ${number}`,
    state: "closed",
    user: USER,
    labels: [],
    milestone: null,
    body: "",
    created_at: "2026-12-01T09:00:00Z",
    updated_at: "2026-12-01T09:00:00Z",
    ...extra,
  });
  const pull = (number: number, extra: Record<string, unknown> = {}) => ({
    number,
    title: `PR ${number}`,
    state: "closed",
    user: USER,
    labels: [],
    body: "",
    head: { ref: `feat/x${number}`, sha: "b".repeat(40) },
    created_at: "2026-12-01T09:00:00Z",
    updated_at: "2026-12-01T09:00:00Z",
    merged_at: null,
    ...extra,
  });
  const release = (n: number, date: string, hito: number) => ({
    tag_name: `v0.${n}.0`,
    body: `Cierre del hito ${hito}: Hito ${hito} de relleno`,
    draft: false,
    author: APP,
    published_at: date,
    created_at: date,
  });
  const MARK =
    "<!-- menairos:comentario tipo=seguimiento hito=1 tarea=cierre papel=seguimiento intento=1 ejecucion=1 huella=1a2b3c4d5e6f7081 -->";

  /** Page 1 has 100 elements of other things; the hito, its tasks and its PR are only in page 2. */
  async function recordRepo() {
    await record(base, { full_name: "ejemplo/paginas" });
    await record(`${base}/milestones?state=all&per_page=100`, [
      {
        number: 1,
        title: "Hito 1 — Páginas",
        state: "open",
        // Sin marca: la del milestone de un hito no existe; la lleva solo el de una corrección.
        description: "Páginas de relleno.",
        creator: OWNER,
      },
    ]);
    const inMilestone = { number: 1, title: "Hito 1 — Páginas" };
    await record(
      `${base}/issues?state=all&per_page=100`,
      filler(1, (number) => issue(number)),
    );
    await record(`${base}/issues?state=all&per_page=100&page=2`, [
      issue(101, {
        title: "Seguimiento del hito 1",
        state: "open",
        user: APP,
        milestone: inMilestone,
        body: [
          MARK,
          "### Seguimiento del hito 1",
          "",
          "| Tarea | Estado | Paso | Sesiones | Tiempo |",
          "| --- | --- | --- | ---: | ---: |",
          "| T-01 · #102 | en revisión | PR #103 en revisión | 2 | 0:10:00 |",
          "",
          "### Avisos",
          "",
          "- Ninguno.",
        ].join("\n"),
      }),
      issue(102, {
        title: "T-01 · Tarea de la segunda página",
        state: "open",
        user: OWNER,
        milestone: inMilestone,
        body: "Tarea.\n\n<!-- menairos:tarea=T-01 hito=1 huella=a1a1a1a1a1a1a1a1 -->",
      }),
      issue(103, {
        title: "feat: tarea de la segunda página",
        state: "open",
        user: APP,
        pull_request: { html_url: "x" },
      }),
    ]);
    await record(
      `${base}/pulls?state=all&per_page=100`,
      filler(1, (number) => pull(number)),
    );
    await record(`${base}/pulls?state=all&per_page=100&page=2`, [
      pull(103, {
        title: "feat: tarea de la segunda página",
        state: "open",
        user: APP,
        body: "Closes #102",
        head: { ref: "feat/h1-segunda", sha: "c".repeat(40) },
      }),
    ]);
    await record(`${base}/issues/comments?per_page=100`, []);
    // 100 releases de relleno en la primera página (de otro autor) y el cierre del hito 0 en la segunda.
    await record(
      `${base}/releases?per_page=100`,
      filler(1, (n) => ({ ...release(n, "2026-11-01T00:00:00Z", 9), author: USER })),
    );
    await record(`${base}/releases?per_page=100&page=2`, [release(500, "2026-11-20T00:00:00Z", 7)]);
    await record(`${base}/actions/runs?per_page=100`, { total_count: 0, workflow_runs: [] });
    await record(`${base}/actions/variables/MENAIROS_PAUSA`, {}, "404.json");
    await record(`${base}/contents/docs/director?ref=director`, {}, "404.json");
    // El hito 1 existe (su `hito-1.tareas.yaml`) y no hay `menairos.toml`: los valores por defecto.
    await record(`${base}/contents/docs/specs`, [
      { name: "hito-1.tareas.yaml", type: "file", path: "docs/specs/hito-1.tareas.yaml" },
    ]);
    await record(`${base}/contents/menairos.toml`, {}, "404.json");
    // Los documentos del detalle (T-05): ni ADR, ni especificación, ni `hitos.md`.
    await record(`${base}/contents/docs/decisiones`, {}, "404.json");
    await record(`${base}/contents/docs/hitos.md`, {}, "404.json");
    await record(`${base}/contents/docs/specs/hito-1.md`, {}, "404.json");
    await record(`${base}/commits/${"c".repeat(40)}/check-runs?per_page=100`, {
      total_count: 0,
      check_runs: [],
    });
  }

  const pagedApp = () =>
    createApp({
      port: PORT,
      github: createGitHub({ recordings: path.join(folder, "respuestas") }),
      repoListPath: listPath,
      now: () => NOW,
    });

  it("una tarea del hito en curso cuyo issue y cuyo PR solo están en la segunda página sale con sus enlaces", async () => {
    await recordRepo();
    await writeFile(listPath, "ejemplo/paginas\n");
    const result = await detail(pagedApp(), "ejemplo/paginas");
    expect(result.milestone).toEqual({ number: 1, title: "Páginas", correction: false });
    expect(result.tasks).toEqual([
      {
        id: "T-01",
        title: "Tarea de la segunda página",
        state: "en revisión",
        step: "PR #103 en revisión",
        sessions: 2,
        time: "0:10:00",
        issue: { number: 102, url: "https://github.com/ejemplo/paginas/issues/102" },
        pull: { number: 103, url: "https://github.com/ejemplo/paginas/pull/103", state: "open" },
      },
    ]);
    // Y la release de cierre que solo está en la segunda página de releases.
    expect(result.closed.map((one) => [one.version, one.number])).toEqual([["v0.500.0", 7]]);
    const resumen = await summary(pagedApp());
    expect(resumen.projects).toEqual([
      project({
        repo: "ejemplo/paginas",
        milestone: { number: 1, title: "Páginas", correction: false },
        tasksTotal: 1,
        taskStates: ["en revisión"],
        sessions: { spent: 2, limit: null },
      }),
    ]);
  });

  it("si falla la segunda página de releases, falla el repo con 502 y no sale una lista a medias", async () => {
    await recordRepo();
    await rm(path.join(folder, "respuestas", `${base}/releases@per_page=100&page=2.json`));
    await writeFile(listPath, "ejemplo/paginas\n");
    const response = await get(pagedApp(), "/api/proyectos/ejemplo/paginas");
    expect(response.status).toBe(502);
    expect(((await response.json()) as ApiError).error).toBe("github-no-responde");
  });
});
