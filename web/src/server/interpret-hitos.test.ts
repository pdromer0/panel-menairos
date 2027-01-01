// H-09 (T-08): qué hitos existen, cuáles están cerrados y cuál está en curso, con las reglas de
// hito-1.md, «Formatos de Menairos 3.2.1» («Hitos y milestones», «Corrección del hito N» y «Hito en
// curso»). Los casos se montan sobre las respuestas grabadas de `web/respuestas/`; lo que se espera está
// escrito a mano.
import { describe, expect, it } from "vitest";
import type { PullRecord, RepoData } from "./repo-data.ts";
import {
  must,
  OWNER,
  ofType,
  pullRecord,
  read,
  taskIssue,
  trackingIssue,
} from "./testing/interpreted.ts";

describe("H-09: un hito existe solo con su hito-N.tareas.yaml", () => {
  it("un milestone «Hito N — …» sin su fichero no es un hito, aunque tenga tareas abiertas", async () => {
    const { project, notices } = await read("ejemplo/tienda", (data) => {
      data.milestones.push({
        number: 10,
        title: "Hito 0 — Sin fichero",
        open: true,
        description: "",
        creator: { ...OWNER },
      });
      data.issues.push(taskIssue(95, "T-01 · Sin fichero", 0, "ejemplo", 10));
      data.issues.push(
        trackingIssue(96, 0, [["T-01", 95, "esperando a Pedro", "te toca algo"]], true, 10),
      );
    });
    // El hito 0 no tiene fichero de tareas: ni es el hito en curso, ni su seguimiento da un «Otro».
    expect(project.milestone).toEqual({ number: 2, title: "Pagos", correction: false });
    expect(notices).toEqual([]);
  });

  it("sin el fichero del hito 2, el hito 2 deja de existir: sin hito en curso, ni Otro, ni aviso", async () => {
    const { project, notices, items } = await read("ejemplo/tienda", (data) => {
      data.specs = [1];
    });
    expect(project.milestone).toBeNull();
    expect(project.tasks).toEqual([]);
    expect(notices).toEqual([]);
    expect(ofType(items, "otro")).toEqual([]);
  });

  it("sin la carpeta docs/specs no hay ningún hito", async () => {
    const { project, items } = await read("ejemplo/tienda", (data) => {
      data.specs = [];
    });
    expect(project.milestone).toBeNull();
    expect(ofType(items, "otro")).toEqual([]);
  });
});

describe("H-09: un hito está cerrado por su PR chore/hN-cierre fusionado", () => {
  it("aunque su milestone siga abierto: Menairos nunca lo cierra", async () => {
    const { project } = await read("ejemplo/clima", (data) => {
      must(data.milestones.find((item) => item.number === 1)).open = true;
    });
    expect(project.milestone).toEqual({ number: 1, title: "Corrección", correction: true });
  });

  it("y un milestone cerrado no cierra el hito: sin PR de cierre fusionado, sigue en curso", async () => {
    const { project } = await read("ejemplo/tienda", (data) => {
      must(data.milestones.find((item) => item.number === 2)).open = false;
    });
    expect(project.milestone).toEqual({ number: 2, title: "Pagos", correction: false });
  });

  it.each([
    ["sin fusionar", { mergedAt: null, open: false }],
    ["abierto", { mergedAt: null, open: true }],
    ["de otra persona", { author: { login: "ejemplo-persona", type: "User" } }],
    ["de una bifurcación", { headRepo: "otra/clima" }],
    ["de una rama que no es la de cierre", { headRef: "chore/h1-cierre-2" }],
    ["del cierre de otro hito", { headRef: "chore/h2-cierre" }],
  ] satisfies [string, Partial<PullRecord>][])(
    "un PR de cierre %s no cierra el hito 1",
    async (_name, change) => {
      const { project } = await read("ejemplo/clima", (data) => {
        Object.assign(must(data.pulls.find((item) => item.headRef === "chore/h1-cierre")), change);
      });
      expect(project.milestone).toEqual({ number: 1, title: "Pronóstico", correction: false });
    },
  );

  it("el PR de cierre del dueño cuenta igual que el de la App", async () => {
    const { project } = await read("ejemplo/clima", (data) => {
      must(data.pulls.find((item) => item.headRef === "chore/h1-cierre")).author = { ...OWNER };
    });
    expect(project.milestone).toEqual({ number: 1, title: "Corrección", correction: true });
  });

  it("con el hito 1 cerrado y sin su corrección publicada, el hito 1 no es el hito en curso", async () => {
    const { project, notices } = await read("ejemplo/clima", (data) => {
      must(data.milestones.find((item) => item.number === 2)).description = "Sin marca";
    });
    expect(project.milestone).toBeNull();
    expect(project.tasks).toEqual([]);
    expect(notices).toEqual([]);
  });
});

