// T-08 (H-08 a H-10): el panel lee las respuestas REALES de `web/respuestas-reales/` (dos repos públicos de
// Pedro, grabados el 2027-01-01 a las 18:00:21 UTC) y enseña lo que dice la tabla «Lo que se ve a esa
// hora» de su README. Esas respuestas no se cambian. Lo que se comprueba está escrito a mano desde esa
// tabla y desde los ficheros grabados, no calculado con el código que se prueba.
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ProjectDetail, Summary } from "../shared/api.ts";
import { createApp } from "./app.ts";
import { createGitHub } from "./github.ts";
import { interpretRepo } from "./interpret.ts";
import { readRepo } from "./read-repo.ts";

const REAL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../respuestas-reales");
const PORT = 4317;
const HOST = `127.0.0.1:${PORT}`;
const PANEL = "pdromer0/panel-menairos";
const PRUEBA = "pdromer0/menairos-prueba";

let folder: string;
let now: number;

beforeEach(async () => {
  folder = await mkdtemp(path.join(os.tmpdir(), "reales-"));
  // El reloj es la hora que dice el README («el 2027-01-01 a las 18:00:21 UTC»): si se regraban, se
  // cambia allí y aquí se sigue.
  const readme = await readFile(path.join(REAL, "README.md"), "utf8");
  const stamp = /el (\d{4}-\d{2}-\d{2}) a las (\d{2}:\d{2}:\d{2}) UTC/.exec(readme);
  expect(stamp).not.toBeNull();
  now = Date.parse(`${stamp?.[1]}T${stamp?.[2]}Z`);
  expect(new Date(now).toISOString()).toBe("2027-01-01T18:00:21.000Z");
});

afterEach(async () => {
  await rm(folder, { recursive: true, force: true });
});

async function app(repos: string[]) {
  const list = path.join(folder, "repos");
  await writeFile(list, `${repos.join("\n")}\n`);
  return createApp({
    port: PORT,
    github: createGitHub({ recordings: REAL }),
    repoListPath: list,
    now: () => now,
  });
}

async function summary(repos: string[]): Promise<Summary> {
  const response = await (await app(repos)).request(`http://${HOST}/api/resumen`, {
    headers: { host: HOST },
  });
  expect(response.status).toBe(200);
  return (await response.json()) as Summary;
}

async function detail(repo: string): Promise<ProjectDetail> {
  const response = await (await app([repo])).request(`http://${HOST}/api/proyectos/${repo}`, {
    headers: { host: HOST },
  });
  expect(response.status).toBe(200);
  return (await response.json()) as ProjectDetail;
}

/** La lectura de un repo grabado y lo que el intérprete saca de ella, con el reloj fijado. */
async function interpreted(repo: string) {
  const outcome = await readRepo(createGitHub({ recordings: REAL }), repo);
  expect(outcome.ok).toBe(true);
  if (!outcome.ok) {
    throw new Error(outcome.error.error);
  }
  return interpretRepo({ repo, folder: null, data: outcome.value, now });
}

/** Lo que le toca a Pedro, sin lo que cambia con el texto: tipo, referencia y desde cuándo. */
const brief = (toca: Summary["toca"]) =>
  toca.map((item) => [item.repo, item.type, item.reference, item.since]);

describe("las respuestas reales: pdromer0/panel-menairos", () => {
  it("el Hito 1 en curso, con 6 de 7 tareas hechas y T-06 esperando a Pedro", async () => {
    const { projects, repos } = await summary([PANEL]);
    expect(repos[0]).toMatchObject({ repo: PANEL, error: null, notices: [] });
    expect(projects).toHaveLength(1);
    expect(projects[0]).toMatchObject({
      repo: PANEL,
      milestone: {
        number: 1,
        title: "Lo que me toca y cómo va cada proyecto",
        correction: false,
      },
      tasksDone: 6,
      tasksTotal: 7,
      // El orden de la tabla de seguimiento: T-07 va antes que T-06.
      taskStates: ["hecha", "hecha", "hecha", "hecha", "hecha", "hecha", "esperando a Pedro"],
      tocaCount: 1,
    });
  });

  it("solo le toca la «Prueba del director» del issue #7, y nada más", async () => {
    const { toca } = await summary([PANEL]);
    expect(toca).toHaveLength(1);
    expect(toca[0]).toMatchObject({
      type: "prueba",
      repo: PANEL,
      reference: "T-06 · #7",
      url: `https://github.com/${PANEL}/issues/7`,
      command: `gh issue close 7 -R ${PANEL}`,
      note: "Cuando la hayas probado",
      // La fusión más reciente de las demás tareas: el PR #18 de T-07.
      since: "2027-01-01T17:31:42Z",
    });
  });

  it("las tareas de la tabla real, con su tiempo tal como está escrito y sus PR", async () => {
    const project = await detail(PANEL);
    expect(project.notices).toEqual([]);
    expect(
      project.tasks.map((task) => [task.id, task.issue?.number, task.step, task.time]),
    ).toEqual([
      ["T-01", 2, "PR #10 fusionado", "0:43:12"],
      ["T-02", 3, "PR #12 fusionado", "0:38:01"],
      ["T-03", 4, "PR #13 fusionado", "0:44:49"],
      ["T-04", 5, "PR #14 fusionado", "0:34:01"],
      ["T-05", 6, "PR #15 fusionado", "0:40:19"],
      ["T-07", 17, "PR #18 fusionado", "0:33:27"],
      ["T-06", 7, "modo manual: /implementar 7", "—"],
    ]);
    // El PR de cada tarea es el de su rama (no hay ningún «Closes #N» en sus cuerpos que lo diga).
    expect(project.tasks.map((task) => task.pull?.number ?? null)).toEqual([
      10,
      12,
      13,
      14,
      15,
      18,
      null,
    ]);
    expect(project.sessions).toMatchObject({ spent: 16 });
  });
});

