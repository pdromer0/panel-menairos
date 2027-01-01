import { describe, expect, it } from "vitest";
import {
  isApp,
  isTrusted,
  ownerOf,
  readCommentMark,
  readDirectorQuestion,
  readMilestoneMark,
  readMilestoneTitle,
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

  it("una marca que no es la última línea no se reconoce", () => {
    expect(readTaskMark(`${mark}\nmás texto`).kind).toBe("bad");
  });

  it("dos marcas no se reconocen", () => {
    expect(readTaskMark(`${mark}\n${mark}`).kind).toBe("bad");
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
    expect(readTracking(table([]), 2, "S")).toEqual({ kind: "ok", rows: [] });
  });

  it.each([
    [
      "un estado que no es de 3.2.1",
      "| T-02 · #3 | atascada | sin paso | 1 | 0:02:00 |",
      /atascada/,
    ],
    ["columnas de menos", "| T-03 · #4 | pendiente | espera a T-02 |", /5 columnas/],
    ["columnas de más", "| T-03 · #4 | pendiente | a | 0 | 0:00:00 | x |", /5 columnas/],
    ["una tarea sin su issue", "| T-03 | pendiente | a | 0 | 0:00:00 |", /T-NN · #N/],
    [
      "sesiones que no son un número",
      "| T-03 · #4 | pendiente | a | x | 0:00:00 |",
      /sesiones y tiempo/,
    ],
    ["un tiempo sin su forma", "| T-03 · #4 | pendiente | a | 0 | 12 |", /sesiones y tiempo/],
  ])("%s: toda la tabla se rechaza, con lo que falló", (_name, row, message) => {
    const result = readTracking(
      table(["| T-01 · #2 | hecha | PR #5 fusionado | 1 | 0:06:20 |", row]),
      2,
      "Seguimiento",
    );
    expect(result.kind).toBe("bad");
    expect(result.kind === "bad" ? result.problems.join(" ") : "").toMatch(message);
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
