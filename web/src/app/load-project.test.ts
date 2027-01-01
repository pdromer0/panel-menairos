import { afterEach, describe, expect, it, vi } from "vitest";
import { loadProject, projectApiPath } from "./load-project.ts";
import { BAD_ANSWER, NO_SERVER } from "./load-summary.ts";
import { detailOf, taskOf } from "./testing/projects.ts";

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
  it("pide /api/proyectos/DUEÑO/REPO con GET y JSON", async () => {
    const fetchMock = answer(detailOf("ejemplo/tienda"));
    const controller = new AbortController();
    await loadProject("ejemplo/tienda", 4, controller.signal);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("/api/proyectos/ejemplo/tienda");
    expect(init?.method ?? "GET").toBe("GET");
    expect(init?.signal).toBe(controller.signal);
    expect(new Headers(init?.headers).get("accept")).toBe("application/json");
  });

  it("lo que lleva la dirección va codificado", () => {
    expect(projectApiPath("dueño/re po")).toBe("/api/proyectos/due%C3%B1o/re%20po");
    expect(projectApiPath("a/b?c")).toBe("/api/proyectos/a/b%3Fc");
  });
});

describe("qué evento da", () => {
  it("con hito en curso, los datos, con el número de la petición", async () => {
    const detail = detailOf("ejemplo/tienda", { tasks: [taskOf("T-01", "hecha")] });
    answer(detail);
    expect(await loadProject("ejemplo/tienda", 7)).toEqual({ type: "data", id: 7, detail });
  });

  it("sin hito en curso, el evento de sin hito", async () => {
    const detail = detailOf("ejemplo/blog", { milestone: null });
    answer(detail);
    expect(await loadProject("ejemplo/blog", 2)).toEqual({ type: "no-milestone", id: 2, detail });
  });

  it("el repo puede venir con otras mayúsculas", async () => {
    answer(detailOf("ejemplo/tienda"));
    expect((await loadProject("Ejemplo/Tienda", 1)).type).toBe("data");
  });

  it("una respuesta de error del panel da su texto para Pedro", async () => {
    answer({ error: "github-no-responde", detalle: "GitHub no respondió." }, 502);
    expect(await loadProject("ejemplo/tienda", 3)).toEqual({
      type: "failed",
      id: 3,
      reason: "GitHub no respondió.",
    });
  });

  it("un error sin texto dice el estado", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("<html>", { status: 404 })),
    );
    expect(await loadProject("ejemplo/tienda", 3)).toEqual({
      type: "failed",
      id: 3,
      reason: "El servidor del panel respondió 404.",
    });
  });

  it("si fetch rechaza, dice que el servidor no responde", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    expect(await loadProject("ejemplo/tienda", 3)).toEqual({
      type: "failed",
      id: 3,
      reason: NO_SERVER,
    });
  });

  it("un 200 que no es JSON, o con otra forma, no se usa", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response("hola", { status: 200 })),
    );
    expect(await loadProject("ejemplo/tienda", 3)).toEqual({
      type: "failed",
      id: 3,
      reason: BAD_ANSWER,
    });
    answer({ repo: "ejemplo/tienda" });
    expect(await loadProject("ejemplo/tienda", 3)).toEqual({
      type: "failed",
      id: 3,
      reason: BAD_ANSWER,
    });
  });

  it("el detalle de otro proyecto no vale", async () => {
    answer(detailOf("ejemplo/recetas"));
    expect(await loadProject("ejemplo/tienda", 3)).toEqual({
      type: "failed",
      id: 3,
      reason: BAD_ANSWER,
    });
  });
});

const DOC = { kind: "acuerdo", title: "Acuerdo", path: "docs/director/acuerdo.md" } as const;
const SPEC = {
  hito: 2,
  path: "docs/specs/hito-2.md",
  url: "https://github.com/ejemplo/tienda/blob/HEAD/docs/specs/hito-2.md",
  objective: "Cobrar.",
  exitCriteria: null,
  validation: "- ✅ Algo",
};
const ADR = {
  number: 1,
  title: "Node con PostgreSQL",
  type: "stack",
  decidedBy: "pedro",
  date: "2026-12-01T00:00:00Z",
  path: "docs/decisiones/0001-node-y-postgres.md",
};

