import { describe, expect, it } from "vitest";
import {
  effectiveMode,
  isApp,
  isTrusted,
  ownerOf,
  readBudgetDays,
  readCommentMark,
  readConfig,
  readDirectorQuestion,
  readMilestoneMark,
  readMilestoneTitle,
  readTaskFields,
  readTaskMark,
  readTracking,
} from "./menairos-formats.ts";

describe("la App", () => {
  it("solo es menairos-agente[bot] de tipo Bot", () => {
    expect(isApp({ login: "menairos-agente[bot]", type: "Bot" })).toBe(true);
    expect(isApp({ login: "menairos-agente[bot]", type: "User" })).toBe(false);
    expect(isApp({ login: "menairos-agente", type: "Bot" })).toBe(false);
    expect(isApp({ login: "Menairos-Agente[bot]", type: "Bot" })).toBe(false);
    expect(isApp({ login: "", type: "" })).toBe(false);
  });
});

describe("lo que se cree (is_trusted): la App y el dueño del repo", () => {
  it("el dueño es lo que va antes de la barra", () => {
    expect(ownerOf("ejemplo/tienda")).toBe("ejemplo");
    expect(ownerOf("sin-barra")).toBe("sin-barra");
  });

  it("cuenta la App y el dueño (User, sin distinguir mayúsculas); nadie más", () => {
    expect(isTrusted({ login: "menairos-agente[bot]", type: "Bot" }, "ejemplo")).toBe(true);
    expect(isTrusted({ login: "ejemplo", type: "User" }, "ejemplo")).toBe(true);
    expect(isTrusted({ login: "Ejemplo", type: "User" }, "ejemplo")).toBe(true);
    expect(isTrusted({ login: "ejemplo", type: "User" }, "EJEMPLO")).toBe(true);
    // Otro usuario, otro tipo con el login del dueño, el login de la App como User y el vacío: no.
    expect(isTrusted({ login: "ejemplo-persona", type: "User" }, "ejemplo")).toBe(false);
    expect(isTrusted({ login: "ejemplo", type: "Bot" }, "ejemplo")).toBe(false);
    expect(isTrusted({ login: "ejemplo", type: "Organization" }, "ejemplo")).toBe(false);
    expect(isTrusted({ login: "menairos-agente[bot]", type: "User" }, "ejemplo")).toBe(false);
    expect(isTrusted({ login: "", type: "" }, "")).toBe(false);
    expect(isTrusted({ login: "", type: "User" }, "")).toBe(false);
  });
});

describe("la marca de un comentario o del cuerpo de la App", () => {
  const mark =
    "<!-- menairos:comentario tipo=sesion hito=2 tarea=T-02 papel=implementar intento=1 ejecucion=900002 huella=0202020202020202 -->";

  it("se reconoce en la primera línea, entera", () => {
    expect(readCommentMark(`${mark}\n### Sesión`)).toEqual({
      kind: "ok",
      value: { kind: "sesion", hito: 2, task: "T-02", role: "implementar" },
    });
    expect(readCommentMark(`${mark}\r\ntexto`).kind).toBe("ok");
  });

  it("acepta cada tipo de 3.2.1 y la tarea cierre", () => {
    for (const kind of [
      "sesion",
      "escalado",
      "metricas",
      "fallo",
      "revision",
      "reserva",
      "fusion",
      "seguimiento",
      "aviso",
      "lanzamiento",
      "recordatorio",
    ]) {
      const text = `<!-- menairos:comentario tipo=${kind} hito=1 tarea=cierre papel=cierre intento=1 ejecucion=5 huella=abcdef0123456789 -->`;
      expect(readCommentMark(text).kind, kind).toBe("ok");
    }
  });

  it("sin marca no hay nada que leer", () => {
    expect(readCommentMark("Un comentario cualquiera")).toEqual({ kind: "none" });
    expect(readCommentMark("")).toEqual({ kind: "none" });
    // Una marca que no está en la primera línea no cuenta como marca.
    expect(readCommentMark(`hola\n${mark}`)).toEqual({ kind: "none" });
  });

  it("otra marca de Menairos en la primera línea (la de tarea, la de hito) no es una marca de comentario mala", () => {
    expect(readCommentMark("<!-- menairos:tarea=T-03 hito=1 huella=0123456789abcdef -->")).toEqual({
      kind: "none",
    });
    expect(readCommentMark("<!-- menairos:publicado hito=1 huella=0123456789abcdef -->")).toEqual({
      kind: "none",
    });
  });

  it.each([
    ["un tipo que no existe", mark.replace("tipo=sesion", "tipo=otra")],
    ["sin huella", mark.replace(" huella=0202020202020202", "")],
    ["huella corta", mark.replace("0202020202020202", "02020202")],
    ["huella en mayúsculas", mark.replace("0202020202020202", "ABCDEF0123456789")],
    ["hito sin número", mark.replace("hito=2", "hito=x")],
    ["tarea sin forma", mark.replace("tarea=T-02", "tarea=02")],
    ["sin cerrar", mark.replace(" -->", "")],
    ["con texto detrás", `${mark} extra`],
    ["otro orden", mark.replace("tipo=sesion hito=2", "hito=2 tipo=sesion")],
  ])("%s no se reconoce", (_name, text) => {
    expect(readCommentMark(`${text}\ncuerpo`).kind).toBe("bad");
  });
});

