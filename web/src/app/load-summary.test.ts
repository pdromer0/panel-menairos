import { afterEach, describe, expect, it, vi } from "vitest";
import { BAD_ANSWER, loadSummary, NO_SERVER, parseSummary } from "./load-summary.ts";

const ITEM = {
  type: "escalado",
  label: "Escalado",
  repo: "ejemplo/tienda",
  what: "Responde al escalado: T-03 · Elegir la pasarela",
  reference: "T-03 · #23",
  shortReference: "T-03",
  url: "https://github.com/ejemplo/tienda/issues/23",
  since: "2026-12-30T07:30:05Z",
  command: "gh issue edit 23 -R ejemplo/tienda --remove-label necesita-pedro",
  note: "Antes, contesta en el issue",
};

const PROJECT = {
  repo: "ejemplo/tienda",
  milestone: { number: 2, title: "Pagos", correction: false },
  tasksDone: 1,
  tasksTotal: 3,
  taskStates: ["hecha", "esperando a Pedro", "pendiente"],
  sessions: { spent: 6, limit: 20 },
  tocaCount: 2,
};

const OK = {
  readAt: "2026-12-30T12:00:00Z",
  list: "ok",
  repos: [
    {
      repo: "ejemplo/tienda",
      readAt: "2026-12-30T12:00:00Z",
      error: null,
      notices: [
        {
          code: "formato-no-reconocido",
          title: "Formato de Menairos no reconocido",
          details: ["Issue #2: la marca no es la de 3.2.1."],
        },
      ],
    },
    {
      repo: "ejemplo/borrado",
      readAt: "2026-12-30T12:00:01Z",
      error: { error: "repo-no-encontrado", detalle: "No existe" },
      notices: [],
    },
  ],
  toca: [ITEM, { ...ITEM, type: "otro", reference: "T-05 · seguimiento #20", command: null }],
  projects: [PROJECT],
};

function answer(body: unknown, status = 200) {
  const fetchMock = vi.fn(async () => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("qué pide", () => {
  it("al abrir, /api/resumen sin recargar", async () => {
    const fetchMock = answer(OK);
    await loadSummary(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0]).toEqual([
      "/api/resumen",
      { headers: { Accept: "application/json" }, signal: undefined },
    ]);
  });

  it("al recargar, /api/resumen?recargar=1", async () => {
    const fetchMock = answer(OK);
    await loadSummary(true);
    expect((fetchMock.mock.calls[0] as unknown[])[0]).toBe("/api/resumen?recargar=1");
  });

  it("pasa la señal para poder cancelar", async () => {
    const fetchMock = answer(OK);
    const controller = new AbortController();
    await loadSummary(false, controller.signal);
    const init = (fetchMock.mock.calls[0] as unknown[])[1] as { signal: AbortSignal };
    expect(init.signal).toBe(controller.signal);
  });
});

describe("qué evento da", () => {
  it("con repos, los datos", async () => {
    answer(OK);
    expect(await loadSummary(false)).toEqual({ type: "data", summary: OK });
  });

  it.each(["missing", "empty"])("con la lista %s, sin repos", async (list) => {
    answer({ readAt: null, list, repos: [], toca: [], projects: [] });
    expect(await loadSummary(false)).toEqual({ type: "no-repos", list });
  });

  it("una respuesta de error del panel da su texto para Pedro", async () => {
    answer({ error: "lista-no-legible", detalle: "La línea 3 no es dueño/repo." }, 500);
    expect(await loadSummary(false)).toEqual({
      type: "failed",
      detail: "La línea 3 no es dueño/repo.",
    });
  });

  it.each([
    ["sin cuerpo JSON", new Response("<html>", { status: 502 })],
    ["con un cuerpo sin detalle", new Response('{"error":"x"}', { status: 500 })],
    ["con un detalle vacío", new Response('{"error":"x","detalle":""}', { status: 500 })],
  ])("un error %s dice el estado", async (_name, response) => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => response),
    );
    const event = await loadSummary(false);
    expect(event).toEqual({
      type: "failed",
      detail: `El servidor del panel respondió ${response.status}.`,
    });
  });

  it("si fetch rechaza, dice que el servidor no responde", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    expect(await loadSummary(false)).toEqual({ type: "failed", detail: NO_SERVER });
  });

  it("un 200 que no es JSON es una respuesta que no se entiende", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("hola", { status: 200 })),
    );
    expect(await loadSummary(false)).toEqual({ type: "failed", detail: BAD_ANSWER });
  });

  it("un 200 con otra forma no se usa", async () => {
    answer({ readAt: 3, list: "ok", repos: "no" });
    expect(await loadSummary(false)).toEqual({ type: "failed", detail: BAD_ANSWER });
  });
});

