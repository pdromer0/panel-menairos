// @vitest-environment jsdom
// hito-1.md «Proyectos»: la columna de proyectos, el detalle del elegido, la pestaña Tareas, la de Hitos
// cerrados y lo que pasa al elegir un proyecto, recargar o fallar la carga.
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ProjectDetail, Summary } from "../shared/api.ts";
import { createPageRouter } from "./render-app.tsx";
import { detailOf, projectOf, projectWith, taskOf } from "./testing/projects.ts";

const READ = new Date(2026, 11, 30, 12, 0, 0).toISOString();
const PATH = "/api/proyectos/";

const repo = (name: string) => ({ repo: name, readAt: READ, error: null, notices: [] });

/** Four projects in the order of the list: recetas, tienda, agenda and clima. */
const SUMMARY: Summary = {
  readAt: READ,
  list: "ok",
  repos: [
    repo("ejemplo/recetas"),
    repo("ejemplo/tienda"),
    repo("ejemplo/agenda"),
    repo("ejemplo/clima"),
  ],
  toca: [],
  projects: [
    projectWith("ejemplo/recetas", ["hecha", "hecha"], {
      milestone: { number: 1, title: "Recetario", correction: false },
    }),
    projectWith(
      "ejemplo/tienda",
      ["hecha", "en revisión", "esperando a Pedro", "en curso", "esperando a Pedro", "pendiente"],
      {
        milestone: { number: 2, title: "Pagos", correction: false },
        sessions: { spent: 6, limit: 20 },
        tocaCount: 2,
      },
    ),
    projectOf("ejemplo/agenda"),
    projectWith("ejemplo/clima", ["pendiente", "pendiente"], {
      milestone: { number: 1, title: "Corrección", correction: true },
      tocaCount: 1,
    }),
  ],
};

const TIENDA = detailOf("ejemplo/tienda", {
  milestone: { number: 2, title: "Pagos", correction: false },
  sessions: { spent: 6, limit: 20 },
  tasks: [
    taskOf("T-01", "hecha", {
      title: "Modelo de pedidos",
      step: "PR #27 fusionado",
      sessions: 2,
      time: "0:12:40",
      issue: { number: 21, url: "https://github.com/ejemplo/tienda/issues/21" },
      pull: { number: 27, url: "https://github.com/ejemplo/tienda/pull/27", state: "merged" },
    }),
    taskOf("T-02", "esperando a Pedro", {
      title: "Elegir la pasarela",
      step: "escalado: elegir la pasarela",
      issue: { number: 22, url: "https://github.com/ejemplo/tienda/issues/22" },
    }),
    taskOf("T-03", "pendiente", {
      title: "Recibos",
      step: "espera a T-02",
      sessions: 0,
      time: "0:00:00",
      issue: { number: 23, url: "https://github.com/ejemplo/tienda/issues/23" },
    }),
  ],
  closed: [
    {
      version: "v0.2.0",
      number: 2,
      title: "Pagos de prueba",
      date: new Date(2026, 11, 20, 18).toISOString(),
      url: "https://github.com/ejemplo/tienda/releases/tag/v0.2.0",
    },
    {
      version: "v0.1.0",
      number: 1,
      title: "Catálogo",
      date: new Date(2026, 11, 5, 18).toISOString(),
      url: "https://github.com/ejemplo/tienda/releases/tag/v0.1.0",
    },
  ],
});

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

/** What the server answers to the detail of each repo; the rest are empty details. */
let details: Record<string, ProjectDetail | (() => Response | Promise<Response>)> = {};