describe("la marca de una tarea", () => {
  const mark = "<!-- menairos:tarea=T-03 hito=1 huella=d4ebbbea04f77a01 -->";

  it("es la línea que acaba el cuerpo", () => {
    expect(readTaskMark(`Tarea **T-03** del hito 1.\n\n${mark}`)).toEqual({
      kind: "ok",
      value: { task: "T-03", hito: 1, mode: null },
    });
    expect(readTaskMark(`texto\n\n${mark}\n\n`).kind).toBe("ok");
  });

  it("lleva modo si lo hay, y una huella de varias partes", () => {
    expect(
      readTaskMark(
        "x\n<!-- menairos:tarea=T-04 hito=2 modo=manual huella=d4ebbbea04f77a01.ab283e68ab747c02.24675a4d14cc4597 -->",
      ),
    ).toEqual({ kind: "ok", value: { task: "T-04", hito: 2, mode: "manual" } });
  });

  it("sin marca, no hay nada", () => {
    expect(readTaskMark("Un issue cualquiera")).toEqual({ kind: "none" });
    expect(readTaskMark("")).toEqual({ kind: "none" });
  });

  it.each([
    ["sin huella", "<!-- menairos:tarea=T-01 hito=1 -->"],
    ["huella corta", "<!-- menairos:tarea=T-01 hito=1 huella=abc -->"],
    ["tarea sin forma", "<!-- menairos:tarea=1 hito=1 huella=abcdef0123456789 -->"],
    ["con texto detrás", `${mark} fin`],
  ])("%s no se reconoce", (_name, text) => {
    expect(readTaskMark(`cuerpo\n\n${text}`).kind).toBe("bad");
  });

  const ok = { kind: "ok", value: { task: "T-03", hito: 1, mode: null } };

  it("se reconoce en cualquier línea, no solo en la última (H-10)", () => {
    expect(readTaskMark(`${mark}\nmás texto`)).toEqual(ok);
    expect(readTaskMark(`primero\n\n${mark}\n\n## Datos\n\n- **Rama:** \`fix/x\`\n`)).toEqual(ok);
    expect(readTaskMark(`${mark}\r\nmás texto\r\n`)).toEqual(ok);
  });

  it("dentro de un bloque de código no cuenta, ni con ``` ni con ~~~", () => {
    expect(readTaskMark(`Así se escribe:\n\n\`\`\`\n${mark}\n\`\`\`\n`)).toEqual({ kind: "none" });
    expect(readTaskMark(`~~~md\n${mark}\n~~~\n`)).toEqual({ kind: "none" });
    // Un bloque más largo no lo cierra una valla más corta, y uno sin cerrar llega hasta el final.
    expect(readTaskMark(`\`\`\`\`\n\`\`\`\n${mark}\n\`\`\`\`\n`)).toEqual({ kind: "none" });
    expect(readTaskMark(`\`\`\`\n${mark}\n`)).toEqual({ kind: "none" });
  });

  it("fuera del bloque sí: la marca de después de un bloque de código se lee", () => {
    expect(readTaskMark(`\`\`\`\n${mark}\n\`\`\`\n\n${mark}`)).toEqual(ok);
    expect(readTaskMark(`\`\`\`\nx\n\`\`\`\n${mark}\n`)).toEqual(ok);
  });

  it("una mal formada fuera de un bloque se avisa; la de dentro, no", () => {
    expect(readTaskMark("<!-- menairos:tarea=T-01 hito=1 -->\ntexto").kind).toBe("bad");
    expect(readTaskMark("```\n<!-- menairos:tarea=T-01 hito=1 -->\n```\n")).toEqual({
      kind: "none",
    });
  });

  it("dos marcas no se reconocen", () => {
    expect(readTaskMark(`${mark}\n${mark}`).kind).toBe("bad");
    expect(readTaskMark(`${mark}\ntexto\n${mark}`).kind).toBe("bad");
  });
});

