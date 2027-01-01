// The read of a repo for «lo que le toca»: every page of each list, only the routes that are needed, and
// a page that fails makes the whole repo fail. The pagination is also tried end to end, with recorded
// responses of more than 100 elements in two pages (written in a temporary folder, with the same file
// names as `web/respuestas/`).
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Summary } from "../shared/api.ts";
import { createApp } from "./app.ts";
import { createGitHub, type GitHub, type GitHubResult } from "./github.ts";
import { readPages } from "./paginate.ts";
import { readRepo } from "./read-repo.ts";

const APP = { login: "menairos-agente[bot]", id: 362780672, type: "Bot" };
const USER = { login: "ejemplo-persona", id: 9200001, type: "User" };
/** The owner of `ejemplo/…`: who publishes the issues of task and the milestones. */
const OWNER = { login: "ejemplo", id: 9200000, type: "User" };

describe("readPages", () => {
  /** A GitHub that answers each route with what `answers` says and remembers what was asked. */
  function stub(answers: Record<string, unknown>) {
    const asked: string[] = [];
    const github: GitHub = {
      getJson: vi.fn(async (method: string, route: string): Promise<GitHubResult<unknown>> => {
        expect(method).toBe("GET");
        asked.push(route);
        if (!(route in answers)) {
          return { ok: false, failure: { kind: "no-response", detail: "sin respuesta grabada" } };
        }
        const answer = answers[route];
        return answer instanceof Error
          ? { ok: false, failure: { kind: "http", status: 500 } }
          : { ok: true, data: answer };
      }),
      getText: vi.fn(),
    };
    return { github, asked };
  }
  const full = (start: number, count = 100) => Array.from({ length: count }, (_, i) => start + i);

  it("una lista de menos de 100 se lee en una página, sin pedir page", async () => {
    const { github, asked } = stub({ "repos/a/b/x?per_page=100": full(1, 99) });
    const result = await readPages(github, "repos/a/b/x?per_page=100");
    expect(result).toEqual({ ok: true, data: full(1, 99) });
    expect(asked).toEqual(["repos/a/b/x?per_page=100"]);
  });

  it("cada página es una lectura propia con &page=N y se para en la primera de menos de 100", async () => {
    const { github, asked } = stub({
      "repos/a/b/x?per_page=100": full(1),
      "repos/a/b/x?per_page=100&page=2": full(101),
      "repos/a/b/x?per_page=100&page=3": full(201, 7),
      "repos/a/b/x?per_page=100&page=4": full(301),
    });
    const result = await readPages(github, "repos/a/b/x?per_page=100");
    expect(result).toEqual({ ok: true, data: full(1, 207) });
    expect(asked).toEqual([
      "repos/a/b/x?per_page=100",
      "repos/a/b/x?per_page=100&page=2",
      "repos/a/b/x?per_page=100&page=3",
    ]);
  });

  it("con exactamente 100 pide la siguiente, y si viene vacía acaba", async () => {
    const { github, asked } = stub({
      "repos/a/b/x?per_page=100": full(1),
      "repos/a/b/x?per_page=100&page=2": [],
    });
    expect(await readPages(github, "repos/a/b/x?per_page=100")).toEqual({
      ok: true,
      data: full(1),
    });
    expect(asked).toHaveLength(2);
  });

  it("si falla una página, falla la lectura entera y no se enseña una lista a medias", async () => {
    const { github } = stub({
      "repos/a/b/x?per_page=100": full(1),
      "repos/a/b/x?per_page=100&page=2": new Error("500"),
    });
    expect(await readPages(github, "repos/a/b/x?per_page=100")).toEqual({
      ok: false,
      failure: { kind: "http", status: 500 },
    });
  });

  it("una respuesta que no es una lista falla", async () => {
    const { github } = stub({ "repos/a/b/x?per_page=100": { no: "lista" } });
    expect(await readPages(github, "repos/a/b/x?per_page=100")).toMatchObject({
      ok: false,
      failure: { kind: "no-response" },
    });
  });

  it("una lista que no acaba nunca falla, no se corta", async () => {
    const github: GitHub = {
      getJson: vi.fn(async () => ({ ok: true, data: full(1) }) as const),
      getText: vi.fn(),
    };
    expect(await readPages(github, "repos/a/b/x?per_page=100")).toMatchObject({
      ok: false,
      failure: { kind: "no-response", detail: "más de 100 páginas" },
    });
  });

  it("con `atLimit: stop`, una lista que no acaba nunca da lo leído en vez de fallar", async () => {
    const github: GitHub = {
      getJson: vi.fn(async () => ({ ok: true, data: full(1) }) as const),
      getText: vi.fn(),
    };
    const result = await readPages(github, "repos/a/b/x?per_page=100", { atLimit: "stop" });
    expect(result.ok).toBe(true);
    expect(result.ok ? result.data : []).toHaveLength(100 * 100);
  });

  it("`enough` termina antes de la última página", async () => {
    const { github, asked } = stub({
      "repos/a/b/x?per_page=100": full(1),
      "repos/a/b/x?per_page=100&page=2": full(101),
    });
    const result = await readPages(github, "repos/a/b/x?per_page=100", {
      enough: (items) => items.includes(5),
    });
    expect(result.ok).toBe(true);
    expect(asked).toEqual(["repos/a/b/x?per_page=100"]);
  });
});

