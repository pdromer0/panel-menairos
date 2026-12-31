import { afterEach, describe, expect, it, vi } from "vitest";
import { BAD_ANSWER, loadSummary, NO_SERVER, parseSummary } from "./load-summary.ts";

const OK = {
  readAt: "2026-12-30T12:00:00Z",
  list: "ok",
  repos: [
    { repo: "ejemplo/tienda", readAt: "2026-12-30T12:00:00Z", error: null },
    {
      repo: "ejemplo/borrado",
      readAt: "2026-12-30T12:00:01Z",
      error: { error: "repo-no-encontrado", detalle: "No existe" },
    },
  ],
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
    answer({ readAt: null, list, repos: [] });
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
  it("admite la que da el servidor", () => {
    expect(parseSummary(OK)).toEqual(OK);
    expect(parseSummary({ readAt: null, list: "missing", repos: [] })).toEqual({
      readAt: null,
      list: "missing",
      repos: [],
    });
  });

  it.each([
    ["no es un objeto", "texto"],
    ["es una lista", []],
    ["es null", null],
    ["readAt no es fecha", { ...OK, readAt: "ayer" }],
    ["readAt es un número", { ...OK, readAt: 5 }],
    ["falta readAt", { list: "ok", repos: [] }],
    ["la lista tiene otro estado", { ...OK, list: "otro" }],
    ["repos no es una lista", { ...OK, repos: {} }],
    ["un repo sin nombre", { ...OK, repos: [{ repo: "", readAt: OK.readAt, error: null }] }],
    ["un repo sin hora", { ...OK, repos: [{ repo: "a/b", error: null }] }],
    ["un repo sin error", { ...OK, repos: [{ repo: "a/b", readAt: OK.readAt }] }],
    [
      "un error con otro código",
      {
        ...OK,
        repos: [{ repo: "a/b", readAt: OK.readAt, error: { error: "otro", detalle: "x" } }],
      },
    ],
    [
      "un error sin texto",
      {
        ...OK,
        repos: [{ repo: "a/b", readAt: OK.readAt, error: { error: "gh-sin-sesion" } }],
      },
    ],
  ])("rechaza si %s", (_name, value) => {
    expect(parseSummary(value)).toBeNull();
  });

  it("solo se queda con lo que conoce", () => {
    const parsed = parseSummary({ ...OK, extra: "x" });
    expect(parsed).toEqual(OK);
    expect(parsed).not.toHaveProperty("extra");
  });
});