describe("los datos de un issue de tarea", () => {
  const body = [
    "Tarea **T-02** del hito 1, área `general`.",
    "",
    "## Datos",
    "",
    "- **Rama:** `feat/h1-algo`",
    "- **Depende de:** T-01",
    "- **Necesita el portátil:** no",
    "- **La hace:** Claude",
    "- **Modo:** manual (etiqueta `modo:manual`)",
  ].join("\n");

  it("lee la rama, quién la hace y si necesita el portátil", () => {
    expect(readTaskFields(body)).toEqual({ branch: "feat/h1-algo", byCodex: false, local: false });
    expect(
      readTaskFields(
        body
          .replace("La hace:** Claude", "La hace:** Codex")
          .replace("portátil:** no", "portátil:** sí"),
      ),
    ).toEqual({ branch: "feat/h1-algo", byCodex: true, local: true });
    expect(readTaskFields(body.replaceAll("\n", "\r\n")).branch).toBe("feat/h1-algo");
  });

  it("«necesita el portátil» es local solo con «sí» o «si», no con otro texto que empiece por «s»", () => {
    const local = (value: string) =>
      readTaskFields(body.replace("portátil:** no", `portátil:** ${value}`)).local;
    expect([local("sí"), local("Sí"), local("si"), local("SI")]).toEqual([true, true, true, true]);
    expect([local("no"), local("sin necesidad"), local("solo si hace falta"), local("")]).toEqual([
      false,
      false,
      false,
      false,
    ]);
  });

  it("una línea de tres comillas invertidas con otra en su texto no abre un bloque: es texto", () => {
    const mark = "<!-- menairos:tarea=T-01 hito=1 huella=aaaaaaaaaaaaaaaa -->";
    expect(readTaskMark(`\`\`\`a\`b\n${mark}`)).toMatchObject({ kind: "ok" });
    expect(readTaskMark(`\`\`\`ts\n${mark}\n\`\`\``)).toEqual({ kind: "none" });
    expect(readTaskMark(`~~~a\`b\n${mark}\n~~~`)).toEqual({ kind: "none" });
  });

  it("sin las líneas no hay nada; y las de un bloque de código no cuentan", () => {
    expect(readTaskFields("Un issue cualquiera")).toEqual({
      branch: null,
      byCodex: false,
      local: false,
    });
    expect(readTaskFields(`\`\`\`\n${body}\n\`\`\``).branch).toBeNull();
    expect(readTaskFields("- **Rama:** sin comillas").branch).toBeNull();
  });
});

describe("el modo efectivo de una tarea", () => {
  it("la etiqueta, si no la marca y si no el valor por defecto; con dos etiquetas, ninguno", () => {
    expect(effectiveMode(["modo:manual"], "automatico", "didactico")).toBe("manual");
    expect(effectiveMode(["tipo:tarea"], "didactico", "automatico")).toBe("didactico");
    expect(effectiveMode([], null, "manual")).toBe("manual");
    expect(effectiveMode(["modo:manual", "modo:automatico"], "manual", "manual")).toBeNull();
  });
});

