// H-10 (T-08): la Parada, la fila «local pendiente», la pausa, la marca de tarea y el PR de una tarea, con
// las reglas de hito-1.md, «Formatos de Menairos 3.2.1» («Modo de una tarea», «PR de una tarea», «Pausa»,
// «Orquestador y repaso»). Un caso por punto, sobre las respuestas grabadas de `web/respuestas/`; lo que se
// espera está escrito a mano.
import { describe, expect, it } from "vitest";
import type { RepoData } from "./repo-data.ts";
import { must, ofType, pullRecord, read } from "./testing/interpreted.ts";

/** T-04 de tienda (#24): `en-curso`, sin PR, con su marca y sus «Datos» al final. */
const issue24 = (data: RepoData) => must(data.issues.find((item) => item.number === 24));
/** T-04 de clima (#11): la tarea pendiente en `lista` de la corrección. */
const issue11 = (data: RepoData) => must(data.issues.find((item) => item.number === 11));
const tracking = (data: RepoData) => must(data.issues.find((item) => item.number === 1));

const stops = async (repo: string, change: (data: RepoData) => void) =>
  ofType((await read(repo, change)).items, "parada");

describe("H-10: la Parada de una tarea en curso la recupera el repaso", () => {
  it("da gh workflow run repaso.yml, no el del orquestador", async () => {
    const [stop] = await stops("ejemplo/tienda", () => {});
    expect(stop).toMatchObject({
      reference: "T-04 · #24",
      command: "gh workflow run repaso.yml -R ejemplo/tienda",
      note: "Relanza el repaso",
    });
  });

  const notLaunchable: [string, (data: RepoData) => void][] = [
    ["manual, por su etiqueta", (data) => issue24(data).labels.push("modo:manual")],
    ["didáctica, por su etiqueta", (data) => issue24(data).labels.push("modo:didactico")],
    [
      "manual, por el modo de su marca",
      (data) => {
        const item = issue24(data);
        item.body = item.body.replace("hito=2 huella", "hito=2 modo=manual huella");
      },
    ],
    [
      "manual, por el modo por defecto de menairos.toml",
      (data) => {
        data.config.defaultMode = "manual";
      },
    ],
    [
      "local (necesita el portátil)",
      (data) => {
        const item = issue24(data);
        item.body = item.body.replace("portátil:** no", "portátil:** sí");
      },
    ],
    [
      "de Codex",
      (data) => {
        const item = issue24(data);
        item.body = item.body.replace("La hace:** Claude", "La hace:** Codex");
      },
    ],
    [
      "con dos etiquetas de modo (ningún modo)",
      (data) => issue24(data).labels.push("modo:automatico", "modo:manual"),
    ],
    [
      "con necesita-pedro (ya espera a Pedro)",
      (data) => issue24(data).labels.push("necesita-pedro"),
    ],
  ];
  it.each(notLaunchable)("no sale para una tarea %s", async (_name, change) => {
    expect(await stops("ejemplo/tienda", change)).toEqual([]);
  });

  it("sí sale si el modo por defecto es manual pero su etiqueta dice automático", async () => {
    const found = await stops("ejemplo/tienda", (data) => {
      data.config.defaultMode = "manual";
      issue24(data).labels.push("modo:automatico");
    });
    expect(found.map((item) => item.reference)).toEqual(["T-04 · #24"]);
  });

  it("sí sale con el modo por defecto didáctico si su marca dice automatico", async () => {
    const found = await stops("ejemplo/tienda", (data) => {
      data.config.defaultMode = "didactico";
      const item = issue24(data);
      item.body = item.body.replace("hito=2 huella", "hito=2 modo=automatico huella");
    });
    expect(found).toHaveLength(1);
  });
});

