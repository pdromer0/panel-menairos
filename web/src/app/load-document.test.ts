// What the page asks for a document and what it makes of the answer.
import { afterEach, describe, expect, it, vi } from "vitest";
import type { DocumentView } from "../shared/api.ts";
import { documentApiPath, loadDocument } from "./load-document.ts";
import { BAD_ANSWER, NO_SERVER } from "./load-summary.ts";

const PATH = "docs/director/acuerdo.md";

const documentOf = (path = PATH): DocumentView => ({
  path,
  title: "Acuerdo",
  markdown: "# Acuerdo\n\nTexto.",
  url: `https://github.com/ejemplo/tienda/blob/director/${path}`,
});

function answer(body: unknown, status = 200) {
  const fetchMock = vi.fn(
    async (_url: string, _init?: RequestInit) => new Response(JSON.stringify(body), { status }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("la petición", () => {
  it("pide /api/proyectos/DUEÑO/REPO/documento?ruta=RUTA con GET y JSON", async () => {
    const fetchMock = answer(documentOf());
    const controller = new AbortController();
    await loadDocument("ejemplo/tienda", PATH, 4, controller.signal);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("/api/proyectos/ejemplo/tienda/documento?ruta=docs%2Fdirector%2Facuerdo.md");
    expect(init?.method ?? "GET").toBe("GET");
    expect(init?.signal).toBe(controller.signal);
    expect(new Headers(init?.headers).get("accept")).toBe("application/json");
  });

  it("lo que lleva la dirección va codificado", () => {
    expect(documentApiPath("dueño/re po", "docs/a b&c.md")).toBe(
      "/api/proyectos/due%C3%B1o/re%20po/documento?ruta=docs%2Fa%20b%26c.md",
    );
  });
});

describe("qué evento da", () => {
  it("el documento, con el número de la petición", async () => {
    answer(documentOf());
    expect(await loadDocument("ejemplo/tienda", PATH, 7)).toEqual({
      type: "data",
      id: 7,
      document: documentOf(),
    });
  });

  it("un 404 documento-no-encontrado es «no está»", async () => {
    answer({ error: "documento-no-encontrado", detalle: "No está." }, 404);
    expect(await loadDocument("ejemplo/tienda", PATH, 3)).toEqual({ type: "missing", id: 3 });
  });

  it("otro 404 (el repo ya no está en la lista) es un fallo con su texto", async () => {
    answer({ error: "repo-fuera-de-la-lista", detalle: "Ese repo no está." }, 404);
    expect(await loadDocument("ejemplo/tienda", PATH, 3)).toEqual({
      type: "failed",
      id: 3,
      reason: "Ese repo no está.",
    });
  });

  it("un 404 que no es JSON es un fallo, no «no está»", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("<html>", { status: 404 })),
    );
    expect(await loadDocument("ejemplo/tienda", PATH, 3)).toEqual({
      type: "failed",
      id: 3,
      reason: "El servidor del panel respondió 404.",
    });
  });

  it.each([
    [502, { error: "github-no-responde", detalle: "GitHub no respondió." }, "GitHub no respondió."],
    [400, { error: "ruta-no-permitida", detalle: "Esa ruta no." }, "Esa ruta no."],
  ])("un %i da su texto para Pedro", async (status, body, reason) => {
    answer(body, status);
    expect(await loadDocument("ejemplo/tienda", PATH, 5)).toEqual({
      type: "failed",
      id: 5,
      reason,
    });
  });

  it("sin servidor", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("fallo de red");
      }),
    );
    expect(await loadDocument("ejemplo/tienda", PATH, 2)).toEqual({
      type: "failed",
      id: 2,
      reason: NO_SERVER,
    });
  });

  it.each([
    ["algo que no es un documento", { hola: 1 }],
    ["un documento de otra ruta", documentOf("docs/director/niveles.md")],
    ["un enlace que no es de GitHub", { ...documentOf(), url: "https://example.com/x" }],
    ["un título que no es texto", { ...documentOf(), title: 4 }],
    ["una ruta fuera de docs", { ...documentOf(), path: "README.md" }],
  ])("%s no se enseña", async (_name, body) => {
    answer(body);
    expect(await loadDocument("ejemplo/tienda", PATH, 9)).toEqual({
      type: "failed",
      id: 9,
      reason: BAD_ANSWER,
    });
  });

  it("una respuesta que no es JSON tampoco", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("no es json", { status: 200 })),
    );
    expect(await loadDocument("ejemplo/tienda", PATH, 1)).toEqual({
      type: "failed",
      id: 1,
      reason: BAD_ANSWER,
    });
  });
});