describe("menairos.toml", () => {
  it("lee modo.defecto y autonomia.paralelismo; sin ellos, automatico y 1", () => {
    expect(readConfig("")).toEqual({
      config: { defaultMode: "automatico", parallelism: 1 },
      problems: [],
    });
    const text = [
      "[menairos]",
      'version = "3.2.1"',
      "",
      "[modo]",
      'defecto = "didactico" # el del hito',
      "",
      "[autonomia]",
      "paralelismo = 3",
      "",
      "[otra]",
      "paralelismo = 9",
      'defecto = "manual"',
    ].join("\n");
    expect(readConfig(text)).toEqual({
      config: { defaultMode: "didactico", parallelism: 3 },
      problems: [],
    });
  });

  it("un valor que no vale da el valor por defecto y un aviso", () => {
    const result = readConfig('[modo]\ndefecto = "raro"\n[autonomia]\nparalelismo = 0\n');
    expect(result.config).toEqual({ defaultMode: "automatico", parallelism: 1 });
    expect(result.problems).toHaveLength(2);
    expect(readConfig("[autonomia]\nparalelismo = dos").problems[0]).toMatch(/paralelismo = dos/);
  });
});

describe("los avisos del seguimiento", () => {
  const tracking = (avisos: string[]) =>
    ["### Seguimiento del hito 1", "", "### Avisos", "", ...avisos].join("\n");

  it("el presupuesto agotado dice su día", () => {
    expect(
      readBudgetDays(
        tracking([
          "- Hito parado: algo.",
          "- Presupuesto del día agotado (2027-01-01): 30 de 30 sesiones.",
          "- Presupuesto del día agotado (2026-12-31): 30 de 30 sesiones.",
        ]),
      ),
    ).toEqual(["2027-01-01", "2026-12-31"]);
    expect(readBudgetDays(tracking(["- Ninguno."]))).toEqual([]);
    expect(readBudgetDays("sin avisos")).toEqual([]);
  });
});

describe("el milestone", () => {
  it("está publicado si su descripción lleva la marca", () => {
    expect(
      readMilestoneMark("Pagos.\n\n<!-- menairos:publicado hito=2 huella=2b3c4d5e6f708192 -->"),
    ).toEqual({ kind: "ok", value: { hito: 2 } });
    expect(readMilestoneMark("Pagos con tarjeta.")).toEqual({ kind: "none" });
    expect(readMilestoneMark("")).toEqual({ kind: "none" });
  });

  it("una marca mal formada se avisa", () => {
    expect(readMilestoneMark("<!-- menairos:publicado hito=2 -->").kind).toBe("bad");
    expect(
      readMilestoneMark("<!-- menairos:publicado hito=x huella=2b3c4d5e6f708192 -->").kind,
    ).toBe("bad");
  });

  it("el título es «Hito N — título» o «Hito N.1 — Corrección»", () => {
    expect(readMilestoneTitle("Hito 2 — Pagos")).toEqual({
      hito: 2,
      title: "Pagos",
      correction: false,
    });
    expect(readMilestoneTitle("Hito 12 — Un título largo")).toEqual({
      hito: 12,
      title: "Un título largo",
      correction: false,
    });
    expect(readMilestoneTitle("Hito 1.1 — Corrección")).toEqual({
      hito: 1,
      title: "Corrección",
      correction: true,
    });
    for (const title of [
      "Hito 1.2 — Corrección",
      "Hito 1.1 — Otra cosa",
      "Hito — Pagos",
      "Hito 2 - Pagos",
      "Hito 2 — ",
      "hito 2 — Pagos",
      "Sprint 2",
    ]) {
      expect(readMilestoneTitle(title), title).toBeNull();
    }
  });
});

