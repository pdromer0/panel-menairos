// @vitest-environment jsdom
// hito-1.md «Documentos, especificación y decisiones»: las tres pestañas, un documento formateado con su
// «Ver en GitHub», y lo que pasa al elegir, fallar, reintentar o llegar un resumen nuevo (las celdas de la
// tabla están una a una en document-state.test.ts; aquí, lo que se ve).
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DocumentView, ProjectDetail, Summary } from "../shared/api.ts";
import { createPageRouter } from "./render-app.tsx";
import { detailOf, projectWith } from "./testing/projects.ts";

const READ = new Date(2026, 11, 30, 12, 0, 0).toISOString();
const repo = (name: string) => ({ repo: name, readAt: READ, error: null, notices: [] });

const tiendaProject = projectWith("ejemplo/tienda", ["hecha", "pendiente"], {
  milestone: { number: 2, title: "Pagos", correction: false },
});
const agendaProject = projectWith("ejemplo/agenda", ["pendiente"]);

const SUMMARY: Summary = {
  readAt: READ,
  list: "ok",
  repos: [repo("ejemplo/tienda"), repo("ejemplo/agenda")],
  toca: [],
  projects: [tiendaProject, agendaProject],
};
/** The summary after «Recargar» in which the project of the document is gone. */
const WITHOUT_TIENDA: Summary = {
  ...SUMMARY,
  repos: [repo("ejemplo/agenda")],
  projects: [agendaProject],
};

const ACUERDO = "docs/director/acuerdo.md";
const SIGUIENTE = "docs/director/siguiente.md";
const HALLAZGOS = "docs/director/hallazgos.md";
const ADR_2 = "docs/decisiones/0002-pasarela-de-pago.md";
const ADR_1 = "docs/decisiones/0001-node-y-postgres.md";

const TIENDA = detailOf("ejemplo/tienda", {
  milestone: { number: 2, title: "Pagos", correction: false },
  director: true,
  documents: [
    { kind: "acuerdo", title: "Acuerdo", path: ACUERDO },
    { kind: "siguiente", title: "Siguiente paso", path: SIGUIENTE },
    { kind: "hallazgos", title: "Hallazgos", path: HALLAZGOS },
  ],
  specification: {
    hito: 2,
    path: "docs/specs/hito-2.md",
    url: "https://github.com/ejemplo/tienda/blob/HEAD/docs/specs/hito-2.md",
    objective: "Cobrar los pedidos con **tarjeta**.",
    exitCriteria: "- Un pedido de prueba se cobra.\n- Un pago rechazado no cobra.",
    validation: "- 👁 Pedro cobra un pedido de prueba.",
  },
  decisions: [
    {
      number: 2,
      title: "Una sola pasarela de pago",
      type: "arquitectura",
      decidedBy: "director",
      date: "2026-12-28T00:00:00Z",
      path: ADR_2,
    },
    {
      number: 1,
      title: "Node con PostgreSQL",
      type: "stack",
      decidedBy: "pedro",
      date: "2026-12-01T00:00:00Z",
      path: ADR_1,
    },
  ],
});

const DOCUMENTS: Record<string, string> = {
  [ACUERDO]: "# Acuerdo\n\nLo **acordado** con Pedro.",
  [SIGUIENTE]:
    "# Siguiente paso\n\n- Hacer la pasarela.\n- Cobrar [aquí](https://pasarela.example.com).",
  [HALLAZGOS]: "# Hallazgos\n\nUn hallazgo.",
  [ADR_2]:
    "# ADR 0002 — Una sola pasarela de pago\n\n- **Tipo:** arquitectura\n\nDetrás de un módulo.",
  [ADR_1]: "# ADR 0001 — Node con PostgreSQL\n\nNode 26 y PostgreSQL.",
};

