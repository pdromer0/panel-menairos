// What the interpreter says of the project itself (T-04): the PR of a task, the hitos closed by their
// releases, the limit of sessions and the warnings, over the recorded repos with one thing changed.
import { describe, expect, it } from "vitest";
import { interpretRepo } from "./interpret.ts";
import type { PullRecord, ReleaseRecord, RepoData } from "./repo-data.ts";
import { loadRecorded, NOW } from "./testing/recorded.ts";

const APP = { login: "menairos-agente[bot]", type: "Bot" };
const USER = { login: "ejemplo-persona", type: "User" };
const OWNER = { login: "ejemplo", type: "User" };

async function view(repo: string, change: (data: RepoData) => void = () => {}) {
  const data = await loadRecorded(repo);
  change(data);
  return interpretRepo({ repo, folder: null, data, now: NOW });
}

const pull = (number: number, extra: Partial<PullRecord> = {}): PullRecord => ({
  number,
  title: `PR ${number}`,
  open: false,
  author: APP,
  labels: [],
  body: "",
  headRef: `feat/x${number}`,
  headRepo: "ejemplo/tienda",
  headSha: "",
  mergedAt: null,
  createdAt: "2026-12-01T09:00:00Z",
  updatedAt: "2026-12-01T09:00:00Z",
  ...extra,
});

const release = (tag: string, body: string, extra: Partial<ReleaseRecord> = {}): ReleaseRecord => ({
  tag,
  body,
  author: APP,
  draft: false,
  date: "2026-12-15T10:00:00Z",
  ...extra,
});

describe("el PR de una tarea", () => {
  /**
   * The pull request of T-03 of tienda (#23): it has none in the recordings. It is the one of its branch
   * (`Rama` of the issue), whatever its body says.
   */
  const pullOf = async (pulls: PullRecord[], repo = "ejemplo/tienda") => {
    const result = await view(repo, (data) => {
      data.pulls = [...data.pulls, ...pulls.map((one) => ({ ...one, headRef: "feat/h2-t-03" }))];
    });
    return result.project.tasks.find((task) => task.issue?.number === 23)?.pull ?? null;
  };

  it("sin PR que la cierre, la tarea no lleva ninguno", async () => {
    expect(await pullOf([])).toBeNull();
  });

  it("el PR de la App que la cierra, con su estado", async () => {
    expect(await pullOf([pull(40, { open: true, body: "Closes #23" })])).toEqual({
      number: 40,
      url: "https://github.com/ejemplo/tienda/pull/40",
      state: "open",
    });
    expect(
      (await pullOf([pull(41, { mergedAt: "2026-12-29T10:00:00Z", body: "Fixes #23" })]))?.state,
    ).toBe("merged");
    expect((await pullOf([pull(42, { body: "Resolves #23" })]))?.state).toBe("closed");
  });

  it("un PR de otra persona que dice «Closes #23» no cuenta: solo vale lo de la App", async () => {
    expect(await pullOf([pull(43, { open: true, author: USER, body: "Closes #23" })])).toBeNull();
    expect(
      await pullOf([
        pull(44, { open: true, author: { ...APP, type: "User" }, body: "Closes #23" }),
      ]),
    ).toBeNull();
  });

  it("entre varios, el abierto; si no, el fusionado; si no, el cerrado; y el de número más alto", async () => {
    const closed = pull(50, { body: "Closes #23" });
    const closedLater = pull(51, { body: "Closes #23" });
    const merged = pull(52, { mergedAt: "2026-12-20T10:00:00Z", body: "Closes #23" });
    const open = pull(49, { open: true, body: "Closes #23" });
    expect((await pullOf([closed, closedLater]))?.number).toBe(51);
    expect((await pullOf([closed, merged, closedLater]))?.number).toBe(52);
    expect((await pullOf([merged, open, closedLater]))?.number).toBe(49);
    const openLater = pull(53, { open: true, body: "Closes #23" });
    expect((await pullOf([open, openLater, merged]))?.number).toBe(53);
  });

  it("el PR que nombra su «Paso» vale aunque su cuerpo no cierre el issue", async () => {
    // T-02 de tienda: su fila dice «PR #28 retenido por politica» y el PR #28 cierra #22.
    const result = await view("ejemplo/tienda", (data) => {
      data.pulls = data.pulls.map((one) =>
        one.number === 28 ? { ...one, body: "sin cierre" } : one,
      );
    });
    const task = result.project.tasks.find((one) => one.id === "T-02");
    expect(task?.pull).toMatchObject({ number: 28, state: "open" });
  });

  it("un PR que no existe en la lectura (lo nombra el paso) no inventa un enlace", async () => {
    const result = await view("ejemplo/tienda", (data) => {
      data.pulls = data.pulls.filter((one) => one.number !== 27);
    });
    expect(result.project.tasks.find((one) => one.id === "T-01")?.pull).toBeNull();
  });
});