describe("la forma de la respuesta", () => {
  it("H-15: admite un proyecto con el hito 0 en curso (y su corrección) y sesiones sin límite", () => {
    for (const milestone of [
      { number: 0, title: "Cimientos", correction: false },
      { number: 0, title: "Corrección", correction: true },
    ]) {
      const project = { ...PROJECT, milestone, sessions: { spent: 0, limit: null } };
      expect(parseSummary({ ...OK, projects: [project] })?.projects).toEqual([project]);
    }
  });

  it("admite la que da el servidor", () => {
    expect(parseSummary(OK)).toEqual(OK);
    expect(
      parseSummary({ readAt: null, list: "missing", repos: [], toca: [], projects: [] }),
    ).toEqual({
      readAt: null,
      list: "missing",
      repos: [],
      toca: [],
      projects: [],
    });
  });

  it.each([
    ["no es un objeto", "texto"],
    ["es una lista", []],
    ["es null", null],
    ["readAt no es fecha", { ...OK, readAt: "ayer" }],
    ["readAt es un número", { ...OK, readAt: 5 }],
    ["falta readAt", { list: "ok", repos: [], toca: [], projects: [] }],
    ["la lista tiene otro estado", { ...OK, list: "otro" }],
    ["repos no es una lista", { ...OK, repos: {} }],
    [
      "un repo sin nombre",
      { ...OK, repos: [{ repo: "", readAt: OK.readAt, error: null, notices: [] }] },
    ],
    ["un repo sin hora", { ...OK, repos: [{ repo: "a/b", error: null, notices: [] }] }],
    ["un repo sin error", { ...OK, repos: [{ repo: "a/b", readAt: OK.readAt, notices: [] }] }],
    ["un repo sin avisos", { ...OK, repos: [{ repo: "a/b", readAt: OK.readAt, error: null }] }],
    [
      "un aviso con otro código",
      {
        ...OK,
        repos: [
          {
            repo: "a/b",
            readAt: OK.readAt,
            error: null,
            notices: [{ code: "otro", title: "x", details: [] }],
          },
        ],
      },
    ],
    [
      "un aviso sin título",
      {
        ...OK,
        repos: [
          {
            repo: "a/b",
            readAt: OK.readAt,
            error: null,
            notices: [{ code: "pausa-ilegible", title: "", details: [] }],
          },
        ],
      },
    ],
    [
      "un aviso con detalles que no son texto",
      {
        ...OK,
        repos: [
          {
            repo: "a/b",
            readAt: OK.readAt,
            error: null,
            notices: [{ code: "pausa-ilegible", title: "x", details: [3] }],
          },
        ],
      },
    ],
    [
      "un error con otro código",
      {
        ...OK,
        repos: [
          { repo: "a/b", readAt: OK.readAt, error: { error: "otro", detalle: "x" }, notices: [] },
        ],
      },
    ],
    [
      "un error sin texto",
      {
        ...OK,
        repos: [{ repo: "a/b", readAt: OK.readAt, error: { error: "gh-sin-sesion" }, notices: [] }],
      },
    ],
    ["falta toca", { readAt: OK.readAt, list: "ok", repos: [], projects: [] }],
    ["faltan los proyectos", { readAt: OK.readAt, list: "ok", repos: [], toca: [] }],
    ["los proyectos no son una lista", { ...OK, projects: {} }],
    ["un proyecto sin repo", { ...OK, projects: [{ ...PROJECT, repo: "" }] }],
    [
      "un proyecto de un repo que no se pudo leer",
      { ...OK, projects: [{ ...PROJECT, repo: "ejemplo/borrado" }] },
    ],
    [
      "un proyecto de un repo que no está en la lista",
      { ...OK, projects: [{ ...PROJECT, repo: "ejemplo/otro" }] },
    ],
    [
      "un hito en curso sin número",
      { ...OK, projects: [{ ...PROJECT, milestone: { title: "x", correction: false } }] },
    ],
    [
      "un hito en curso sin título",
      { ...OK, projects: [{ ...PROJECT, milestone: { number: 1, correction: false } }] },
    ],
    [
      "un hito en curso con el número negativo",
      {
        ...OK,
        projects: [{ ...PROJECT, milestone: { number: -1, title: "x", correction: false } }],
      },
    ],
    [
      "un hito en curso con el número decimal",
      {
        ...OK,
        projects: [{ ...PROJECT, milestone: { number: 0.5, title: "x", correction: false } }],
      },
    ],
    [
      "un límite de sesiones de 0",
      { ...OK, projects: [{ ...PROJECT, sessions: { spent: 1, limit: 0 } }] },
    ],
    [
      "un hito en curso sin «corrección»",
      { ...OK, projects: [{ ...PROJECT, milestone: { number: 1, title: "x" } }] },
    ],
    [
      "un estado de tarea que no es de 3.2.1",
      { ...OK, projects: [{ ...PROJECT, taskStates: ["hecha", "atascada", "pendiente"] }] },
    ],
    ["más tareas que estados", { ...OK, projects: [{ ...PROJECT, tasksTotal: 4 }] }],
    ["más hechas que totales", { ...OK, projects: [{ ...PROJECT, tasksDone: 4 }] }],
    ["tareas hechas negativas", { ...OK, projects: [{ ...PROJECT, tasksDone: -1 }] }],
    ["sesiones sin gastadas", { ...OK, projects: [{ ...PROJECT, sessions: { limit: 20 } }] }],
    [
      "un límite que no es un número",
      { ...OK, projects: [{ ...PROJECT, sessions: { spent: 1, limit: "20" } }] },
    ],
    [
      "una cuenta de lo que toca que no es un número",
      { ...OK, projects: [{ ...PROJECT, tocaCount: "2" }] },
    ],
    ["toca no es una lista", { ...OK, toca: {} }],
    ["un elemento de otro tipo", { ...OK, toca: [{ ...ITEM, type: "otro-tipo" }] }],
    ["un elemento sin texto de qué hacer", { ...OK, toca: [{ ...ITEM, what: undefined }] }],
    ["un elemento con la espera que no es fecha", { ...OK, toca: [{ ...ITEM, since: "ayer" }] }],
    ["un elemento con la orden vacía", { ...OK, toca: [{ ...ITEM, command: "" }] }],
    ["un elemento con la orden que no es texto", { ...OK, toca: [{ ...ITEM, command: 4 }] }],
    ["un elemento sin repo", { ...OK, toca: [{ ...ITEM, repo: "" }] }],
    ...["javascript:alert(1)", "http://github.com/x", "//github.com/x", "/x", "", 3, null].map(
      (url): [string, unknown] => [
        `un enlace que no es de GitHub (${String(url)})`,
        { ...OK, toca: [{ ...ITEM, url }] },
      ],
    ),
  ] as [string, unknown][])("rechaza si %s", (_name, value) => {
    expect(parseSummary(value)).toBeNull();
  });

  it("solo se queda con lo que conoce", () => {
    const parsed = parseSummary({ ...OK, extra: "x" });
    expect(parsed).toEqual(OK);
    expect(parsed).not.toHaveProperty("extra");
  });
});