describe("una lista de más de 100 elementos en dos páginas", () => {
  let folder: string;
  let listPath: string;

  beforeEach(async () => {
    folder = await mkdtemp(path.join(os.tmpdir(), "paginas-"));
    listPath = path.join(folder, "repos");
    await writeFile(listPath, "ejemplo/paginas\n");
  });

  afterEach(async () => {
    await rm(folder, { recursive: true, force: true });
  });

  async function record(route: string, data: unknown, extension = "json") {
    const file = path.join(folder, "respuestas", `${route.replace("?", "@")}.${extension}`);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, extension === "json" ? JSON.stringify(data) : String(data));
  }

  const base = "repos/ejemplo/paginas";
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
    closed_at: "2026-12-02T09:00:00Z",
    ...extra,
  });
  const filler = (start: number, make: (n: number) => unknown) =>
    Array.from({ length: 100 }, (_, i) => make(start + i));

  /** A repo whose lists have 100 elements on page 1 and what matters on page 2. */
  async function recordRepo() {
    await record(base, { full_name: "ejemplo/paginas" });
    await record(`${base}/milestones?state=all&per_page=100`, []);
    await record(`${base}/releases?per_page=100`, []);
    await record(
      `${base}/issues?state=all&per_page=100`,
      filler(1, (n) => issue(n)),
    );
    // Only in the second page: an escalated issue and, as an issue, the PR that is held.
    await record(`${base}/issues?state=all&per_page=100&page=2`, [
      issue(101, {
        title: "T-01 · Elegir la base de datos",
        state: "open",
        user: OWNER,
        labels: [{ name: "necesita-pedro" }],
        body: "Tarea.\n\n<!-- menairos:tarea=T-01 hito=1 huella=a1a1a1a1a1a1a1a1 -->",
        closed_at: null,
      }),
      issue(102, {
        title: "feat: algo",
        state: "open",
        user: APP,
        closed_at: null,
        pull_request: { html_url: "x", merged_at: null },
      }),
    ]);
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
      closed_at: "2026-12-02T09:00:00Z",
      merged_at: null,
      ...extra,
    });
    await record(
      `${base}/pulls?state=all&per_page=100`,
      filler(1, (n) => pull(n)),
    );
    await record(`${base}/pulls?state=all&per_page=100&page=2`, [
      pull(102, {
        title: "feat: algo",
        state: "open",
        user: APP,
        head: { ref: "feat/algo", sha: "c".repeat(40) },
        closed_at: null,
      }),
    ]);
    const comment = (id: number) => ({
      id,
      issue_url: `https://api.github.com/repos/ejemplo/paginas/issues/${id}`,
      user: USER,
      body: "hola",
      created_at: "2026-12-01T09:00:00Z",
    });
    await record(
      `${base}/issues/comments?per_page=100`,
      filler(1, (n) => comment(n)),
    );
    await record(`${base}/issues/comments?per_page=100&page=2`, [comment(101)]);
    // The label of #101 is in the second page of the events.
    const event = (id: number) => ({
      id,
      event: "labeled",
      label: { name: "otra" },
      actor: USER,
      issue: { number: id },
      created_at: "2026-12-01T09:00:00Z",
    });
    await record(
      `${base}/issues/events?per_page=100`,
      filler(1, (n) => event(n)),
    );
    await record(`${base}/issues/events?per_page=100&page=2`, [
      {
        id: 999,
        event: "labeled",
        label: { name: "necesita-pedro" },
        actor: APP,
        issue: { number: 101 },
        created_at: "2026-12-29T10:00:00Z",
      },
    ]);
    // The checks of the held PR, 100 in the first page and the ones that matter in the second.
    const checkRun = (id: number, extra: Record<string, unknown> = {}) => ({
      id,
      name: `otro-${id}`,
      status: "completed",
      conclusion: "success",
      started_at: "2026-12-29T08:00:00Z",
      completed_at: "2026-12-29T08:01:00Z",
      output: { title: null },
      app: { slug: "github-actions" },
      ...extra,
    });
    const checks = `${base}/commits/${"c".repeat(40)}/check-runs?per_page=100`;
    await record(checks, {
      total_count: 103,
      check_runs: filler(1, (n) => checkRun(n)),
    });
    await record(`${checks}&page=2`, {
      total_count: 103,
      check_runs: [
        checkRun(201, {
          name: "politica",
          conclusion: "failure",
          output: { title: "Retenido: toca un script" },
          app: { slug: "menairos-agente" },
          completed_at: "2026-12-29T09:00:00Z",
        }),
        checkRun(202, { name: "revision", app: { slug: "menairos-agente" } }),
        checkRun(203, { name: "ci" }),
      ],
    });
    await record(`${base}/contents/docs/director?ref=director`, {}, "404.json");
    // Los hitos que existen (H-09) y la configuración de Menairos (H-10).
    await record(`${base}/contents/docs/specs`, [
      { name: "hito-1.md", type: "file", path: "docs/specs/hito-1.md" },
      { name: "hito-1.tareas.yaml", type: "file", path: "docs/specs/hito-1.tareas.yaml" },
    ]);
    await record(`${base}/contents/menairos.toml`, {}, "404.json");
  }

  const app = () =>
    createApp({
      port: 4317,
      github: createGitHub({ recordings: path.join(folder, "respuestas") }),
      repoListPath: listPath,
      now: () => Date.parse("2026-12-30T12:00:00Z"),
    });

  async function summary(): Promise<Summary> {
    const response = await app().request("http://127.0.0.1:4317/api/resumen", {
      headers: { host: "127.0.0.1:4317" },
    });
    expect(response.status).toBe(200);
    return (await response.json()) as Summary;
  }

  it("lo que solo está en la segunda página de issues, PR, eventos y checks sale en la lista", async () => {
    await recordRepo();
    const { repos, toca } = await summary();
    expect(repos[0]?.error).toBeNull();
    expect(toca.map((item) => [item.type, item.reference, item.since])).toEqual(
      [
        ["escalado", "T-01 · #101", "2026-12-29T10:00:00Z"],
        ["retenido", "PR #102", "2026-12-29T09:00:00Z"],
      ].sort((a, b) => Date.parse(a[2] ?? "") - Date.parse(b[2] ?? "")),
    );
  });

  it("la lectura de GitHub es la de las páginas: issues, PR, comentarios, eventos y checks, las dos", async () => {
    await recordRepo();
    const asked: string[] = [];
    const inner = createGitHub({ recordings: path.join(folder, "respuestas") });
    const github: GitHub = {
      getJson: async (method, route) => {
        asked.push(route);
        return inner.getJson(method, route);
      },
      getText: inner.getText,
    };
    const outcome = await readRepo(github, "ejemplo/paginas");
    expect(outcome.ok).toBe(true);
    for (const route of [
      `${base}/issues?state=all&per_page=100&page=2`,
      `${base}/pulls?state=all&per_page=100&page=2`,
      `${base}/issues/comments?per_page=100&page=2`,
      `${base}/issues/events?per_page=100&page=2`,
      `${base}/commits/${"c".repeat(40)}/check-runs?per_page=100&page=2`,
    ]) {
      expect(asked, route).toContain(route);
    }
    // Nadie pidió una tercera página: la segunda tenía menos de 100.
    expect(asked.some((route) => route.endsWith("&page=3"))).toBe(false);
    expect(asked.every((route) => route.startsWith("repos/ejemplo/paginas"))).toBe(true);
  });

  it("si falla la segunda página de una lista, falla ese repo con su código, no sale una lista a medias", async () => {
    await recordRepo();
    await rm(path.join(folder, "respuestas", `${base}/issues@state=all&per_page=100&page=2.json`));
    const { repos, toca } = await summary();
    expect(repos[0]?.error).toMatchObject({ error: "github-no-responde" });
    expect(repos[0]?.notices).toEqual([]);
    expect(toca).toEqual([]);
  });

  it("una segunda página con error HTTP cae con ese error", async () => {
    await recordRepo();
    await rm(path.join(folder, "respuestas", `${base}/pulls@state=all&per_page=100&page=2.json`));
    await record(`${base}/pulls?state=all&per_page=100&page=2`, {}, "503.json");
    const { repos } = await summary();
    expect(repos[0]?.error?.detalle).toMatch(/HTTP 503/);
  });

  it("si la etiqueta no sale en 100 páginas de eventos, el repo se lee igual y el evento queda sin hora", async () => {
    await recordRepo();
    const inner = createGitHub({ recordings: path.join(folder, "respuestas") });
    const unrelated = Array.from({ length: 100 }, (_, index) => ({
      event: "labeled",
      label: { name: "otra" },
      issue: { number: 9000 + index },
      created_at: "2026-12-01T00:00:00Z",
    }));
    const github: GitHub = {
      getJson: async (method, route) =>
        route.includes("/issues/events?")
          ? ({ ok: true, data: unrelated } as const)
          : inner.getJson(method, route),
      getText: inner.getText,
    };
    const outcome = await readRepo(github, "ejemplo/paginas");
    expect(outcome.ok).toBe(true);
    const events = outcome.ok ? outcome.value.events : [];
    expect(events.some((event) => event.label === "necesita-pedro")).toBe(false);
  });

  it("las ejecuciones solo se leen en su primera página", async () => {
    await recordRepo();
    await record(`${base}/milestones?state=all&per_page=100`, [
      {
        number: 1,
        title: "Hito 1 — Páginas",
        state: "open",
        description: "Sin marca: el milestone de un hito la lleva solo en la corrección.",
        creator: OWNER,
      },
    ]);
    const run = (id: number) => ({
      id,
      status: "completed",
      conclusion: "success",
      updated_at: "2026-12-29T08:00:00Z",
    });
    await record(`${base}/actions/runs?per_page=100`, {
      total_count: 150,
      workflow_runs: filler(1, (n) => run(n)),
    });
    await record(`${base}/actions/variables/MENAIROS_PAUSA`, {}, "404.json");
    const asked: string[] = [];
    const inner = createGitHub({ recordings: path.join(folder, "respuestas") });
    const github: GitHub = {
      getJson: async (method, route) => {
        asked.push(route);
        return inner.getJson(method, route);
      },
      getText: inner.getText,
    };
    expect((await readRepo(github, "ejemplo/paginas")).ok).toBe(true);
    expect(asked).toContain(`${base}/actions/runs?per_page=100`);
    expect(asked.some((route) => route.includes("actions/runs") && /&page=\d+/.test(route))).toBe(
      false,
    );
  });

  it("un hito activo con su milestone cerrado también lee ejecuciones y pausa, por su issue de seguimiento", async () => {
    const tracking = (state: string) => ({
      number: 7,
      title: "Seguimiento del hito 1",
      state,
      user: APP,
      labels: [],
      milestone: null,
      body: "<!-- menairos:comentario tipo=seguimiento hito=1 tarea=cierre papel=seguimiento intento=1 ejecucion=1 huella=a1a1a1a1a1a1a1a1 -->\n\nSeguimiento.",
      created_at: "2026-12-01T09:00:00Z",
      updated_at: "2026-12-01T09:00:00Z",
      closed_at: state === "open" ? null : "2026-12-02T09:00:00Z",
    });
    const asked: string[] = [];
    const reading = async (state: string) => {
      asked.length = 0;
      await recordRepo();
      await record(`${base}/milestones?state=all&per_page=100`, [
        {
          number: 1,
          title: "Hito 1 — Páginas",
          state: "closed",
          description: "",
          creator: OWNER,
        },
      ]);
      await record(`${base}/releases?per_page=100`, []);
      await record(`${base}/issues?state=all&per_page=100`, [tracking(state)]);
      await record(`${base}/actions/runs?per_page=100`, { total_count: 0, workflow_runs: [] });
      await record(`${base}/actions/variables/MENAIROS_PAUSA`, {}, "404.json");
      const inner = createGitHub({ recordings: path.join(folder, "respuestas") });
      const github: GitHub = {
        getJson: async (method, route) => {
          asked.push(route);
          return inner.getJson(method, route);
        },
        getText: inner.getText,
      };
      await readRepo(github, "ejemplo/paginas");
      return asked.some((route) => route.includes("actions/runs"));
    };
    expect(await reading("open")).toBe(true);
    expect(await reading("closed")).toBe(false);
  });
});