describe("H-10: la fila «local pendiente» sale como «Otro»", () => {
  it("con su orden /implementar en la nota, sin botón «Copiar»", async () => {
    const { items } = await read("ejemplo/tienda", (data) => {
      const table = must(data.issues.find((item) => item.number === 20));
      table.body = table.body.replace(
        "| T-06 · #26 | pendiente | espera a T-04 |",
        "| T-06 · #26 | local pendiente | lanzar /implementar 26 |",
      );
    });
    expect(ofType(items, "otro").find((item) => item.shortReference === "T-06")).toMatchObject({
      type: "otro",
      what: "Te espera T-06 · Recibos por correo",
      reference: "T-06 · seguimiento #20",
      url: "https://github.com/ejemplo/tienda/issues/20",
      command: null,
      note: "Lánzala con `/implementar 26` en local · desde aproximado",
    });
  });

  it("la tarea de Prueba del director que espera en local no sale dos veces", async () => {
    const { items } = await read("ejemplo/agenda");
    expect(items.map((item) => item.type)).toEqual(["prueba"]);
  });
});

describe("H-10: el presupuesto del día y la pausa frenan la Parada de una pendiente", () => {
  const withBudget =
    (day: string, number = 1) =>
    (data: RepoData) => {
      const table = must(data.issues.find((item) => item.number === number));
      table.body = table.body.replace(
        "- Ninguno.",
        `- Presupuesto del día agotado (${day}): 30 de 30 sesiones.`,
      );
    };

  it("sin avisos, clima tiene su Parada de pendiente", async () => {
    expect((await stops("ejemplo/clima", () => {})).map((item) => item.reference)).toEqual([
      "T-04 · #11",
    ]);
  });

  it("con «Presupuesto del día agotado» de hoy, no hay Parada de pendiente", async () => {
    // El reloj de las grabaciones es el 2026-12-30 a las 12:00 UTC.
    expect(await stops("ejemplo/clima", withBudget("2026-12-30"))).toEqual([]);
  });

  it("con el de otro día (ayer o mañana), sí", async () => {
    expect(await stops("ejemplo/clima", withBudget("2026-12-29"))).toHaveLength(1);
    expect(await stops("ejemplo/clima", withBudget("2026-12-31"))).toHaveLength(1);
  });

  it("un presupuesto agotado no frena la Parada de una tarea en curso", async () => {
    // El seguimiento de tienda es el #20.
    expect(await stops("ejemplo/tienda", withBudget("2026-12-30", 20))).toHaveLength(1);
  });

  it("con un valor de MENAIROS_PAUSA que no es vacío ni 1: aviso «Pausa ilegible» y ninguna Parada de pendiente", async () => {
    const { items, notices } = await read("ejemplo/clima", (data) => {
      data.pause = "invalid";
    });
    expect(ofType(items, "parada")).toEqual([]);
    expect(notices).toEqual([
      {
        code: "pausa-ilegible",
        title: "Pausa ilegible",
        details: [
          "MENAIROS_PAUSA no está vacía ni vale 1: Menairos la trata como una pausa.",
          "No se muestran las paradas de tareas pendientes de este proyecto.",
        ],
      },
    ]);
  });

  it("con una fila del seguimiento que no se entiende no se sabe cuántas tareas corren: ninguna Parada de pendiente", async () => {
    const broken = await stops("ejemplo/clima", (data) => {
      const table = must(data.issues.find((item) => item.number === 1));
      table.body = table.body.replace("| T-05 · #12 |", "| T-05 · #12 · roto |");
    });
    expect(broken).toEqual([]);
  });

  it("la pausa ilegible no quita la Parada de una tarea en curso, solo la de las pendientes", async () => {
    const { items } = await read("ejemplo/tienda", (data) => {
      data.pause = "invalid";
    });
    expect(ofType(items, "parada").map((item) => item.reference)).toEqual(["T-04 · #24"]);
  });
});