describe("los hitos cerrados", () => {
  const closedOf = async (releases: ReleaseRecord[], repo = "ejemplo/blog") =>
    (
      await view(repo, (data) => {
        data.releases = releases;
      })
    ).project.closed;

  it("de más reciente a más antiguo, por fecha de publicación", async () => {
    const closed = await closedOf([
      release("v0.1.0", "Cierre del hito 1: Uno", { date: "2026-10-01T00:00:00Z" }),
      release("v0.3.0", "Cierre del hito 3: Tres", { date: "2026-12-01T00:00:00Z" }),
      release("v0.2.0", "Cierre del hito 2: Dos", { date: "2026-11-01T00:00:00Z" }),
    ]);
    expect(closed.map((one) => one.version)).toEqual(["v0.3.0", "v0.2.0", "v0.1.0"]);
    expect(closed.map((one) => one.date)).toEqual([
      "2026-12-01T00:00:00Z",
      "2026-11-01T00:00:00Z",
      "2026-10-01T00:00:00Z",
    ]);
  });

  it("solo valen las releases de la App, que no sean borrador y que sean de cierre", async () => {
    const closed = await closedOf([
      release("v0.1.0", "Cierre del hito 1: Bueno"),
      release("v0.2.0", "Cierre del hito 2: De otra persona", { author: USER }),
      release("v0.3.0", "Cierre del hito 3: Un borrador", { draft: true }),
      release("nightly", "Cierre del hito 4: Sin tag de versión"),
      release("v0.5.0", "Cierre del hito 5: Bueno también", { date: "2026-12-16T10:00:00Z" }),
    ]);
    expect(closed.map((one) => [one.version, one.number, one.title])).toEqual([
      ["v0.5.0", 5, "Bueno también"],
      ["v0.1.0", 1, "Bueno"],
    ]);
  });

  it("el enlace se construye con el repo de la lista y el tag, no con lo que diga la respuesta", async () => {
    const [one] = await closedOf([release("v1.2.3", "Cierre del hito 9: Nueve")], "ejemplo/blog");
    expect(one?.url).toBe("https://github.com/ejemplo/blog/releases/tag/v1.2.3");
  });

  it("una release de la App con tag de versión que empieza por «Cierre del hito » sin el formato da el aviso y no sale", async () => {
    const result = await view("ejemplo/blog", (data) => {
      data.releases = [release("v0.9.0", "Cierre del hito sin número\n\nTodo bien")];
    });
    expect(result.project.closed).toEqual([]);
    expect(result.notices).toHaveLength(1);
    expect(result.notices[0]).toMatchObject({
      code: "formato-no-reconocido",
      title: "Formato de Menairos no reconocido",
    });
    expect(result.notices[0]?.details[0]).toMatch(/v0\.9\.0/);
  });

  it("H-13: una release vX.Y.Z del dueño de parche no es un hito cerrado ni da aviso", async () => {
    const result = await view("ejemplo/blog", (data) => {
      data.releases = [
        release("v3.2.1", "\nParche de la v3.2.0\n\nCorrige un fallo.", { author: OWNER }),
        release("v3.0.1", "\r\nParche de la v3.0.0", { author: OWNER }),
        release("v0.1.0", "Cierre del hito 1: Uno"),
      ];
    });
    expect(result.project.closed.map((one) => [one.version, one.number])).toEqual([["v0.1.0", 1]]);
    expect(result.notices).toEqual([]);
  });

  it("H-13: una que empieza por «Cierre del hito » y no sigue el formato sí da el aviso", async () => {
    const result = await view("ejemplo/blog", (data) => {
      data.releases = [release("v0.9.0", "\nCierre del hito 9 Nueve\n", { author: OWNER })];
    });
    expect(result.project.closed).toEqual([]);
    expect(result.notices).toHaveLength(1);
    expect(result.notices[0]?.title).toBe("Formato de Menairos no reconocido");
    expect(result.notices[0]?.details[0]).toMatch(/v0\.9\.0/);
  });

  it("H-15: el hito 0 cerrado sale como cualquier otro, con el 0 por delante del resto de su fecha", async () => {
    const closed = await closedOf([
      release("v3.0.0", "Cierre del hito 0: Cimientos", { date: "2026-10-01T00:00:00Z" }),
      release("v3.1.0", "Cierre del hito 1: Uno", { date: "2026-10-01T00:00:00Z" }),
    ]);
    expect(closed.map((one) => [one.version, one.number, one.title])).toEqual([
      ["v3.1.0", 1, "Uno"],
      ["v3.0.0", 0, "Cimientos"],
    ]);
  });

  it("sin fecha de publicación avisa y no la saca", async () => {
    const result = await view("ejemplo/blog", (data) => {
      data.releases = [release("v0.9.0", "Cierre del hito 9: Nueve", { date: null })];
    });
    expect(result.project.closed).toEqual([]);
    expect(result.notices[0]?.details[0]).toMatch(/fecha/);
  });

  it("sin releases: ninguna", async () => {
    expect(await closedOf([])).toEqual([]);
  });
});