describe("la tabla de seguimiento", () => {
  const table = (rows: string[]) =>
    [
      "<!-- menairos:comentario tipo=seguimiento hito=2 tarea=cierre papel=seguimiento intento=1 ejecucion=1 huella=2020202020202020 -->",
      "### Seguimiento del hito 2",
      "",
      "| Tarea | Estado | Paso | Sesiones | Tiempo |",
      "| --- | --- | --- | ---: | ---: |",
      ...rows,
      "",
      "### Avisos",
      "",
      "- Ninguno.",
      "",
    ].join("\n");

  it("lee las filas con su estado y su paso", () => {
    const result = readTracking(
      table([
        "| T-01 · #21 | hecha | PR #27 fusionado | 2 | 0:12:40 |",
        "| T-05 · #25 | esperando a Pedro | pruébala en tu PC y comenta | 1 | 0:06:30 |",
        "| T-06 · #26 | pendiente | espera a T-04 | 0 | 0:00:00 |",
      ]),
      2,
      "Seguimiento del hito 2 (#20)",
    );
    expect(result).toEqual({
      kind: "ok",
      problems: [],
      rows: [
        {
          task: "T-01",
          issue: 21,
          state: "hecha",
          step: "PR #27 fusionado",
          sessions: 2,
          time: "0:12:40",
        },
        {
          task: "T-05",
          issue: 25,
          state: "esperando a Pedro",
          step: "pruébala en tu PC y comenta",
          sessions: 1,
          time: "0:06:30",
        },
        {
          task: "T-06",
          issue: 26,
          state: "pendiente",
          step: "espera a T-04",
          sessions: 0,
          time: "0:00:00",
        },
      ],
    });
  });

  // H-08: los cuatro valores de «Tiempo» que deja Menairos 3.2.1 (hito-1.md, «Formatos»).
  it.each([
    ["—", "sin sesiones"],
    ["sin dato", "con sesiones sin medir"],
    ["0:43:12", "H:MM:SS"],
    ["12:05:09", "con horas de dos cifras"],
    ["0:25:25 (4 sin dato)", "H:MM:SS (N sin dato)"],
  ])("el tiempo «%s» (%s) se lee y se guarda tal cual", (time) => {
    const result = readTracking(
      table([`| T-01 · #2 | hecha | PR #5 fusionado | 2 | ${time} |`]),
      2,
      "S",
    );
    expect(result).toMatchObject({ kind: "ok", problems: [], rows: [{ task: "T-01", time }] });
  });

  it.each([
    "12",
    "0:43",
    "0:43:1",
    "sin datos",
    "0:25:25 (sin dato)",
    "0:25:25 (4 sin dato",
    "0:25:25 4 sin dato",
    "-",
    "",
  ])("el tiempo «%s» no es de 3.2.1: solo avisa su fila", (time) => {
    const result = readTracking(
      table([
        "| T-01 · #2 | hecha | PR #5 fusionado | 2 | 0:06:20 |",
        `| T-02 · #3 | hecha | PR #6 fusionado | 1 | ${time} |`,
        "| T-03 · #4 | pendiente | lista | 0 | — |",
      ]),
      2,
      "S",
    );
    expect(result).toMatchObject({ kind: "ok" });
    expect(result.kind === "ok" ? result.rows.map((row) => row.task) : []).toEqual([
      "T-01",
      "T-03",
    ]);
    expect(result.problems).toEqual([
      "S: la fila de T-02 no tiene sesiones y tiempo con su forma.",
    ]);
  });

  it("una tarea sin issue (paso «sin publicar») se lee, sin número de issue", () => {
    const result = readTracking(
      table([
        "| T-01 · #2 | hecha | PR #5 fusionado | 2 | 0:06:20 |",
        "| T-05 | pendiente | sin publicar | 0 | — |",
      ]),
      2,
      "S",
    );
    expect(result).toMatchObject({
      kind: "ok",
      problems: [],
      rows: [
        { task: "T-01", issue: 2 },
        { task: "T-05", issue: null, state: "pendiente", step: "sin publicar", time: "—" },
      ],
    });
  });

  it("un paso que no está en la lista de 3.2.1 se enseña tal cual, sin rechazar la fila", () => {
    const result = readTracking(
      table([
        "| T-01 · #2 | esperando a Pedro | modo manual: /implementar 2 | 0 | — |",
        "| T-02 · #3 | en curso | un paso que Menairos 3.3 inventó | 1 | sin dato |",
      ]),
      2,
      "S",
    );
    expect(result).toMatchObject({
      kind: "ok",
      problems: [],
      rows: [
        { task: "T-01", step: "modo manual: /implementar 2" },
        { task: "T-02", step: "un paso que Menairos 3.3 inventó" },
      ],
    });
  });

  it("acepta cada estado de 3.2.1", () => {
    const states = [
      "pendiente",
      "en curso",
      "en revisión",
      "esperando a Pedro",
      "local pendiente",
      "hecha",
    ];
    const result = readTracking(
      table(states.map((state, i) => `| T-0${i + 1} · #${i + 1} | ${state} | x | 0 | 0:00:00 |`)),
      2,
      "S",
    );
    expect(result.kind).toBe("ok");
    expect(result.kind === "ok" ? result.rows.map((row) => row.state) : []).toEqual(states);
  });

  it("una tabla sin filas es válida y vacía", () => {
    expect(readTracking(table([]), 2, "S")).toEqual({ kind: "ok", rows: [], problems: [] });
  });

  it.each([
    [
      "un estado que no es de 3.2.1",
      "| T-02 · #3 | atascada | sin paso | 1 | 0:02:00 |",
      /atascada/,
    ],
    ["columnas de menos", "| T-03 · #4 | pendiente | espera a T-02 |", /5 columnas/],
    ["columnas de más", "| T-03 · #4 | pendiente | a | 0 | 0:00:00 | x |", /5 columnas/],
    ["una tarea sin forma", "| Tarea 3 | pendiente | a | 0 | 0:00:00 |", /T-NN · #N/],
    [
      "sesiones que no son un número",
      "| T-03 · #4 | pendiente | a | x | 0:00:00 |",
      /sesiones y tiempo/,
    ],
    ["un tiempo sin su forma", "| T-03 · #4 | pendiente | a | 0 | 12 |", /sesiones y tiempo/],
  ])("%s: avisa solo de esa fila y las demás se leen", (_name, row, message) => {
    const result = readTracking(
      table([
        "| T-01 · #2 | hecha | PR #5 fusionado | 1 | 0:06:20 |",
        row,
        "| T-04 · #5 | pendiente | lista | 0 | — |",
      ]),
      2,
      "Seguimiento",
    );
    expect(result.kind).toBe("ok");
    expect(result.kind === "ok" ? result.rows.map((item) => item.task) : []).toEqual([
      "T-01",
      "T-04",
    ]);
    expect(result.problems).toHaveLength(1);
    expect(result.problems.join(" ")).toMatch(message);
  });

  it("sin el encabezado del hito, o con la cabecera cambiada, no se lee", () => {
    expect(readTracking(table([]).replace("hito 2", "hito 3"), 2, "S").kind).toBe("bad");
    expect(readTracking(table([]).replace("| Paso |", "| Pasos |"), 2, "S").kind).toBe("bad");
    expect(readTracking("", 2, "S").kind).toBe("bad");
    expect(readTracking(table([]).replace("| --- | --- |", "| --- |"), 2, "S").kind).toBe("bad");
  });
});

describe("la pregunta del director", () => {
  it("es la línea «Esperando a Pedro» de siguiente.md", () => {
    expect(
      readDirectorQuestion(
        "# Siguiente paso\n\n- **Hito:** 2.\n- **Esperando a Pedro:** ¿Cobramos por transferencia?\n",
      ),
    ).toEqual({ kind: "ok", value: "¿Cobramos por transferencia?" });
  });

  it("sin la línea no hay pregunta", () => {
    expect(readDirectorQuestion("# Siguiente paso\n\n- **Ahora:** T-04.\n")).toEqual({
      kind: "none",
    });
  });

  it("la línea sin pregunta, o repetida, no se reconoce", () => {
    expect(readDirectorQuestion("- **Esperando a Pedro:**\n").kind).toBe("bad");
    expect(readDirectorQuestion("- **Esperando a Pedro:**   \n").kind).toBe("bad");
    expect(
      readDirectorQuestion("- **Esperando a Pedro:** a\n- **Esperando a Pedro:** b").kind,
    ).toBe("bad");
  });
});
