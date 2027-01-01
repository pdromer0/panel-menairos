// H-15 (T-09): el hito 0 es un hito como los demás (hito-1.md, «Formatos de Menairos 3.2.1», «Hitos y
// milestones»): en curso, cerrado, con su corrección «Hito 0.1 — Corrección», su especificación
// `hito-0.md` y su `seguimiento.json`, el servidor lo da entero y sin aviso. Sobre las respuestas
// grabadas de `ejemplo/cero`, cambiadas en cada caso; lo que se espera está escrito a mano.
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ProjectDetail, Summary } from "../shared/api.ts";
import { createApp } from "./app.ts";
import { createGitHub } from "./github.ts";
import { read } from "./testing/interpreted.ts";
import { NOW, RECORDINGS, recordedClosings } from "./testing/recorded.ts";

describe("H-15: el hito 0 en la interpretación", () => {
  it("la corrección «Hito 0.1 — Corrección» es el hito en curso, con el número 0", async () => {
    const { project, notices, items } = await read("ejemplo/cero");
    expect(project.milestone).toEqual({ number: 0, title: "Corrección", correction: true });
    expect(project.tasks.map((task) => [task.id, task.state, task.issue?.number])).toEqual([
      ["T-04", "pendiente", 11],
    ]);
    expect(notices).toEqual([]);
    expect(items).toEqual([]);
  });

  it("el hito 0 en curso (su PR de cierre sin fusionar) es el hito en curso, con las tres tareas hechas", async () => {
    const { project, notices } = await read("ejemplo/cero", (data) => {
      data.pulls = data.pulls.filter((item) => item.headRef !== "chore/h0-cierre");
    });
    expect(project.milestone).toEqual({ number: 0, title: "Cimientos", correction: false });
    expect(project.tasks.map((task) => [task.id, task.state])).toEqual([
      ["T-01", "hecha"],
      ["T-02", "hecha"],
      ["T-03", "hecha"],
    ]);
    // La tabla del seguimiento lleva también T-04, de la corrección: no sale entre las del hito.
    expect(project.sessions).toEqual({ spent: 4, limit: null });
    expect(notices).toEqual([]);
  });

  it("el hito 0 cerrado sale en «Hitos cerrados», con su versión, su título y su enlace", async () => {
    const { project } = await read("ejemplo/cero");
    expect(project.closed).toEqual([
      {
        version: "v0.1.0",
        number: 0,
        title: "Cimientos",
        date: "2026-12-20T18:00:00Z",
        url: "https://github.com/ejemplo/cero/releases/tag/v0.1.0",
      },
    ]);
  });

  it("con la corrección hecha y el hito 0 cerrado no hay hito en curso, y el 0 sigue cerrado", async () => {
    const { project, notices } = await read("ejemplo/cero", (data) => {
      data.issues = data.issues.map((item) =>
        item.number === 1
          ? {
              ...item,
              body: item.body.replace(
                "| pendiente | modo manual: /implementar 11 | 0 | — |",
                "| hecha | PR #12 fusionado | 1 | 0:03:00 |",
              ),
            }
          : item,
      );
    });
    expect(project.milestone).toBeNull();
    expect(project.closed.map((one) => one.number)).toEqual([0]);
    expect(notices).toEqual([]);
  });

  it("sin su hito-0.tareas.yaml, el hito 0 no existe (como cualquier otro)", async () => {
    const { project } = await read("ejemplo/cero", (data) => {
      data.specs = [];
    });
    expect(project.milestone).toBeNull();
  });
});

describe("H-15 y H-13 por la API", () => {
  let folder: string;
  let listPath: string;

  beforeEach(async () => {
    folder = await mkdtemp(path.join(os.tmpdir(), "hito-cero-"));
    listPath = path.join(folder, "repos");
  });

  afterEach(async () => {
    await rm(folder, { recursive: true, force: true });
  });

  async function get<T>(repos: string[], route: string): Promise<T> {
    await writeFile(listPath, `${repos.join("\n")}\n`);
    const app = createApp({
      port: 4317,
      github: createGitHub({ recordings: RECORDINGS }),
      repoListPath: listPath,
      now: () => NOW,
    });
    const response = await app.request(`http://127.0.0.1:4317${route}`, {
      headers: { host: "127.0.0.1:4317" },
    });
    expect(response.status, route).toBe(200);
    return (await response.json()) as T;
  }

  it("/api/resumen: el proyecto del hito 0 lleva el 0 y ningún aviso, ni nada que le toque a Pedro", async () => {
    const summary = await get<Summary>(["ejemplo/cero"], "/api/resumen");
    expect(summary.repos.map((one) => [one.repo, one.error, one.notices])).toEqual([
      ["ejemplo/cero", null, []],
    ]);
    expect(summary.toca).toEqual([]);
    expect(summary.projects).toEqual([
      {
        repo: "ejemplo/cero",
        milestone: { number: 0, title: "Corrección", correction: true },
        tasksDone: 0,
        tasksTotal: 1,
        taskStates: ["pendiente"],
        // seguimiento.json es del hito 0 y no lleva limite_sesiones: sin límite.
        sessions: { spent: 0, limit: null },
        tocaCount: 0,
      },
    ]);
  });

  it("/api/proyectos/ejemplo/cero: el 0 en el hito, en la especificación, en los ADR y en los cerrados", async () => {
    const detail = await get<ProjectDetail>(["ejemplo/cero"], "/api/proyectos/ejemplo/cero");
    expect(detail.milestone).toEqual({ number: 0, title: "Corrección", correction: true });
    expect(detail.notices).toEqual([]);
    expect(detail.closed.map((one) => [one.version, one.number, one.title])).toEqual([
      ["v0.1.0", 0, "Cimientos"],
    ]);
    expect(detail.specification).toMatchObject({
      hito: 0,
      path: "docs/specs/hito-0.md",
      url: "https://github.com/ejemplo/cero/blob/HEAD/docs/specs/hito-0.md",
    });
    expect(detail.specification?.objective).toMatch(/^Dejar el proyecto listo/);
    expect(detail.specification?.exitCriteria).toMatch(/^- El proyecto arranca/);
    expect(detail.decisions.map((one) => [one.number, one.title, one.path])).toEqual([
      [0, "Partir de cero", "docs/decisiones/0000-partir-de-cero.md"],
    ]);
    expect(detail.sessions).toEqual({ spent: 0, limit: null });
  });

  it("H-13: ejemplo/blog lleva una release de parche del dueño y no da aviso ni la cuenta como cerrada", async () => {
    const detail = await get<ProjectDetail>(["ejemplo/blog"], "/api/proyectos/ejemplo/blog");
    expect(detail.notices).toEqual([]);
    // Lo propio de esta tarea: la de parche (v0.2.1) no sale. Lo demás sale de las releases grabadas de cierre.
    expect(detail.closed.map((one) => one.version)).not.toContain("v0.2.1");
    expect(detail.closed.map((one) => [one.version, one.number])).toEqual(
      await recordedClosings("ejemplo/blog"),
    );
  });
});