/** `fetch`: the summary is `answers` in order, the detail of a project is what `details` says. */
function stubFetch(...answers: Array<Response | Promise<Response>>) {
  const pending = [...answers];
  const fetchMock = vi.fn(async (url: string) => {
    if (url.startsWith(PATH)) {
      const name = decodeURIComponent(url.slice(PATH.length));
      const answer = details[name] ?? detailOf(name);
      return typeof answer === "function" ? answer() : json(answer);
    }
    const next = pending.shift();
    if (next === undefined) {
      throw new Error("fetch sin respuesta preparada");
    }
    return next;
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

const asked = (fetchMock: ReturnType<typeof stubFetch>) =>
  fetchMock.mock.calls.map((call) => call[0]).filter((url) => url.startsWith(PATH));

function open(path = "/") {
  const page = createPageRouter(path);
  render(page.element);
  return page.router;
}

const column = () =>
  within(screen.getByRole("navigation", { name: "Proyectos" })).getAllByRole("link");
const detail = () => document.querySelector(".det") as HTMLElement;

beforeEach(() => {
  details = { "ejemplo/tienda": TIENDA };
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 30, 12, 3, 0));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("la columna de proyectos", () => {
  it("primero los que tienen algo que le toca a Pedro y después los demás, cada grupo en el orden de la lista", async () => {
    stubFetch(json(SUMMARY));
    open();
    await screen.findByRole("heading", { level: 2, name: "ejemplo/tienda" });
    // En la lista: recetas (0), tienda (2), agenda (0) y clima (1).
    expect(column().map((link) => link.textContent)).toEqual([
      "ejemplo/tienda",
      "ejemplo/clima",
      "ejemplo/recetas",
      "ejemplo/agenda",
    ]);
  });

  it("cada uno lleva su nombre, su hito, una barra con un tramo por tarea y lo que le toca a Pedro", async () => {
    stubFetch(json(SUMMARY));
    open();
    await screen.findByRole("heading", { level: 2, name: "ejemplo/tienda" });
    const [tienda, clima, recetas, agenda] = column();
    const describedBy = (link: HTMLElement) =>
      document.getElementById(link.getAttribute("aria-describedby") ?? "") as HTMLElement;

    expect(describedBy(tienda as HTMLElement).textContent).toContain("Hito 2 · Pagos");
    expect(describedBy(tienda as HTMLElement).textContent).toContain("2 para ti");
    const bar = within(describedBy(tienda as HTMLElement)).getByRole("img", {
      name: "6 tareas: 1 pendiente, 1 en curso, 1 en revisión, 2 esperando a Pedro, 1 hecha",
    });
    expect(Array.from(bar.children).map((segment) => segment.className)).toEqual([
      "hecha",
      "cur",
      "esp",
      "cur",
      "esp",
      "pend",
    ]);

    // La corrección dice «Hito 1.1 · Corrección» y su barra tiene sus dos tareas.
    expect(describedBy(clima as HTMLElement).textContent).toContain("Hito 1.1 · Corrección");
    expect(describedBy(clima as HTMLElement).textContent).toContain("1 para ti");
    const climaBar = within(describedBy(clima as HTMLElement)).getByRole("img");
    expect(climaBar.children).toHaveLength(2);

    // Sin nada que le toque no hay cuenta; sin hito en curso lo dice y la barra no tiene tramos.
    expect(describedBy(recetas as HTMLElement).textContent).not.toContain("para ti");
    expect(describedBy(agenda as HTMLElement).textContent).toContain("Sin hito en curso");
    expect(
      within(describedBy(agenda as HTMLElement)).getByRole("img", { name: "Sin tareas" }).children,
    ).toHaveLength(0);
  });

  it("el nombre es el enlace: lleva a /proyecto/DUEÑO/REPO/tareas", async () => {
    stubFetch(json(SUMMARY));
    open();
    await screen.findByRole("heading", { level: 2, name: "ejemplo/tienda" });
    expect(column().map((link) => link.getAttribute("href"))).toEqual([
      "/proyecto/ejemplo/tienda/tareas",
      "/proyecto/ejemplo/clima/tareas",
      "/proyecto/ejemplo/recetas/tareas",
      "/proyecto/ejemplo/agenda/tareas",
    ]);
  });

  it("sin proyecto en la dirección se elige el primero de la columna, y se marca", async () => {
    const fetchMock = stubFetch(json(SUMMARY));
    open();
    await screen.findByRole("heading", { level: 2, name: "ejemplo/tienda" });
    expect(column().map((link) => link.getAttribute("aria-current"))).toEqual([
      "true",
      null,
      null,
      null,
    ]);
    await waitFor(() => expect(asked(fetchMock)).toEqual(["/api/proyectos/ejemplo/tienda"]));
  });

  it("con un proyecto en la dirección, ése es el elegido y su enlace dice «página actual»", async () => {
    const fetchMock = stubFetch(json(SUMMARY));
    open("/proyecto/ejemplo/agenda/cerrados");
    await screen.findByRole("heading", { level: 2, name: "ejemplo/agenda" });
    expect(screen.getByRole("link", { name: "ejemplo/agenda", current: "page" })).toBeTruthy();
    const tabs = within(screen.getByRole("navigation", { name: "Pestañas del proyecto" }));
    expect(tabs.getByRole("link", { current: "page" }).textContent).toBe("Hitos cerrados");
    await waitFor(() => expect(asked(fetchMock)).toEqual(["/api/proyectos/ejemplo/agenda"]));
  });

  it("elegir un proyecto lleva a su pestaña de tareas y enseña el suyo", async () => {
    const fetchMock = stubFetch(json(SUMMARY));
    const user = userEvent.setup();
    const router = open();
    await screen.findByRole("heading", { level: 2, name: "ejemplo/tienda" });
    await user.click(screen.getByRole("link", { name: "ejemplo/clima" }));
    expect(router.state.location.pathname).toBe("/proyecto/ejemplo/clima/tareas");
    await screen.findByRole("heading", { level: 2, name: "ejemplo/clima" });
    await waitFor(() =>
      expect(asked(fetchMock)).toEqual([
        "/api/proyectos/ejemplo/tienda",
        "/api/proyectos/ejemplo/clima",
      ]),
    );
  });

  it("sin proyectos que se hayan podido leer lo dice, en la columna y en el detalle", async () => {
    stubFetch(
      json({
        ...SUMMARY,
        repos: [{ ...repo("ejemplo/roto"), error: { error: "repo-no-encontrado", detalle: "No" } }],
        projects: [],
      }),
    );
    open();
    await screen.findByText("Ningún proyecto se pudo leer.");
    expect(screen.getByText("No hay ningún proyecto que enseñar.")).toBeTruthy();
  });
});

describe("el detalle de un proyecto: la pestaña Tareas", () => {
  it("el nombre, el hito, las tareas hechas de las totales, las sesiones frente al límite y los enlaces", async () => {
    stubFetch(json(SUMMARY));
    open();
    await screen.findByRole("table");
    const view = within(detail());
    expect(view.getByRole("heading", { level: 2 }).textContent).toBe("ejemplo/tienda");
    expect(view.getByText("Hito 2 · Pagos")).toBeTruthy();
    expect(view.getByText("1 de 3 tareas hechas")).toBeTruthy();
    expect(view.getByText("Sesiones 6 / 20")).toBeTruthy();
    expect(view.getByRole("link", { name: "Issues" }).getAttribute("href")).toBe(
      "https://github.com/ejemplo/tienda/issues",
    );
    expect(view.getByRole("link", { name: "PRs" }).getAttribute("href")).toBe(
      "https://github.com/ejemplo/tienda/pulls",
    );
  });

  it("sin límite de sesiones enseña solo las gastadas", async () => {
    details = { "ejemplo/tienda": { ...TIENDA, sessions: { spent: 6, limit: null } } };
    stubFetch(json(SUMMARY));
    open();
    await screen.findByRole("table");
    expect(within(detail()).getByText("Sesiones 6")).toBeTruthy();
    expect(within(detail()).queryByText(/Sesiones 6 \//)).toBeNull();
  });

  it("cada tarea con su título, su estado, su paso, sus sesiones, su tiempo y los enlaces a su issue y su PR", async () => {
    stubFetch(json(SUMMARY));
    open();
    const table = await screen.findByRole("table");
    const rows = within(table).getAllByRole("row");
    // La primera fila es la cabecera.
    expect(
      within(rows[0] as HTMLElement)
        .getAllByRole("columnheader")
        .map((h) => h.textContent),
    ).toEqual(["Tarea", "Estado", "Paso", "Sesiones", "Tiempo", "PR"]);
    const cells = (row: HTMLElement) =>
      within(row)
        .getAllByRole("cell")
        .map((cell) => cell.textContent);
    expect(cells(rows[1] as HTMLElement)).toEqual([
      "T-01 Modelo de pedidos",
      "hecha",
      "PR #27 fusionado",
      "2",
      "0:12:40",
      "PR #27",
    ]);
    expect(cells(rows[2] as HTMLElement)).toEqual([
      "T-02 Elegir la pasarela",
      "esperando a Pedro",
      "escalado: elegir la pasarela",
      "1",
      "0:05:00",
      "—",
    ]);
    expect(cells(rows[3] as HTMLElement)[5]).toBe("—");
    // Los enlaces: la tarea va a su issue y el PR a su PR, y solo hay PR si lo hay.
    expect(
      within(rows[1] as HTMLElement)
        .getByRole("link", { name: "T-01" })
        .getAttribute("href"),
    ).toBe("https://github.com/ejemplo/tienda/issues/21");
    expect(
      within(rows[1] as HTMLElement)
        .getByRole("link", { name: "PR #27" })
        .getAttribute("href"),
    ).toBe("https://github.com/ejemplo/tienda/pull/27");
    expect(within(rows[2] as HTMLElement).queryByRole("link", { name: /PR/ })).toBeNull();
  });

  it("«esperando a Pedro» va en el color de acento y los demás estados no", async () => {
    stubFetch(json(SUMMARY));
    open();
    const table = await screen.findByRole("table");
    const state = (text: string) => within(table).getByText(text).className;
    expect(state("esperando a Pedro")).toBe("est esp");
    expect(state("hecha")).toBe("est hecha");
    expect(state("pendiente")).toBe("est pend");
  });

  it("las tareas siguen el orden del seguimiento", async () => {
    stubFetch(json(SUMMARY));
    open();
    const table = await screen.findByRole("table");
    const ids = within(table)
      .getAllByRole("row")
      .slice(1)
      .map((row) => within(row).getAllByRole("cell")[0]?.textContent?.slice(0, 4));
    expect(ids).toEqual(["T-01", "T-02", "T-03"]);
  });

  it("una corrección pendiente con el hito N cerrado: dice «Hito 1.1 · Corrección» y solo enseña sus tareas", async () => {
    details = {
      "ejemplo/clima": detailOf("ejemplo/clima", {
        milestone: { number: 1, title: "Corrección", correction: true },
        sessions: { spent: 0, limit: null },
        tasks: [
          taskOf("T-04", "pendiente", { title: "Ordenar el pronóstico por fecha", step: "lista" }),
          taskOf("T-05", "pendiente", { title: "Unidades en Fahrenheit", step: "espera a T-04" }),
        ],
        closed: [
          {
            version: "v0.1.0",
            number: 1,
            title: "Pronóstico",
            date: new Date(2026, 11, 20, 18).toISOString(),
            url: "https://github.com/ejemplo/clima/releases/tag/v0.1.0",
          },
        ],
      }),
    };
    stubFetch(json(SUMMARY));
    open("/proyecto/ejemplo/clima/tareas");
    const table = await screen.findByRole("table");
    expect(within(detail()).getByText("Hito 1.1 · Corrección")).toBeTruthy();
    expect(within(detail()).getByText("0 de 2 tareas hechas")).toBeTruthy();
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows.map((row) => within(row).getAllByRole("cell")[0]?.textContent)).toEqual([
      "T-04 Ordenar el pronóstico por fecha",
      "T-05 Unidades en Fahrenheit",
    ]);
  });

  it("un hito sin tareas que se puedan leer lo dice en vez de enseñar una tabla vacía", async () => {
    details = { "ejemplo/tienda": { ...TIENDA, tasks: [], sessions: null } };
    stubFetch(json(SUMMARY));
    open();
    await screen.findByText("El seguimiento de este hito no tiene tareas que se puedan enseñar.");
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("el formato que no se reconoce muestra el aviso con lo que falló", async () => {
    details = {
      "ejemplo/tienda": {
        ...TIENDA,
        tasks: [],
        notices: [
          {
            code: "formato-no-reconocido",
            title: "Formato de Menairos no reconocido",
            details: ["Seguimiento del hito 2 (#20): la fila de T-02 tiene el estado «atascada»."],
          },
        ],
      },
    };
    stubFetch(json(SUMMARY));
    open();
    const warning = await screen.findByRole("region", { name: "Avisos del proyecto" });
    expect(warning.textContent).toContain("Formato de Menairos no reconocido");
    expect(warning.textContent).toContain("«atascada»");
  });
});

describe("sin hito en curso", () => {
  const WITHOUT = detailOf("ejemplo/agenda", {
    milestone: null,
    sessions: null,
    closed: TIENDA.closed.map((one) => ({ ...one, url: one.url.replace("tienda", "agenda") })),
  });

  it("el detalle lo dice y muestra los hitos cerrados", async () => {
    details = { "ejemplo/agenda": WITHOUT };
    stubFetch(json(SUMMARY));
    open("/proyecto/ejemplo/agenda/tareas");
    await screen.findByText("Este proyecto no tiene hito en curso.");
    expect(within(detail()).getByText("Sin hito en curso")).toBeTruthy();
    expect(
      within(detail()).getByRole("heading", { level: 3, name: "Hitos cerrados" }),
    ).toBeTruthy();
    expect(
      within(detail())
        .getAllByRole("listitem")
        .map((item) => item.textContent?.slice(0, 6)),
    ).toEqual(expect.arrayContaining(["v0.2.0", "v0.1.0"]));
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("sin hito en curso ni hitos cerrados, lo dice y dice que no hay cerrados", async () => {
    details = { "ejemplo/agenda": { ...WITHOUT, closed: [] } };
    stubFetch(json(SUMMARY));
    open("/proyecto/ejemplo/agenda/tareas");
    await screen.findByText("Este proyecto no tiene hito en curso.");
    expect(within(detail()).getByText("Aún no hay hitos cerrados")).toBeTruthy();
  });
});

describe("la pestaña Hitos cerrados", () => {
  it("versión, hito, fecha y enlace, de la más reciente a la más antigua", async () => {
    stubFetch(json(SUMMARY));
    open("/proyecto/ejemplo/tienda/cerrados");
    const list = await within(detail())
      .findByRole("list", { name: "" })
      .catch(() => null);
    expect(list).toBeNull();
    await screen.findByText("v0.2.0");
    const items = within(detail())
      .getAllByRole("listitem")
      .filter((item) => item.querySelector(".version") !== null);
    expect(items.map((item) => item.querySelector(".version")?.textContent)).toEqual([
      "v0.2.0",
      "v0.1.0",
    ]);
    const first = items[0] as HTMLElement;
    expect(within(first).getByText("Hito 2 · Pagos de prueba")).toBeTruthy();
    // La fecha, en la hora local: 20 y 5 de diciembre a las 18:00.
    expect(first.querySelector("time")?.textContent).toBe("20/12/2026");
    expect(items[1]?.querySelector("time")?.textContent).toBe("05/12/2026");
    expect(within(first).getByRole("link", { name: "Release" }).getAttribute("href")).toBe(
      "https://github.com/ejemplo/tienda/releases/tag/v0.2.0",
    );
  });

  it("sin ninguno, «Aún no hay hitos cerrados»", async () => {
    details = { "ejemplo/tienda": { ...TIENDA, closed: [] } };
    stubFetch(json(SUMMARY));
    open("/proyecto/ejemplo/tienda/cerrados");
    await screen.findByText("Aún no hay hitos cerrados");
  });

  it("no enseña las tareas: solo la pestaña Tareas las tiene", async () => {
    stubFetch(json(SUMMARY));
    open("/proyecto/ejemplo/tienda/cerrados");
    await screen.findByText("v0.2.0");
    expect(screen.queryByRole("table")).toBeNull();
  });

  it.each(["documentos", "especificacion", "decisiones"])(
    "la pestaña %s ya no dice que su contenido llega con otra tarea (T-05)",
    async (tab) => {
      stubFetch(json(SUMMARY));
      open(`/proyecto/ejemplo/tienda/${tab}`);
      await screen.findByRole("navigation", { name: "Pestañas del proyecto" });
      await waitFor(() => expect(within(detail()).queryByText("Cargando…")).toBeNull());
      expect(screen.queryByText("El contenido de esta pestaña llega con otra tarea.")).toBeNull();
    },
  );
});

describe("los estados del detalle, en la pantalla", () => {
  it("Cargando: lo dice mientras llega, con el nombre y las pestañas", async () => {
    const pending = deferred<Response>();
    details = { "ejemplo/tienda": () => pending.promise };
    stubFetch(json(SUMMARY));
    open();
    await screen.findByRole("heading", { level: 2, name: "ejemplo/tienda" });
    const status = within(detail()).getByRole("status");
    expect(status.textContent).toBe("Cargando…");
    expect(screen.getByRole("navigation", { name: "Pestañas del proyecto" })).toBeTruthy();
    await act(async () => pending.resolve(json(TIENDA)));
    await screen.findByRole("table");
    expect(within(detail()).queryByRole("status")).toBeNull();
  });

  it("Falla la carga: muestra el motivo y «Reintentar», que lo pide otra vez", async () => {
    let calls = 0;
    details = {
      "ejemplo/tienda": () => {
        calls += 1;
        return calls === 1
          ? json({ error: "github-no-responde", detalle: "GitHub no respondió." }, 502)
          : json(TIENDA);
      },
    };
    const fetchMock = stubFetch(json(SUMMARY));
    const user = userEvent.setup();
    open();
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("GitHub no respondió.");
    await user.click(within(alert).getByRole("button", { name: "Reintentar" }));
    await screen.findByRole("table");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(asked(fetchMock)).toEqual([
      "/api/proyectos/ejemplo/tienda",
      "/api/proyectos/ejemplo/tienda",
    ]);
  });

  it("una respuesta que no es la del contrato es un fallo, no se enseña", async () => {
    details = { "ejemplo/tienda": () => json({ repo: "ejemplo/tienda", tasks: "no" }) };
    stubFetch(json(SUMMARY));
    open();
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("contestó algo que la página no entiende");
  });

  it("Se elige otro proyecto mientras llega: descarta lo anterior y enseña lo nuevo", async () => {
    const slow = deferred<Response>();
    details = {
      "ejemplo/tienda": () => slow.promise,
      "ejemplo/clima": detailOf("ejemplo/clima", {
        milestone: { number: 1, title: "Corrección", correction: true },
        tasks: [taskOf("T-04", "pendiente", { title: "Del clima" })],
      }),
    };
    stubFetch(json(SUMMARY));
    const user = userEvent.setup();
    open();
    await screen.findByRole("heading", { level: 2, name: "ejemplo/tienda" });
    await user.click(screen.getByRole("link", { name: "ejemplo/clima" }));
    await screen.findByText("T-04", { exact: false });
    // La respuesta tardía del proyecto anterior ya no vale: no cambia lo que se ve.
    await act(async () => slow.resolve(json(TIENDA)));
    expect(within(detail()).getByRole("heading", { level: 2 }).textContent).toBe("ejemplo/clima");
    expect(screen.queryByText("Modelo de pedidos", { exact: false })).toBeNull();
  });

  it("Llega un resumen nuevo (Recargar): pide otra vez el detalle del elegido", async () => {
    const fetchMock = stubFetch(
      json(SUMMARY),
      json({ ...SUMMARY, readAt: new Date().toISOString() }),
    );
    const user = userEvent.setup();
    open("/proyecto/ejemplo/clima/tareas");
    await screen.findByRole("heading", { level: 2, name: "ejemplo/clima" });
    await waitFor(() => expect(asked(fetchMock)).toHaveLength(1));
    await user.click(screen.getByRole("button", { name: "Recargar" }));
    await waitFor(() => expect(asked(fetchMock)).toHaveLength(2));
    expect(asked(fetchMock)).toEqual([
      "/api/proyectos/ejemplo/clima",
      "/api/proyectos/ejemplo/clima",
    ]);
  });

  it("Llega un resumen nuevo sin ese proyecto: se elige el primero de la columna", async () => {
    const fetchMock = stubFetch(
      json(SUMMARY),
      json({ ...SUMMARY, repos: [repo("ejemplo/recetas")], projects: [SUMMARY.projects[0]] }),
    );
    const user = userEvent.setup();
    open("/proyecto/ejemplo/clima/tareas");
    await screen.findByRole("heading", { level: 2, name: "ejemplo/clima" });
    await user.click(screen.getByRole("button", { name: "Recargar" }));
    await screen.findByRole("heading", { level: 2, name: "ejemplo/recetas" });
    // El título sale en cuanto llega el resumen, con el proyecto elegido; la petición de su detalle sale
    // después (el resumen pasa por la máquina del detalle y el efecto que la ejecuta). Con la suite en
    // paralelo `findByRole` puede acabar en ese hueco: se espera a la petición, no al título.
    await waitFor(() => expect(asked(fetchMock).at(-1)).toBe("/api/proyectos/ejemplo/recetas"));
  });

  it("Llega un resumen nuevo sin proyectos: Vacía, sin pedir nada", async () => {
    const fetchMock = stubFetch(
      json(SUMMARY),
      json({ ...SUMMARY, repos: [], projects: [], toca: [] }),
    );
    const user = userEvent.setup();
    open();
    await screen.findByRole("heading", { level: 2, name: "ejemplo/tienda" });
    await user.click(screen.getByRole("button", { name: "Recargar" }));
    await screen.findByText("No hay ningún proyecto que enseñar.");
    expect(asked(fetchMock)).toEqual(["/api/proyectos/ejemplo/tienda"]);
  });

  it("cambiar de pestaña no vuelve a pedir el detalle", async () => {
    const fetchMock = stubFetch(json(SUMMARY));
    const user = userEvent.setup();
    open("/proyecto/ejemplo/tienda/tareas");
    await screen.findByRole("table");
    await user.click(screen.getByRole("link", { name: "Hitos cerrados" }));
    await screen.findByText("v0.2.0");
    await user.click(screen.getByRole("link", { name: "Tareas" }));
    await screen.findByRole("table");
    expect(asked(fetchMock)).toEqual(["/api/proyectos/ejemplo/tienda"]);
  });
});