describe("H-10: las plazas son autonomia.paralelismo de menairos.toml (1 si falta)", () => {
  const running = (data: RepoData) => {
    // T-05 (#12) de clima en curso: ocupa una plaza.
    const table = tracking(data);
    table.body = table.body.replace("| T-05 · #12 | pendiente |", "| T-05 · #12 | en curso |");
  };

  it("con una plaza y una tarea en curso, no hay Parada de pendiente", async () => {
    expect(await stops("ejemplo/clima", running)).toEqual([]);
  });

  it("con dos plazas y una tarea en curso, queda una libre: hay Parada de pendiente", async () => {
    const found = await stops("ejemplo/clima", (data) => {
      running(data);
      data.config.parallelism = 2;
    });
    expect(found.map((item) => item.reference)).toEqual(["T-04 · #11"]);
    expect(found[0]?.command).toBe("gh workflow run orquestador.yml -R ejemplo/clima");
  });

  it("con dos plazas y dos tareas lanzables en curso, ya no queda ninguna", async () => {
    const found = await stops("ejemplo/clima", (data) => {
      running(data);
      // La segunda tarea en curso lo está por su etiqueta, no por su fila.
      const second = must(data.issues.find((item) => item.number === 4));
      second.open = true;
      second.labels.push("en-curso");
      data.config.parallelism = 2;
    });
    // Queda la Parada de la segunda tarea en curso (sin PR), pero ninguna de la pendiente T-04.
    expect(found.map((item) => item.command)).toEqual([
      "gh workflow run repaso.yml -R ejemplo/clima",
    ]);
  });

  it("una tarea en curso que no es lanzable no ocupa plaza", async () => {
    const found = await stops("ejemplo/clima", (data) => {
      running(data);
      must(data.issues.find((item) => item.number === 12)).labels.push("modo:manual");
    });
    expect(found.map((item) => item.reference)).toEqual(["T-04 · #11"]);
  });

  it("una pendiente que no es lanzable (manual o de Codex) no se arranca sola: no hay Parada", async () => {
    expect(
      await stops("ejemplo/clima", (data) => {
        issue11(data).labels.push("modo:manual");
      }),
    ).toEqual([]);
    expect(
      await stops("ejemplo/clima", (data) => {
        const item = issue11(data);
        item.body = item.body.replace("La hace:** Claude", "La hace:** Codex");
      }),
    ).toEqual([]);
  });

  it("la primera lanzable es la Parada aunque haya otra anterior que no lo sea", async () => {
    const found = await stops("ejemplo/clima", (data) => {
      const table = tracking(data);
      table.body = table.body.replace("espera a T-04", "lista");
      issue11(data).labels.push("modo:manual");
    });
    expect(found.map((item) => item.reference)).toEqual(["T-05 · #12"]);
  });
});