describe("las respuestas reales: pdromer0/menairos-prueba", () => {
  it("el hito en curso es «Hito 2.1 — Corrección», solo con su tarea T-11", async () => {
    const { projects, repos } = await summary([PRUEBA]);
    expect(repos[0]).toMatchObject({ repo: PRUEBA, error: null, notices: [] });
    expect(projects[0]).toMatchObject({
      repo: PRUEBA,
      milestone: { number: 2, title: "Corrección", correction: true },
      tasksDone: 0,
      tasksTotal: 1,
      taskStates: ["esperando a Pedro"],
      tocaCount: 4,
    });
    // El detalle de `/api/proyectos/…` también lee `docs/specs/hito-2.md`, que no se grabó (se grabó con el
    // panel de T-07, que creía que el hito en curso era el 0): se mira la vista del proyecto, que es lo
    // mismo que el detalle menos los documentos.
    const { project } = await interpreted(PRUEBA);
    expect(project.milestone).toEqual({ number: 2, title: "Corrección", correction: true });
    expect(project.tasks).toMatchObject([
      {
        id: "T-11",
        state: "esperando a Pedro",
        step: "escalado",
        sessions: 4,
        time: "0:00:42",
        issue: { number: 83 },
      },
    ]);
  });

  it("le tocan el escalado #83, la fila «Otro» #109, el cierre del PR #104 y la pregunta del director", async () => {
    const { toca } = await summary([PRUEBA]);
    expect(brief(toca)).toEqual([
      [PRUEBA, "cierre", "PR #104", "2026-12-23T11:25:39Z"],
      [PRUEBA, "escalado", "T-11 · #83", "2026-12-29T17:07:38Z"],
      [PRUEBA, "otro", "T-02 · seguimiento #110", "2026-12-30T12:21:06Z"],
      [PRUEBA, "director", "siguiente.md", "2026-12-30T15:07:26Z"],
    ]);
    const byType = (type: string) => toca.find((item) => item.type === type);
    expect(byType("cierre")).toMatchObject({
      what: "Revisa el informe del hito 3 y apruébalo",
      url: `https://github.com/${PRUEBA}/pull/104`,
      command: `gh pr view 104 -R ${PRUEBA} --web`,
    });
    expect(byType("escalado")).toMatchObject({
      url: `https://github.com/${PRUEBA}/issues/83`,
      command: `gh issue edit 83 -R ${PRUEBA} --remove-label necesita-pedro`,
    });
    // La fila «Otro» sale del hito 4, que no es el hito en curso: lo que le toca sale de todos los
    // hitos activos. La nota es su «Paso», y el enlace va al seguimiento del hito 4 (#110).
    expect(byType("otro")).toMatchObject({
      what: "Te espera T-02 · Prueba v3.2.1 · El acta",
      url: `https://github.com/${PRUEBA}/issues/110`,
      command: null,
      note: "modo manual: /implementar 109 · desde aproximado",
    });
    expect(byType("director")).toMatchObject({
      what: "quitar o no la pausa; los bajos que apunta.",
      url: `https://github.com/${PRUEBA}/blob/director/docs/director/siguiente.md`,
    });
  });

  it("no hay nada más: ninguna parada, aunque haya tareas en curso o pendientes", async () => {
    const { toca } = await summary([PRUEBA]);
    expect(toca.map((item) => item.type)).not.toContain("parada");
    expect(toca.map((item) => item.type)).not.toContain("prueba");
    expect(toca.map((item) => item.type)).not.toContain("retenido");
    expect(toca).toHaveLength(4);
  });

  it("los hitos cerrados son los de sus releases: 5, 2 y 1", async () => {
    const { project } = await interpreted(PRUEBA);
    expect(project.closed.map((item) => item.number)).toEqual([5, 2, 1]);
  });
});

describe("las dos respuestas reales juntas", () => {
  it("la lista de Pedro es la suma de las dos, de lo que más espera a lo que menos", async () => {
    const { toca, repos } = await summary([PANEL, PRUEBA]);
    expect(repos.map((repo) => repo.error)).toEqual([null, null]);
    expect(brief(toca)).toEqual([
      [PRUEBA, "cierre", "PR #104", "2026-12-23T11:25:39Z"],
      [PRUEBA, "escalado", "T-11 · #83", "2026-12-29T17:07:38Z"],
      [PRUEBA, "otro", "T-02 · seguimiento #110", "2026-12-30T12:21:06Z"],
      [PRUEBA, "director", "siguiente.md", "2026-12-30T15:07:26Z"],
      [PANEL, "prueba", "T-06 · #7", "2027-01-01T17:31:42Z"],
    ]);
  });
});