describe("la forma de la respuesta", () => {
  const good = detailOf("ejemplo/tienda", {
    director: true,
    documents: [DOC],
    specification: SPEC,
    decisions: [ADR],
    tasks: [
      taskOf("T-01", "hecha", {
        pull: { number: 5, url: "https://github.com/a/b/pull/5", state: "merged" },
      }),
    ],
    closed: [
      {
        version: "v0.1.0",
        number: 1,
        title: "Uno",
        date: "2026-12-10T18:00:00Z",
        url: "https://github.com/ejemplo/tienda/releases/tag/v0.1.0",
      },
    ],
  });

  it.each([
    [
      "un enlace de tarea que no es de GitHub",
      { tasks: [{ ...good.tasks[0], issue: { number: 1, url: "javascript:alert(1)" } }] },
    ],
    [
      "un enlace a un PR que no es de GitHub",
      {
        tasks: [
          { ...good.tasks[0], pull: { number: 1, url: "http://github.com/a", state: "open" } },
        ],
      },
    ],
    [
      "un PR con un estado que no existe",
      {
        tasks: [
          {
            ...good.tasks[0],
            pull: { number: 1, url: "https://github.com/a/b/pull/1", state: "otro" },
          },
        ],
      },
    ],
    [
      "una tarea con un estado que no es de 3.2.1",
      { tasks: [{ ...good.tasks[0], state: "atascada" }] },
    ],
    ["una tarea sin id", { tasks: [{ ...good.tasks[0], id: "" }] }],
    ["unas sesiones que no son un número", { tasks: [{ ...good.tasks[0], sessions: "1" }] }],
    ["un hito cerrado sin fecha", { closed: [{ ...good.closed[0], date: "ayer" }] }],
    [
      "un hito cerrado con el enlace fuera de GitHub",
      { closed: [{ ...good.closed[0], url: "https://ejemplo.org/x" }] },
    ],
    ["un hito cerrado sin versión", { closed: [{ ...good.closed[0], version: "" }] }],
    [
      "el enlace a los issues fuera de GitHub",
      { links: { issues: "/issues", pulls: good.links.pulls } },
    ],
    ["sin enlaces", { links: null }],
    ["un aviso de otro código", { notices: [{ code: "otro", title: "x", details: [] }] }],
    ["sin hora de lectura", { readAt: "ayer" }],
    ["unas sesiones sin gastadas", { sessions: { limit: 20 } }],
    // T-05: documentos, especificación y decisiones.
    ["sin saber si hay director", { director: "sí" }],
    ["un documento con un tipo que no es del director", { documents: [{ ...DOC, kind: "otro" }] }],
    ["un documento con una ruta fuera de docs", { documents: [{ ...DOC, path: "README.md" }] }],
    ["un documento que no es Markdown", { documents: [{ ...DOC, path: "docs/director/a.txt" }] }],
    ["documentos que no son una lista", { documents: null }],
    [
      "un extracto sin enlace a GitHub",
      { specification: { ...SPEC, url: "https://example.com/x" } },
    ],
    ["un extracto con una sección que no es texto", { specification: { ...SPEC, objective: 3 } }],
    ["un extracto con un número de hito negativo", { specification: { ...SPEC, hito: -1 } }],
    ["un extracto con un número de hito decimal", { specification: { ...SPEC, hito: 1.5 } }],
    ["un extracto con una sección vacía", { specification: { ...SPEC, validation: "" } }],
    ["un ADR con un número negativo", { decisions: [{ ...ADR, number: -1 }] }],
    ["un ADR sin número", { decisions: [{ ...ADR, number: undefined }] }],
    // Un issue o un PR empiezan en 1 (T-09: el 0 solo vale para un hito o un ADR).
    [
      "un enlace de tarea con el número 0",
      {
        tasks: [{ ...good.tasks[0], issue: { number: 0, url: "https://github.com/a/b/issues/0" } }],
      },
    ],
    [
      "un PR con el número 0",
      {
        tasks: [
          {
            ...good.tasks[0],
            pull: { number: 0, url: "https://github.com/a/b/pull/0", state: "open" },
          },
        ],
      },
    ],
    ["un límite de sesiones de 0", { sessions: { spent: 0, limit: 0 } }],
    ["un hito cerrado con el número negativo", { closed: [{ ...good.closed[0], number: -1 }] }],
    ["un ADR con una fecha que no es fecha", { decisions: [{ ...ADR, date: "ayer" }] }],
    ["un ADR con una ruta fuera de docs", { decisions: [{ ...ADR, path: "../x.md" }] }],
    ["un ADR sin título", { decisions: [{ ...ADR, title: "" }] }],
    ["decisiones que no son una lista", { decisions: {} }],
  ])("rechaza %s", async (_name, change) => {
    answer({ ...good, ...change });
    expect(await loadProject("ejemplo/tienda", 1)).toEqual({
      type: "failed",
      id: 1,
      reason: BAD_ANSWER,
    });
  });

  it("admite la respuesta buena", async () => {
    answer(good);
    expect((await loadProject("ejemplo/tienda", 1)).type).toBe("data");
  });

  // H-15 (T-09): el hito 0 y el ADR 0000 existen.
  it("admite el 0 donde el servidor lo da: hito en curso, hito cerrado, extracto de hito-0.md y ADR 0000", async () => {
    const zero = {
      ...good,
      milestone: { number: 0, title: "Cimientos", correction: false },
      sessions: { spent: 0, limit: null },
      closed: [{ ...good.closed[0], number: 0, title: "Cimientos" }],
      specification: { ...SPEC, hito: 0, path: "docs/specs/hito-0.md" },
      decisions: [{ ...ADR, number: 0, path: "docs/decisiones/0000-inicio.md" }],
    };
    answer(zero);
    expect(await loadProject("ejemplo/tienda", 1)).toEqual({ type: "data", id: 1, detail: zero });
  });

  it("admite la corrección del hito 0 como hito en curso", async () => {
    const zero = { ...good, milestone: { number: 0, title: "Corrección", correction: true } };
    answer(zero);
    expect((await loadProject("ejemplo/tienda", 1)).type).toBe("data");
  });
});