describe("H-10: la marca de una tarea, en cualquier línea fuera de un bloque de código", () => {
  const markLine = "<!-- menairos:tarea=T-04 hito=2 huella=4d4d4d4d4d4d4d4d -->";

  it("al principio del cuerpo, con los «Datos» detrás, la tarea se reconoce igual", async () => {
    const found = await stops("ejemplo/tienda", (data) => {
      const item = issue24(data);
      item.body = `${markLine}\n\n${item.body.replace(`\n\n${markLine}`, "")}\n`;
    });
    expect(found.map((item) => item.reference)).toEqual(["T-04 · #24"]);
  });

  it("dentro de un bloque de código no es la marca de la tarea: no hay tarea ni aviso", async () => {
    const { items, notices } = await read("ejemplo/tienda", (data) => {
      const item = issue24(data);
      item.body = item.body.replace(markLine, `\`\`\`\n${markLine}\n\`\`\``);
    });
    expect(ofType(items, "parada")).toEqual([]);
    expect(notices).toEqual([]);
  });

  it("una mal formada fuera de un bloque se avisa, aunque no sea la última línea", async () => {
    const { notices } = await read("ejemplo/tienda", (data) => {
      const item = issue24(data);
      item.body = `${item.body.replace(markLine, "<!-- menairos:tarea=T-04 hito=2 -->")}\nDespués.`;
    });
    expect(notices[0]?.details.join(" ")).toMatch(/#24.*menairos:tarea=T-04 hito=2 -->/);
  });
});

describe("H-10: el PR de una tarea es el de su rama, aunque no diga Closes", () => {
  const taskOf = (project: { tasks: { id: string; pull: unknown }[] }, id: string) =>
    project.tasks.find((task) => task.id === id)?.pull;

  it("tienda: T-01 muestra el PR #27 de su rama feat/h2-pedidos, sin «Closes» en su cuerpo", async () => {
    const { project } = await read("ejemplo/tienda", (data) => {
      must(data.pulls.find((item) => item.number === 27)).body = "Los pedidos.";
    });
    expect(taskOf(project, "T-01")).toEqual({
      number: 27,
      url: "https://github.com/ejemplo/tienda/pull/27",
      state: "merged",
    });
  });

  /** Lo de T-01 sin que su «Paso» («PR #27 fusionado») nombre el PR: solo queda su rama. */
  const unnamed = (data: RepoData) => {
    const table = must(data.issues.find((item) => item.number === 20));
    table.body = table.body.replace("PR #27 fusionado", "cerrado sin PR");
  };

  it("un «Closes #N» no basta: el PR con otra rama no es el de la tarea", async () => {
    const { project } = await read("ejemplo/tienda", (data) => {
      unnamed(data);
      const pull = must(data.pulls.find((item) => item.number === 27));
      pull.headRef = "feat/otra-cosa";
      pull.body = "Closes #21";
    });
    expect(taskOf(project, "T-01")).toBeNull();
  });

  it.each([
    ["de otra persona", { author: { login: "ejemplo-persona", type: "User" } }],
    ["de otro repo", { headRepo: "otro/tienda" }],
  ])("un PR con su rama, pero %s, no es el de la tarea", async (_name, change) => {
    const { project } = await read("ejemplo/tienda", (data) => {
      unnamed(data);
      Object.assign(must(data.pulls.find((item) => item.number === 27)), change);
    });
    expect(taskOf(project, "T-01")).toBeNull();
  });

  it("el PR que nombra el «Paso» de su fila se enseña aunque no sea de su rama", async () => {
    const { project } = await read("ejemplo/tienda", (data) => {
      must(data.pulls.find((item) => item.number === 27)).headRef = "feat/otra-cosa";
    });
    expect(taskOf(project, "T-01")).toMatchObject({ number: 27 });
  });

  it("entre varios PR de la rama, el abierto antes que el fusionado, y el fusionado antes que el cerrado", async () => {
    const { project } = await read("ejemplo/tienda", (data) => {
      data.pulls.push(
        pullRecord("ejemplo/tienda", 90, "feat/h2-pedidos", { open: true, mergedAt: null }),
        pullRecord("ejemplo/tienda", 91, "feat/h2-pedidos", { mergedAt: null }),
      );
    });
    expect(taskOf(project, "T-01")).toMatchObject({ number: 90, state: "open" });
  });

  it("la Parada de una tarea en curso la libera un PR abierto de su rama, no uno que solo la nombra", async () => {
    const open = await stops("ejemplo/tienda", (data) => {
      data.pulls.push(
        pullRecord("ejemplo/tienda", 90, "feat/h2-t-04", { open: true, mergedAt: null }),
      );
    });
    expect(open).toEqual([]);
    const named = await stops("ejemplo/tienda", (data) => {
      const pull = pullRecord("ejemplo/tienda", 90, "feat/otra", { open: true, mergedAt: null });
      pull.body = "Closes #24";
      data.pulls.push(pull);
    });
    expect(named).toHaveLength(1);
  });

  it("un PR retenido de una tarea cubre su fila: no sale también como «Otro»", async () => {
    const { items } = await read("ejemplo/tienda", (data) => {
      const table = must(data.issues.find((item) => item.number === 20));
      table.body = table.body.replace(
        "| T-02 · #22 | en revisión |",
        "| T-02 · #22 | esperando a Pedro |",
      );
      // El cuerpo del PR #28 ya no dice «Closes #22»: solo su rama lo une a T-02.
      must(data.pulls.find((item) => item.number === 28)).body = "Las pasarelas.";
    });
    expect(ofType(items, "otro").map((item) => item.shortReference)).toEqual(["T-05"]);
    expect(ofType(items, "retenido")).toHaveLength(1);
  });
});