const documentBody = (path: string, markdown = DOCUMENTS[path] ?? ""): DocumentView => ({
  path,
  title: markdown.split("\n")[0]?.replace(/^#\s*/, "") ?? path,
  markdown,
  url: `https://github.com/ejemplo/tienda/blob/${path.startsWith("docs/director") ? "director" : "HEAD"}/${path}`,
});

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

type Answer = Response | Promise<Response> | (() => Response | Promise<Response>);

/** What the server answers: the summaries in order, each detail, and each document by its route. */
let summaries: Answer[] = [];
let details: Record<string, ProjectDetail> = {};
let documents: Record<string, Answer> = {};
/** The routes of the documents that were asked, in order. */
let askedDocuments: string[] = [];

const settle = (answer: Answer) => (typeof answer === "function" ? answer() : answer);

function stubFetch() {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url.startsWith("/api/resumen")) {
        const next = summaries.shift();
        if (next === undefined) {
          throw new Error("fetch sin resumen preparado");
        }
        return settle(next);
      }
      const asked = /^\/api\/proyectos\/([^/]+\/[^/?]+)\/documento\?ruta=(.*)$/.exec(url);
      if (asked !== null) {
        const route = decodeURIComponent(asked[2] ?? "");
        askedDocuments.push(route);
        const answer = documents[route] ?? json(documentBody(route));
        return settle(answer);
      }
      const name = decodeURIComponent(url.slice("/api/proyectos/".length));
      return json(details[name] ?? detailOf(name));
    }),
  );
}

function open(path: string) {
  const page = createPageRouter(path);
  render(page.element);
  return page.router;
}

/** The detail of the project; before the page has drawn it, the whole body, so a `findBy…` can wait for it. */
const detail = () => (document.querySelector(".det") ?? document.body) as HTMLElement;
const docLinks = () => within(detail()).getAllByRole("list", { name: "Documentos del director" });