describe("lo que se lee de los repos grabados", () => {
  const github = createGitHub({
    recordings: path.resolve(path.dirname(new URL(import.meta.url).pathname), "../../respuestas"),
  });

  it("sin hito en curso no se leen ejecuciones ni la pausa; con él, sí", async () => {
    const blog = await readRepo(github, "ejemplo/blog");
    expect(blog).toMatchObject({ ok: true, value: { runs: null, pause: null } });
    const clima = await readRepo(github, "ejemplo/clima");
    expect(clima).toMatchObject({ ok: true, value: { pause: "off" } });
  });

  it("la pausa: 404 es que no está, 403 que no se pudo leer", async () => {
    const notas = await readRepo(github, "ejemplo/notas");
    expect(notas).toMatchObject({ ok: true, value: { pause: "unreadable" } });
  });

  it("los eventos solo se leen con un issue abierto de la App con necesita-pedro", async () => {
    const tienda = await readRepo(github, "ejemplo/tienda");
    expect(tienda.ok && tienda.value.events.length).toBe(3);
    const clima = await readRepo(github, "ejemplo/clima");
    expect(clima.ok && clima.value.events).toEqual([]);
  });

  it("un repo que no existe es repo-no-encontrado y un 404 de otra ruta, no", async () => {
    expect(await readRepo(github, "ejemplo/borrado")).toMatchObject({
      ok: false,
      error: { error: "repo-no-encontrado" },
    });
  });

  it("los hitos que existen son los de docs/specs/hito-N.tareas.yaml, y menairos.toml da el modo y las plazas", async () => {
    const tienda = await readRepo(github, "ejemplo/tienda");
    expect(tienda).toMatchObject({
      ok: true,
      value: { specs: [1, 2], config: { defaultMode: "automatico", parallelism: 1 } },
    });
    const blog = await readRepo(github, "ejemplo/blog");
    expect(blog).toMatchObject({
      ok: true,
      value: { specs: [1, 2], config: { defaultMode: "automatico", parallelism: 1 } },
    });
  });

  /** El mismo GitHub de grabaciones, con una ruta que responde otra cosa. */
  function answering(route: string, result: GitHubResult<unknown>): GitHub {
    return {
      getJson: async (method, asked) => (asked === route ? result : github.getJson(method, asked)),
      getText: async (method, asked) =>
        asked === route ? (result as GitHubResult<string>) : github.getText(method, asked),
    };
  }

  it("sin la carpeta docs/specs (404) no hay ningún hito; otro error HTTP falla el repo", async () => {
    const route = "repos/ejemplo/tienda/contents/docs/specs";
    const missing = answering(route, { ok: false, failure: { kind: "http", status: 404 } });
    expect(await readRepo(missing, "ejemplo/tienda")).toMatchObject({
      ok: true,
      value: { specs: [] },
    });
    const broken = answering(route, { ok: false, failure: { kind: "http", status: 500 } });
    expect(await readRepo(broken, "ejemplo/tienda")).toMatchObject({
      ok: false,
      error: { error: "github-no-responde" },
    });
  });

  it("solo son hitos los ficheros hito-N.tareas.yaml: ni el .md, ni una carpeta, ni otro nombre", async () => {
    const route = "repos/ejemplo/tienda/contents/docs/specs";
    const listing = [
      { name: "hito-3.md", type: "file" },
      { name: "hito-3.tareas.yaml", type: "file" },
      { name: "hito-4.tareas.yaml", type: "dir" },
      { name: "hito-5.tareas.yml", type: "file" },
      { name: "hito-x.tareas.yaml", type: "file" },
      { name: "hito-10.tareas.yaml", type: "file" },
      { name: "hito-2.tareas.yaml.bak", type: "file" },
    ];
    const outcome = await readRepo(answering(route, { ok: true, data: listing }), "ejemplo/tienda");
    expect(outcome).toMatchObject({ ok: true, value: { specs: [3, 10] } });
  });

  it("menairos.toml: 404 son los valores por defecto; su modo y sus plazas se leen; uno que no vale avisa", async () => {
    const route = "repos/ejemplo/tienda/contents/menairos.toml";
    const toml = '[modo]\ndefecto = "manual"\n\n[autonomia]\nparalelismo = 3\n';
    expect(
      await readRepo(answering(route, { ok: true, data: toml }), "ejemplo/tienda"),
    ).toMatchObject({
      ok: true,
      value: { config: { defaultMode: "manual", parallelism: 3 }, configProblems: [] },
    });
    const missing = answering(route, { ok: false, failure: { kind: "http", status: 404 } });
    expect(await readRepo(missing, "ejemplo/recetas")).toMatchObject({
      ok: true,
      value: { config: { defaultMode: "automatico", parallelism: 1 } },
    });
    const bad = await readRepo(
      answering(route, { ok: true, data: "[autonomia]\nparalelismo = 0\n" }),
      "ejemplo/tienda",
    );
    expect(bad).toMatchObject({ ok: true, value: { config: { parallelism: 1 } } });
    expect(bad.ok && bad.value.configProblems).toHaveLength(1);
    const broken = answering(route, { ok: false, failure: { kind: "http", status: 500 } });
    expect(await readRepo(broken, "ejemplo/tienda")).toMatchObject({ ok: false });
  });

  it.each([
    ["1", "on"],
    ["", "off"],
    ["0", "invalid"],
    ["true", "invalid"],
    ["2", "invalid"],
    [" 1", "invalid"],
    ["1 ", "invalid"],
  ])("MENAIROS_PAUSA con el valor «%s» es la pausa «%s»", async (value, pause) => {
    const route = "repos/ejemplo/clima/actions/variables/MENAIROS_PAUSA";
    const github = answering(route, { ok: true, data: { name: "MENAIROS_PAUSA", value } });
    expect(await readRepo(github, "ejemplo/clima")).toMatchObject({ ok: true, value: { pause } });
  });

  it("MENAIROS_PAUSA que no existe (404) es sin pausa; que no se puede leer (403), no ilegible de valor", async () => {
    const route = "repos/ejemplo/clima/actions/variables/MENAIROS_PAUSA";
    const none = answering(route, { ok: false, failure: { kind: "http", status: 404 } });
    expect(await readRepo(none, "ejemplo/clima")).toMatchObject({
      ok: true,
      value: { pause: "off" },
    });
    const denied = answering(route, { ok: false, failure: { kind: "http", status: 403 } });
    expect(await readRepo(denied, "ejemplo/clima")).toMatchObject({
      ok: true,
      value: { pause: "unreadable" },
    });
  });
});