describe("el límite de sesiones del director", () => {
  const limitOf = async (tracking: string | null, repo = "ejemplo/tienda") => {
    const result = await view(repo, (data) => {
      data.director.tracking = tracking;
    });
    return { sessions: result.project.sessions, notices: result.notices };
  };

  it("de seguimiento.json, si es del hito en curso (el 2)", async () => {
    expect((await limitOf('{"hito": 2, "limite_sesiones": 12}')).sessions).toEqual({
      spent: 6,
      limit: 12,
    });
  });

  it("el de otro hito no vale: el límite queda sin dato y sin aviso", async () => {
    const { sessions, notices } = await limitOf('{"hito": 1, "limite_sesiones": 20}');
    expect(sessions).toEqual({ spent: 6, limit: null });
    expect(notices).toEqual([]);
  });

  it("sin limite_sesiones las sesiones salen sin límite y sin aviso (como lo valida el vigilante)", async () => {
    for (const text of ['{"hito": 2}', '{"version": 1, "hito": 2, "desde": "2026-12-30"}']) {
      const { sessions, notices } = await limitOf(text);
      expect(sessions, text).toEqual({ spent: 6, limit: null });
      expect(notices, text).toEqual([]);
    }
  });

  it("H-15: un seguimiento.json con hito 0 vale: ni aviso, ni rechazo", async () => {
    const { sessions, notices } = await limitOf('{"hito": 0, "limite_sesiones": 4}');
    // El hito en curso es el 2: el fichero es del 0, así que no da límite, pero se lee sin aviso.
    expect(sessions).toEqual({ spent: 6, limit: null });
    expect(notices).toEqual([]);
  });

  it("sin seguimiento.json no hay límite", async () => {
    expect((await limitOf(null)).sessions).toEqual({ spent: 6, limit: null });
  });

  it("un seguimiento.json ilegible da el aviso de formato y ningún límite", async () => {
    for (const text of [
      "{",
      '{"hito": 2, "limite_sesiones": "veinte"}',
      "[]",
      '{"hito": 2, "limite_sesiones": 0}',
      '{"hito": 2, "limite_sesiones": null}',
      // El hito es obligatorio: sin él, el fichero no es de ninguno.
      '{"limite_sesiones": 9}',
      "{}",
    ]) {
      const { sessions, notices } = await limitOf(text);
      expect(sessions, text).toEqual({ spent: 6, limit: null });
      expect(notices, text).toHaveLength(1);
      expect(notices[0]?.details[0], text).toMatch(/seguimiento\.json/);
    }
  });

  it("en una corrección vale el del hito N, porque el hito en curso es el N", async () => {
    const { sessions } = await limitOf('{"hito": 1, "limite_sesiones": 5}', "ejemplo/clima");
    expect(sessions).toEqual({ spent: 0, limit: 5 });
  });

  it("sin tabla de seguimiento que se pueda leer no hay sesiones, haya o no límite", async () => {
    // Un encabezado cambiado es la tabla entera ilegible; una fila mala, no (H-08).
    const result = await view("ejemplo/fotos", (data) => {
      data.director.tracking = '{"hito": 1, "limite_sesiones": 5}';
      data.issues = data.issues.map((issue) => ({
        ...issue,
        body: issue.body.replace("| Tarea | Estado |", "| Tarea | Situación |"),
      }));
    });
    expect(result.project.sessions).toBeNull();
  });
});

describe("las tareas del hito en curso", () => {
  it("sin hito en curso no hay tareas ni hito", async () => {
    const { project } = await view("ejemplo/blog");
    expect(project).toMatchObject({ milestone: null, tasks: [], sessions: null });
  });

  it("el título no lleva el «T-NN · » y la fila de otro hito no sale", async () => {
    const { project } = await view("ejemplo/clima");
    expect(project.tasks.map((task) => task.title)).toEqual([
      "Ordenar el pronóstico por fecha",
      "Unidades en Fahrenheit",
    ]);
  });

  it("con el seguimiento cerrado se lee igual que abierto", async () => {
    const closedTracking = await view("ejemplo/clima", (data) => {
      for (const item of data.issues) {
        item.open = item.title.startsWith("T-0") ? item.open : false;
      }
    });
    const openTracking = await view("ejemplo/clima", (data) => {
      for (const item of data.issues) {
        item.open = item.title.startsWith("T-0") ? item.open : true;
      }
    });
    expect(closedTracking.project.tasks).toEqual(openTracking.project.tasks);
    expect(closedTracking.project.tasks).toHaveLength(2);
  });
});