beforeEach(() => {
  summaries = [json(SUMMARY)];
  details = { "ejemplo/tienda": TIENDA };
  documents = {};
  askedDocuments = [];
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 30, 12, 3, 0));
  stubFetch();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("la pestaña Documentos", () => {
  it("lista los que existen, en su orden, y abre el siguiente paso, formateado y con «Ver en GitHub»", async () => {
    open("/proyecto/ejemplo/tienda/documentos");
    const article = await screen.findByRole("article", { name: "Siguiente paso" });
    const list = within(detail()).getByRole("list", { name: "Documentos del director" });
    expect(
      within(list)
        .getAllByRole("button")
        .map((button) => button.textContent),
    ).toEqual(["Acuerdo", "Siguiente paso", "Hallazgos"]);
    expect(
      within(list).getByRole("button", { name: "Siguiente paso" }).getAttribute("aria-current"),
    ).toBe("true");
    expect(
      within(list).getByRole("button", { name: "Acuerdo" }).getAttribute("aria-current"),
    ).toBeNull();
    // Formateado: un título, una lista y un enlace; no el texto de Markdown.
    expect(article.querySelector("h3")?.textContent).toBe("Siguiente paso");
    expect([...article.querySelectorAll("li")].map((item) => item.textContent)).toEqual([
      "Hacer la pasarela.",
      "Cobrar aquí.",
    ]);
    expect(article.textContent).not.toContain("**");
    expect(within(article).getByRole("link", { name: "aquí" }).getAttribute("href")).toBe(
      "https://pasarela.example.com/",
    );
    expect(within(article).getByRole("link", { name: "Ver en GitHub" }).getAttribute("href")).toBe(
      `https://github.com/ejemplo/tienda/blob/director/${SIGUIENTE}`,
    );
    expect(askedDocuments).toEqual([SIGUIENTE]);
  });

  it("sin siguiente paso abre el primero que exista", async () => {
    details = {
      "ejemplo/tienda": {
        ...TIENDA,
        documents: [TIENDA.documents[0], TIENDA.documents[2]].flatMap((one) => (one ? [one] : [])),
      },
    };
    open("/proyecto/ejemplo/tienda/documentos");
    await screen.findByRole("article", { name: "Acuerdo" });
    expect(askedDocuments).toEqual([ACUERDO]);
  });

  it("elegir otro lo pide, dice «Cargando…» y lo enseña; el elegido lleva aria-current", async () => {
    const pending = deferred<Response>();
    documents = { [HALLAZGOS]: () => pending.promise };
    const user = userEvent.setup();
    open("/proyecto/ejemplo/tienda/documentos");
    await screen.findByRole("article", { name: "Siguiente paso" });
    await user.click(within(detail()).getByRole("button", { name: "Hallazgos" }));
    await within(detail()).findByText("Cargando…");
    expect(screen.queryByRole("article")).toBeNull();
    expect(
      within(detail()).getByRole("button", { name: "Hallazgos" }).getAttribute("aria-current"),
    ).toBe("true");
    await act(async () => pending.resolve(json(documentBody(HALLAZGOS))));
    const article = await screen.findByRole("article", { name: "Hallazgos" });
    expect(article.textContent).toContain("Un hallazgo.");
    expect(askedDocuments).toEqual([SIGUIENTE, HALLAZGOS]);
  });

  it("al volver de otra pestaña no lo pide otra vez ni cambia el documento elegido", async () => {
    const user = userEvent.setup();
    open("/proyecto/ejemplo/tienda/documentos");
    await screen.findByRole("article", { name: "Siguiente paso" });
    await user.click(within(detail()).getByRole("button", { name: "Acuerdo" }));
    await screen.findByRole("article", { name: "Acuerdo" });
    await user.click(within(detail()).getByRole("link", { name: "Especificación" }));
    await within(detail()).findByText("Objetivo");
    await user.click(within(detail()).getByRole("link", { name: "Documentos" }));
    await screen.findByRole("article", { name: "Acuerdo" });
    expect(askedDocuments).toEqual([SIGUIENTE, ACUERDO]);
  });

  it("sin rama director dice «Este proyecto no tiene director» y no pide ningún documento", async () => {
    details = { "ejemplo/tienda": { ...TIENDA, director: false, documents: [] } };
    open("/proyecto/ejemplo/tienda/documentos");
    await screen.findByText("Este proyecto no tiene director.");
    expect(askedDocuments).toEqual([]);
  });

  it("con la rama director pero sin documentos, lo dice", async () => {
    details = { "ejemplo/tienda": { ...TIENDA, documents: [] } };
    open("/proyecto/ejemplo/tienda/documentos");
    await screen.findByText("La rama director aún no tiene documentos que enseñar.");
    expect(askedDocuments).toEqual([]);
  });

  it("un documento que ya no existe lo dice, sin entrar en un bucle de peticiones", async () => {
    documents = {
      [SIGUIENTE]: json({ error: "documento-no-encontrado", detalle: "No está." }, 404),
    };
    open("/proyecto/ejemplo/tienda/documentos");
    await screen.findByText(`El documento ${SIGUIENTE} ya no está en el proyecto.`);
    // La lista sigue, y se puede elegir otro.
    expect(within(detail()).getAllByRole("button")).toHaveLength(3);
    await waitFor(() => expect(askedDocuments).toEqual([SIGUIENTE]));
  });

  it("si falla la carga, muestra el motivo y «Reintentar» lo pide de nuevo", async () => {
    let calls = 0;
    documents = {
      [SIGUIENTE]: () =>
        ++calls === 1
          ? json({ error: "github-no-responde", detalle: "GitHub no respondió." }, 502)
          : json(documentBody(SIGUIENTE)),
    };
    const user = userEvent.setup();
    open("/proyecto/ejemplo/tienda/documentos");
    const alert = await within(detail()).findByRole("alert");
    expect(alert.textContent).toContain("GitHub no respondió.");
    await user.click(within(alert).getByRole("button", { name: "Reintentar" }));
    await screen.findByRole("article", { name: "Siguiente paso" });
    expect(askedDocuments).toEqual([SIGUIENTE, SIGUIENTE]);
  });

  it("un resumen nuevo («Recargar») lo pide de nuevo y lo vuelve a enseñar", async () => {
    summaries = [json(SUMMARY), json(SUMMARY)];
    const user = userEvent.setup();
    open("/proyecto/ejemplo/tienda/documentos");
    await screen.findByRole("article", { name: "Siguiente paso" });
    await user.click(screen.getByRole("button", { name: "Recargar" }));
    await waitFor(() => expect(askedDocuments).toEqual([SIGUIENTE, SIGUIENTE]));
    await screen.findByRole("article", { name: "Siguiente paso" });
  });

  it("si el resumen nuevo ya no trae su proyecto, la respuesta que llega tarde no se enseña", async () => {
    const pending = deferred<Response>();
    documents = { [SIGUIENTE]: () => pending.promise };
    summaries = [json(SUMMARY), json(WITHOUT_TIENDA)];
    const user = userEvent.setup();
    open("/proyecto/ejemplo/tienda/documentos");
    await waitFor(() => expect(askedDocuments).toEqual([SIGUIENTE]));
    await user.click(screen.getByRole("button", { name: "Recargar" }));
    await screen.findByRole("heading", { level: 2, name: "ejemplo/agenda" });
    await act(async () => pending.resolve(json(documentBody(SIGUIENTE))));
    expect(screen.queryByRole("article")).toBeNull();
    expect(document.body.textContent).not.toContain("Hacer la pasarela.");
  });

  it("un documento con <script> y un enlace javascript: sale como texto y sin enlace", async () => {
    documents = {
      [SIGUIENTE]: json(
        documentBody(
          SIGUIENTE,
          '# Peligro\n\n<script>window.hackeado = true</script>\n\n[pulsa](javascript:window.hackeado=true)\n\n<img src=x onerror="window.hackeado = true">\n',
        ),
      ),
    };
    open("/proyecto/ejemplo/tienda/documentos");
    const article = await screen.findByRole("article", { name: "Peligro" });
    expect(article.querySelector("script, img, iframe")).toBeNull();
    expect(article.querySelector("[onerror]")).toBeNull();
    const hrefs = [...article.querySelectorAll("a")].map((link) => link.getAttribute("href"));
    expect(hrefs).toEqual([`https://github.com/ejemplo/tienda/blob/director/${SIGUIENTE}`]);
    expect(article.textContent).toContain("<script>window.hackeado = true</script>");
    expect(article.textContent).toContain("[pulsa](javascript:window.hackeado=true)");
    expect((window as unknown as { hackeado?: boolean }).hackeado).toBeUndefined();
  });
});