describe("H-09: varios hitos a la vez, cerrados, activos y con corrección", () => {
  /**
   * Hito 1 (seguimiento abierto, todo hecho), hito 2 (cerrado, con su corrección publicada y T-02 sin
   * hacer), hitos 3 y 4 activos y el milestone 6, «Hito 1.1 — Corrección», sin publicar. Los PR de cierre
   * de 1 y 2 están fusionados.
   */
  const scenario = (data: RepoData, change: (data: RepoData) => void = () => {}) => {
    const repo = "ejemplo/blog";
    data.specs = [1, 2, 3, 4];
    const milestone = (number: number, title: string, description = "") => ({
      number,
      title,
      open: true,
      description,
      creator: { ...OWNER },
    });
    data.milestones = [
      milestone(1, "Hito 1 — Uno"),
      milestone(2, "Hito 2 — Dos"),
      milestone(
        3,
        "Hito 2.1 — Corrección",
        "<!-- menairos:publicado hito=2 huella=abcdef0123456789 -->",
      ),
      milestone(4, "Hito 3 — Tres"),
      milestone(5, "Hito 4 — Cuatro"),
      milestone(6, "Hito 1.1 — Corrección"),
    ];
    data.issues = [
      trackingIssue(10, 1, [["T-01", 11, "hecha", "PR #50 fusionado"]], true),
      taskIssue(11, "T-01 · Uno", 1, "ejemplo", 1, false),
      trackingIssue(
        20,
        2,
        [
          ["T-01", 21, "hecha", "PR #51 fusionado"],
          ["T-02", 22, "esperando a Pedro", "escalado"],
        ],
        false,
      ),
      taskIssue(21, "T-01 · Dos", 2, "ejemplo", 2, false),
      taskIssue(22, "T-02 · Corregir", 2, "ejemplo", 3, true),
      trackingIssue(30, 3, [["T-01", 31, "pendiente", "lista"]], true),
      taskIssue(31, "T-01 · Tres", 3, "ejemplo", 4, true),
      trackingIssue(40, 4, [["T-01", 41, "pendiente", "lista"]], true),
      taskIssue(41, "T-01 · Cuatro", 4, "ejemplo", 5, true),
    ];
    data.pulls = [pullRecord(repo, 60, "chore/h1-cierre"), pullRecord(repo, 61, "chore/h2-cierre")];
    change(data);
  };
  const run = (change: (data: RepoData) => void = () => {}) =>
    read("ejemplo/blog", (data) => scenario(data, change));
  const table = (data: RepoData, number: number) =>
    must(data.issues.find((item) => item.number === number));

  it("con el 1 y el 2 cerrados, el 2 con su corrección publicada y sin terminar: la 2.1", async () => {
    const { project } = await run();
    expect(project.milestone).toEqual({ number: 2, title: "Corrección", correction: true });
    expect(project.tasks.map((task) => [task.id, task.issue?.number])).toEqual([["T-02", 22]]);
  });

  it("el hito 2 sin cerrar es el hito en curso (el 1, cerrado y sin corrección, no cuenta)", async () => {
    const { project } = await run((data) => {
      data.pulls = data.pulls.filter((item) => item.headRef !== "chore/h2-cierre");
    });
    expect(project.milestone).toEqual({ number: 2, title: "Dos", correction: false });
  });

  it("con la tarea de la corrección hecha, manda el siguiente hito activo: el 3", async () => {
    const { project } = await run((data) => {
      const tracking = table(data, 20);
      tracking.body = tracking.body.replace(
        "| esperando a Pedro | escalado |",
        "| hecha | PR #52 fusionado |",
      );
    });
    expect(project.milestone).toEqual({ number: 3, title: "Tres", correction: false });
  });

  it("una corrección sin publicar (sin su marca) no cuenta, aunque tenga tareas sin hacer", async () => {
    const { project } = await run((data) => {
      must(data.milestones.find((item) => item.number === 3)).description = "";
    });
    expect(project.milestone).toEqual({ number: 3, title: "Tres", correction: false });
  });

  it("con el hito 1 sin cerrar, manda el 1", async () => {
    const { project } = await run((data) => {
      data.pulls = data.pulls.filter((item) => item.headRef !== "chore/h1-cierre");
    });
    expect(project.milestone).toEqual({ number: 1, title: "Uno", correction: false });
  });

  it("lo que le toca sale de todos los hitos activos, no solo del hito en curso", async () => {
    const { items } = await run((data) => {
      for (const number of [20, 30, 40]) {
        const tracking = table(data, number);
        tracking.body = tracking.body.replace(
          "| pendiente | lista |",
          "| esperando a Pedro | modo manual: /implementar 31 |",
        );
      }
    });
    // A igual hora (la del seguimiento) va primero la referencia más baja, con los números en orden.
    expect(ofType(items, "otro").map((item) => item.reference)).toEqual([
      "T-01 · seguimiento #30",
      "T-01 · seguimiento #40",
      "T-02 · seguimiento #20",
    ]);
  });

  it("una fila sin issue («sin publicar») es del hito propio, no de su corrección", async () => {
    const unpublished = (data: RepoData) => {
      const tracking = table(data, 20);
      tracking.body = tracking.body.replace(
        "\n\n### Avisos",
        "\n| T-03 | pendiente | sin publicar | 0 | — |\n\n### Avisos",
      );
    };
    const own = await run((data) => {
      data.pulls = data.pulls.filter((item) => item.headRef !== "chore/h2-cierre");
      unpublished(data);
    });
    expect(own.project.milestone).toMatchObject({ number: 2, correction: false });
    expect(own.project.tasks.map((task) => [task.id, task.issue, task.time])).toEqual([
      ["T-01", { number: 21, url: "https://github.com/ejemplo/blog/issues/21" }, "0:05:00"],
      ["T-03", null, "—"],
    ]);
    const correction = await run(unpublished);
    expect(correction.project.tasks.map((task) => task.id)).toEqual(["T-02"]);
  });
});