describe("la pestaña Especificación", () => {
  it("el objetivo, los criterios de salida y la validación, formateados, con el enlace a la completa", async () => {
    open("/proyecto/ejemplo/tienda/especificacion");
    await within(detail()).findByRole("heading", { name: "Objetivo" });
    const headings = within(detail()).getAllByRole("heading", { level: 3 });
    expect(headings.map((heading) => heading.textContent)).toEqual([
      "Objetivo",
      "Criterios de salida",
      "Validación funcional",
    ]);
    expect(within(detail()).getByText("tarjeta").tagName).toBe("STRONG");
    expect(
      [...detail().querySelectorAll(".spec-section li")].map((item) => item.textContent),
    ).toEqual([
      "Un pedido de prueba se cobra.",
      "Un pago rechazado no cobra.",
      "👁 Pedro cobra un pedido de prueba.",
    ]);
    const link = within(detail()).getByRole("link", { name: "Ver en GitHub" });
    expect(link.getAttribute("href")).toBe(
      "https://github.com/ejemplo/tienda/blob/HEAD/docs/specs/hito-2.md",
    );
    expect(detail().textContent).toContain("Especificación completa del hito 2");
    // Todo viene del detalle: no pide ningún documento aparte.
    expect(askedDocuments).toEqual([]);
  });

  it("dice en su sitio la sección que falta, cada una por su cuenta", async () => {
    const spec = TIENDA.specification;
    details = {
      "ejemplo/tienda": {
        ...TIENDA,
        specification: spec === null ? null : { ...spec, objective: null, exitCriteria: null },
      },
    };
    open("/proyecto/ejemplo/tienda/especificacion");
    await within(detail()).findByText(
      "No se encontró la sección «## Objetivo» en docs/specs/hito-2.md.",
    );
    expect(
      within(detail()).getByText(
        "No se encontró la sección «### Criterios de salida» del hito 2 en docs/hitos.md.",
      ),
    ).toBeTruthy();
    // La que existe sigue ahí.
    expect(within(detail()).getByText("👁 Pedro cobra un pedido de prueba.")).toBeTruthy();
    expect(within(detail()).queryByText(/«## Validación funcional»/)).toBeNull();
  });

  it("sin hito en curso, lo dice", async () => {
    details = { "ejemplo/tienda": { ...TIENDA, milestone: null, specification: null } };
    open("/proyecto/ejemplo/tienda/especificacion");
    await within(detail()).findByText(
      "Este proyecto no tiene hito en curso: no hay especificación que enseñar.",
    );
  });
});

describe("la pestaña Decisiones", () => {
  it("lista los ADR con número, título, tipo, decidido por y fecha, del más reciente al más antiguo", async () => {
    open("/proyecto/ejemplo/tienda/decisiones");
    const list = await within(detail()).findByRole("list", { name: "Decisiones del proyecto" });
    const items = within(list).getAllByRole("listitem");
    expect(items.map((item) => item.textContent)).toEqual([
      "ADR 0002 Una sola pasarela de pagoarquitecturadirector2026-12-28",
      "ADR 0001 Node con PostgreSQLstackpedro2026-12-01",
    ]);
    // Sin elegir ninguno, dice qué hacer y no pide nada.
    expect(within(detail()).getByText("Elige una decisión para leerla.")).toBeTruthy();
    expect(askedDocuments).toEqual([]);
  });

  it("al elegir uno se lee entero, con «Ver en GitHub», y se puede pasar a otro", async () => {
    const user = userEvent.setup();
    open("/proyecto/ejemplo/tienda/decisiones");
    await user.click(await within(detail()).findByRole("button", { name: /ADR 0001/ }));
    const article = await screen.findByRole("article", { name: "ADR 0001 — Node con PostgreSQL" });
    expect(article.textContent).toContain("Node 26 y PostgreSQL.");
    expect(within(article).getByRole("link", { name: "Ver en GitHub" }).getAttribute("href")).toBe(
      `https://github.com/ejemplo/tienda/blob/HEAD/${ADR_1}`,
    );
    await user.click(within(detail()).getByRole("button", { name: /ADR 0002/ }));
    await screen.findByRole("article", { name: "ADR 0002 — Una sola pasarela de pago" });
    expect(
      within(detail())
        .getByRole("button", { name: /ADR 0002/ })
        .getAttribute("aria-current"),
    ).toBe("true");
    expect(
      within(detail())
        .getByRole("button", { name: /ADR 0001/ })
        .getAttribute("aria-current"),
    ).toBeNull();
    expect(askedDocuments).toEqual([ADR_1, ADR_2]);
  });

  it("lo que no dicen los metadatos sale como «—»", async () => {
    details = {
      "ejemplo/tienda": {
        ...TIENDA,
        decisions: [
          { number: 3, title: "Sin datos", type: null, decidedBy: null, date: null, path: ADR_1 },
        ],
      },
    };
    open("/proyecto/ejemplo/tienda/decisiones");
    const item = await within(detail()).findByRole("button", { name: /ADR 0003/ });
    expect(item.textContent).toBe("ADR 0003 Sin datos———");
  });

  it("sin ninguno, lo dice", async () => {
    details = { "ejemplo/tienda": { ...TIENDA, decisions: [] } };
    open("/proyecto/ejemplo/tienda/decisiones");
    await within(detail()).findByText("Este proyecto no tiene decisiones (ADR).");
  });

  it("el documento de Documentos y el de Decisiones son cada uno el suyo", async () => {
    const user = userEvent.setup();
    open("/proyecto/ejemplo/tienda/documentos");
    await screen.findByRole("article", { name: "Siguiente paso" });
    await user.click(within(detail()).getByRole("link", { name: "Decisiones" }));
    // Aún no se ha elegido ninguna decisión: el documento del director no aparece aquí.
    await within(detail()).findByText("Elige una decisión para leerla.");
    expect(screen.queryByRole("article")).toBeNull();
    await user.click(within(detail()).getByRole("button", { name: /ADR 0001/ }));
    await screen.findByRole("article", { name: "ADR 0001 — Node con PostgreSQL" });
    await user.click(within(detail()).getByRole("link", { name: "Documentos" }));
    await screen.findByRole("article", { name: "Siguiente paso" });
    expect(docLinks()).toHaveLength(1);
  });
});
