// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Summary } from "../shared/api.ts";
import { createPageRouter, pageRoutes } from "./render-app.tsx";
import { detailOf, projectOf } from "./testing/projects.ts";

// 2026-12-30 12:00:00 en la hora local del equipo: el test no depende de la zona.
const READ_AT = new Date(2026, 11, 30, 12, 0, 0);
const READ = READ_AT.toISOString();

const SUMMARY: Summary = {
  readAt: READ,
  list: "ok",
  repos: [
    { repo: "ejemplo/tienda", readAt: READ, error: null, notices: [] },
    {
      repo: "ejemplo/borrado",
      readAt: READ,
      error: { error: "repo-no-encontrado", detalle: "Ese repo no existe o gh no lo ve." },
      notices: [],
    },
    { repo: "ejemplo/recetas", readAt: READ, error: null, notices: [] },
  ],
  toca: [],
  projects: [projectOf("ejemplo/tienda"), projectOf("ejemplo/recetas")],
};
const OTHER: Summary = {
  readAt: new Date(2026, 11, 30, 12, 10, 0).toISOString(),
  list: "ok",
  repos: [{ repo: "ejemplo/agenda", readAt: READ, error: null, notices: [] }],
  toca: [],
  projects: [projectOf("ejemplo/agenda")],
};

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

/** `fetch` that answers each call with the next response; the calls are kept to be looked at. */
const PROJECTS_PATH = "/api/proyectos/";

/**
 * `fetch` that answers each call to the summary with the next response, in order. The detail of a project
 * (`/api/proyectos/…`) has its own answer: an empty detail of the repo that is asked, unless `detail`
 * says otherwise.
 */
function stubFetch(...answers: Array<Response | Promise<Response> | Error>) {
  const pending = [...answers];
  const fetchMock = vi.fn(async (url: string, _init?: RequestInit) => {
    if (url.startsWith(PROJECTS_PATH)) {
      return detailAnswer(decodeURIComponent(url.slice(PROJECTS_PATH.length)));
    }
    const next = pending.shift();
    if (next === undefined) {
      throw new Error("fetch sin respuesta preparada");
    }
    if (next instanceof Error) {
      throw next;
    }
    return next;
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

/** The addresses of the summary that were asked, in order. */
const urls = (fetchMock: ReturnType<typeof stubFetch>) =>
  fetchMock.mock.calls.map((call) => call[0]).filter((url) => !url.startsWith(PROJECTS_PATH));

/** The addresses of the details that were asked, in order. */
const projectUrls = (fetchMock: ReturnType<typeof stubFetch>) =>
  fetchMock.mock.calls.map((call) => call[0]).filter((url) => url.startsWith(PROJECTS_PATH));

let detailAnswer: (repo: string) => Response | Promise<Response> = (repo) => json(detailOf(repo));

function open(path = "/") {
  const page = createPageRouter(path);
  render(page.element);
  return page.router;
}

beforeEach(() => {
  detailAnswer = (repo) => json(detailOf(repo));
  // Solo la fecha: el resto de temporizadores corre de verdad, que es lo que Testing Library espera.
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 30, 12, 3, 0));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("las rutas", () => {
  it("son las de hito-1.md «Página base»: una sola pantalla, con `/` y la de un proyecto dentro", () => {
    // La pantalla es el padre sin ruta propia de las tres: así no se rehace al pasar de una a otra.
    const [screen, ...others] = pageRoutes();
    expect(others).toEqual([]);
    expect(screen?.path).toBeUndefined();
    expect(screen?.index).toBeUndefined();
    const paths = (screen?.children ?? []).map((route) => (route.index ? "(index)" : route.path));
    expect(paths).toEqual(["(index)", "proyecto/:owner/:repo/:tab", "*"]);
  });
});

describe("la cabecera", () => {
  it("dice «Panel Menairos» desde el principio", () => {
    stubFetch(new Promise<Response>(() => {}));
    open();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Panel Menairos");
    expect(screen.getByRole("button", { name: "Recargar" })).toBeTruthy();
  });

  it("«Leído de GitHub hace …», con la hora exacta al pasar por encima", async () => {
    stubFetch(json(SUMMARY));
    open();
    const text = await screen.findByText(/Leído de GitHub/);
    expect(text.textContent).toBe("Leído de GitHub hace 3 min");
    expect(text.getAttribute("title")).toBe("30/12/2026 12:00:00");
    expect(text.querySelector("time")?.getAttribute("datetime")).toBe(READ);
  });

  it("la hora exacta también llega al teclado: se enfoca y el CSS la enseña con el foco", async () => {
    stubFetch(json(SUMMARY));
    open();
    const text = await screen.findByText(/Leído de GitHub/);
    expect(text.getAttribute("tabindex")).toBe("0");
    expect(text.getAttribute("data-exact")).toBe(text.getAttribute("title"));
  });

  it("sin repos no hay hora de lectura que enseñar", async () => {
    stubFetch(json({ readAt: null, list: "missing", repos: [], toca: [], projects: [] }));
    open();
    await screen.findByRole("heading", { name: "Falta la lista de repos" });
    expect(screen.queryByText(/Leído de GitHub/)).toBeNull();
  });

  it("el «hace …» se actualiza cada medio minuto", async () => {
    const original = globalThis.setInterval;
    const ticks: Array<() => void> = [];
    vi.spyOn(globalThis, "setInterval").mockImplementation(((fn: () => void, ms?: number) => {
      if (ms === 30_000) {
        ticks.push(fn);
      }
      return original(fn, ms);
    }) as typeof setInterval);
    stubFetch(json(SUMMARY));
    open();
    expect((await screen.findByText(/Leído de GitHub/)).textContent).toBe(
      "Leído de GitHub hace 3 min",
    );
    expect(ticks.length).toBeGreaterThan(0);
    vi.setSystemTime(new Date(2026, 11, 30, 12, 7, 0));
    // Cada pieza que enseña un tiempo (la cabecera, lo que le toca) tiene su propio reloj.
    act(() => {
      for (const tick of ticks) {
        tick();
      }
    });
    expect(screen.getByText(/Leído de GitHub/).textContent).toBe("Leído de GitHub hace 7 min");
  });
});

describe("«Recargar»", () => {
  it("pide /api/resumen?recargar=1 y marca «Recargando…» sin quitar lo que se ve", async () => {
    const second = deferred<Response>();
    const fetchMock = stubFetch(json(SUMMARY), second.promise);
    const user = userEvent.setup();
    open();
    await screen.findByRole("link", { name: "ejemplo/tienda" });
    expect(urls(fetchMock)).toEqual(["/api/resumen"]);

    await user.click(screen.getByRole("button", { name: "Recargar" }));
    expect(urls(fetchMock)).toEqual(["/api/resumen", "/api/resumen?recargar=1"]);
    await screen.findByText("Recargando…");
    expect(screen.getByRole("link", { name: "ejemplo/tienda" })).toBeTruthy();

    await act(async () => second.resolve(json(OTHER)));
    await screen.findByRole("link", { name: "ejemplo/agenda" });
    expect(screen.queryByRole("link", { name: "ejemplo/tienda" })).toBeNull();
    expect(screen.queryByText("Recargando…")).toBeNull();
  });

  it("si la recarga falla, sigue lo que se veía y avisa", async () => {
    stubFetch(
      json(SUMMARY),
      json({ error: "error-interno", detalle: "El panel ha fallado." }, 500),
    );
    const user = userEvent.setup();
    open();
    await screen.findByRole("link", { name: "ejemplo/tienda" });
    await user.click(screen.getByRole("button", { name: "Recargar" }));
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("No se pudo recargar");
    expect(alert.textContent).toContain("El panel ha fallado.");
    expect(screen.getByRole("link", { name: "ejemplo/tienda" })).toBeTruthy();
    expect(screen.queryByText("Recargando…")).toBeNull();
  });

  it("el aviso de un fallo se quita al recargar otra vez", async () => {
    stubFetch(json(SUMMARY), json({ error: "x", detalle: "Se cayó." }, 502), json(OTHER));
    const user = userEvent.setup();
    open();
    await screen.findByRole("link", { name: "ejemplo/tienda" });
    await user.click(screen.getByRole("button", { name: "Recargar" }));
    await screen.findByText(/Se cayó\./);
    await user.click(screen.getByRole("button", { name: "Recargar" }));
    await screen.findByRole("link", { name: "ejemplo/agenda" });
    expect(screen.queryByText(/Se cayó\./)).toBeNull();
  });

  it("mientras carga no se pide otra vez", async () => {
    const first = deferred<Response>();
    const fetchMock = stubFetch(first.promise);
    const user = userEvent.setup();
    open();
    await screen.findByText("Cargando…");
    await user.click(screen.getByRole("button", { name: "Recargar" }));
    await user.click(screen.getByRole("button", { name: "Recargar" }));
    expect(urls(fetchMock)).toEqual(["/api/resumen"]);
    await act(async () => first.resolve(json(SUMMARY)));
    await screen.findByRole("link", { name: "ejemplo/tienda" });
  });

  it("mientras recarga no se pide otra vez", async () => {
    const second = deferred<Response>();
    const fetchMock = stubFetch(json(SUMMARY), second.promise);
    const user = userEvent.setup();
    open();
    await screen.findByRole("link", { name: "ejemplo/tienda" });
    await user.click(screen.getByRole("button", { name: "Recargar" }));
    await user.click(screen.getByRole("button", { name: "Recargar" }));
    expect(urls(fetchMock)).toEqual(["/api/resumen", "/api/resumen?recargar=1"]);
    await act(async () => second.resolve(json(OTHER)));
    await screen.findByRole("link", { name: "ejemplo/agenda" });
  });
});

describe("los estados de la pantalla", () => {
  it("Cargando: lo dice y no enseña proyectos", async () => {
    stubFetch(new Promise<Response>(() => {}));
    open();
    expect((await screen.findByText("Cargando…")).getAttribute("role")).toBe("status");
    expect(screen.queryByRole("link", { name: "ejemplo/tienda" })).toBeNull();
  });

  it("Con datos: el titular y los proyectos que se pudieron leer", async () => {
    stubFetch(json(SUMMARY));
    open();
    expect((await screen.findByRole("heading", { level: 2, name: "Nada te espera" })).id).toBe(
      "headline-title",
    );
    const nav = screen.getByRole("navigation", { name: "Proyectos" });
    expect(
      within(nav)
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["ejemplo/tienda", "ejemplo/recetas"]);
    expect(within(nav).getByRole("link", { name: "ejemplo/tienda" }).getAttribute("href")).toBe(
      "/proyecto/ejemplo/tienda/tareas",
    );
  });

  it("Con error: el motivo y «Reintentar», que hace lo mismo que «Recargar»", async () => {
    const fetchMock = stubFetch(
      json({ error: "lista-no-legible", detalle: "La línea 2 no es dueño/repo." }, 500),
      json(SUMMARY),
    );
    const user = userEvent.setup();
    open();
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("La línea 2 no es dueño/repo.");
    await user.click(within(alert).getByRole("button", { name: "Reintentar" }));
    expect(urls(fetchMock)).toEqual(["/api/resumen", "/api/resumen?recargar=1"]);
    await screen.findByRole("link", { name: "ejemplo/tienda" });
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("Con error: «Recargar» de la cabecera también vuelve a pedir", async () => {
    const fetchMock = stubFetch(new Error("sin red"), json(SUMMARY));
    const user = userEvent.setup();
    open();
    await screen.findByRole("button", { name: "Reintentar" });
    await user.click(screen.getByRole("button", { name: "Recargar" }));
    await screen.findByRole("link", { name: "ejemplo/tienda" });
    expect(urls(fetchMock)).toEqual(["/api/resumen", "/api/resumen?recargar=1"]);
  });

  it("si el servidor no responde, lo dice con palabras de Pedro", async () => {
    stubFetch(new TypeError("Failed to fetch"));
    open();
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("No se pudo hablar con el servidor del panel");
  });

  it("una respuesta con otra forma no se pinta", async () => {
    stubFetch(json({ readAt: 1, list: "ok", repos: [{ repo: 3 }] }));
    open();
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("no entiende");
    expect(screen.queryByRole("navigation", { name: "Proyectos" })).toBeNull();
  });

  it("abre la página una sola vez aunque React repita los efectos", async () => {
    const fetchMock = stubFetch(json(SUMMARY));
    const page = createPageRouter("/");
    render(<StrictMode>{page.element}</StrictMode>);
    await screen.findByRole("link", { name: "ejemplo/tienda" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("cancela la petición si la página se cierra", async () => {
    const fetchMock = stubFetch(new Promise<Response>(() => {}));
    const page = createPageRouter("/");
    const view = render(page.element);
    await screen.findByText("Cargando…");
    const init = fetchMock.mock.calls[0]?.[1];
    const signal = init?.signal as AbortSignal;
    expect(signal.aborted).toBe(false);
    view.unmount();
    expect(signal.aborted).toBe(true);
  });
});

describe("sin lista de repos", () => {
  it.each([
    ["missing", "El panel no encuentra el fichero con tus repos."],
    ["empty", "El fichero con tus repos existe, pero no tiene ninguno."],
  ] as const)(
    "con la lista %s explica dónde va el fichero, su formato y un ejemplo",
    async (list, sentence) => {
      stubFetch(json({ readAt: null, list, repos: [], toca: [], projects: [] }));
      open();
      const help = (
        await screen.findByRole("heading", { name: "Falta la lista de repos" })
      ).closest("section") as HTMLElement;
      expect(within(help).getByText(sentence)).toBeTruthy();
      expect(within(help).getByText("~/.config/panel-menairos/repos")).toBeTruthy();
      expect(help.textContent).toContain("dueño/repo");
      expect(help.textContent).toContain("las que empiezan por #");
      const example = help.querySelector("pre")?.textContent ?? "";
      expect(example).toContain("ejemplo/tienda");
      expect(example).toContain("ejemplo/recetas /home/usuario/proyectos/recetas");
      expect(screen.queryByRole("navigation", { name: "Proyectos" })).toBeNull();
    },
  );

  it("al recargar con repos, la ayuda desaparece", async () => {
    stubFetch(
      json({ readAt: null, list: "missing", repos: [], toca: [], projects: [] }),
      json(SUMMARY),
    );
    const user = userEvent.setup();
    open();
    await screen.findByRole("heading", { name: "Falta la lista de repos" });
    await user.click(screen.getByRole("button", { name: "Recargar" }));
    await screen.findByRole("link", { name: "ejemplo/tienda" });
    expect(screen.queryByRole("heading", { name: "Falta la lista de repos" })).toBeNull();
  });

  it("al recargar con datos y quedarse sin repos, enseña la ayuda", async () => {
    stubFetch(
      json(SUMMARY),
      json({ readAt: null, list: "empty", repos: [], toca: [], projects: [] }),
    );
    const user = userEvent.setup();
    open();
    await screen.findByRole("link", { name: "ejemplo/tienda" });
    await user.click(screen.getByRole("button", { name: "Recargar" }));
    await screen.findByRole("heading", { name: "Falta la lista de repos" });
    expect(screen.queryByRole("link", { name: "ejemplo/tienda" })).toBeNull();
  });
});

describe("un repo que no se pudo leer", () => {
  it("sale en una línea con su código y el texto para Pedro, y los demás se ven igual", async () => {
    stubFetch(json(SUMMARY));
    open();
    const section = (
      await screen.findByRole("heading", { name: "Repos que no se pudieron leer" })
    ).closest("section") as HTMLElement;
    const items = within(section).getAllByRole("listitem");
    expect(items).toHaveLength(1);
    const line = items[0] as HTMLElement;
    expect(line.textContent).toContain("ejemplo/borrado");
    expect(line.textContent).toContain("repo-no-encontrado");
    expect(line.textContent).toContain("Ese repo no existe o gh no lo ve.");
    // Los demás, como siempre, y el que falla no es un proyecto.
    expect(screen.getByRole("link", { name: "ejemplo/tienda" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "ejemplo/recetas" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: "ejemplo/borrado" })).toBeNull();
  });

  it("sin ninguno que falle no hay sección de avisos", async () => {
    stubFetch(
      json({ ...SUMMARY, repos: [SUMMARY.repos[0]], projects: [projectOf("ejemplo/tienda")] }),
    );
    open();
    await screen.findByRole("link", { name: "ejemplo/tienda" });
    expect(screen.queryByRole("heading", { name: "Repos que no se pudieron leer" })).toBeNull();
  });

  it("si ninguno se pudo leer, lo dice en vez de dejar la lista vacía", async () => {
    stubFetch(json({ ...SUMMARY, repos: [SUMMARY.repos[1]], projects: [] }));
    open();
    await screen.findByText("Ningún proyecto se pudo leer.");
    expect(screen.getByText("repo-no-encontrado")).toBeTruthy();
  });

  it("el aviso sigue en la pantalla de un proyecto", async () => {
    stubFetch(json(SUMMARY));
    open("/proyecto/ejemplo/tienda/tareas");
    await screen.findByRole("heading", { name: "Repos que no se pudieron leer" });
  });
});

describe("las direcciones", () => {
  it("/proyecto/DUEÑO/REPO/PESTAÑA enseña el proyecto y su pestaña", async () => {
    stubFetch(json(SUMMARY));
    const router = open("/proyecto/ejemplo/tienda/documentos");
    await screen.findByRole("heading", { level: 2, name: "ejemplo/tienda" });
    const tabs = within(screen.getByRole("navigation", { name: "Pestañas del proyecto" }));
    expect(tabs.getAllByRole("link").map((link) => link.textContent)).toEqual([
      "Tareas",
      "Documentos",
      "Especificación",
      "Decisiones",
      "Hitos cerrados",
    ]);
    expect(tabs.getByRole("link", { current: "page" }).textContent).toBe("Documentos");
    expect(tabs.getByRole("link", { name: "Hitos cerrados" }).getAttribute("href")).toBe(
      "/proyecto/ejemplo/tienda/cerrados",
    );
    expect(screen.getByRole("link", { name: "ejemplo/tienda", current: "page" })).toBeTruthy();
    expect(router.state.location.pathname).toBe("/proyecto/ejemplo/tienda/documentos");
  });

  it.each(["tareas", "documentos", "especificacion", "decisiones", "cerrados"])(
    "la pestaña %s tiene su dirección",
    async (tab) => {
      stubFetch(json(SUMMARY));
      const router = open(`/proyecto/ejemplo/recetas/${tab}`);
      await screen.findByRole("heading", { level: 2, name: "ejemplo/recetas" });
      expect(router.state.location.pathname).toBe(`/proyecto/ejemplo/recetas/${tab}`);
    },
  );

  it("elegir un proyecto lleva a su pestaña de tareas, y las pestañas navegan", async () => {
    stubFetch(json(SUMMARY));
    const user = userEvent.setup();
    const router = open();
    await user.click(await screen.findByRole("link", { name: "ejemplo/recetas" }));
    expect(router.state.location.pathname).toBe("/proyecto/ejemplo/recetas/tareas");
    await user.click(screen.getByRole("link", { name: "Decisiones" }));
    expect(router.state.location.pathname).toBe("/proyecto/ejemplo/recetas/decisiones");
    expect(screen.getByRole("link", { name: "Decisiones", current: "page" })).toBeTruthy();
  });

  it("el repo se busca sin distinguir mayúsculas, como GitHub", async () => {
    stubFetch(json(SUMMARY));
    open("/proyecto/Ejemplo/TIENDA/tareas");
    await screen.findByRole("navigation", { name: "Pestañas del proyecto" });
  });

  it("un repo que no está en la lista no es el elegido: lo es el primero de la columna", async () => {
    const fetchMock = stubFetch(json(SUMMARY));
    const router = open("/proyecto/ejemplo/otro/decisiones");
    await screen.findByRole("heading", { level: 2, name: "ejemplo/tienda" });
    // La dirección no se toca, la pestaña es la de la dirección y ningún enlace dice «página actual».
    expect(router.state.location.pathname).toBe("/proyecto/ejemplo/otro/decisiones");
    const tabs = within(screen.getByRole("navigation", { name: "Pestañas del proyecto" }));
    expect(tabs.getByRole("link", { name: "Decisiones", current: true })).toBeTruthy();
    expect(screen.queryByRole("link", { current: "page" })).toBeNull();
    await waitFor(() => expect(projectUrls(fetchMock)).toEqual(["/api/proyectos/ejemplo/tienda"]));
  });

  it("un repo de la lista que no se pudo leer es el elegido: el detalle dice por qué y deja reintentar", async () => {
    detailAnswer = () =>
      json({ error: "repo-no-encontrado", detalle: "GitHub no encuentra ejemplo/borrado." }, 502);
    const fetchMock = stubFetch(json(SUMMARY));
    open("/proyecto/ejemplo/borrado/tareas");
    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain("GitHub no encuentra ejemplo/borrado.");
    expect(within(alert).getByRole("button", { name: "Reintentar" })).toBeTruthy();
    expect(screen.getByRole("heading", { level: 2, name: "ejemplo/borrado" })).toBeTruthy();
    await waitFor(() => expect(projectUrls(fetchMock)).toEqual(["/api/proyectos/ejemplo/borrado"]));
  });

  it.each([
    "/proyecto/ejemplo/tienda/otra",
    "/proyecto/ejemplo/tienda/Tareas",
    "/proyecto/ejemplo/tienda",
    "/proyecto/ejemplo",
    "/proyecto",
    "/nada",
    "/nada/de/nada/de/nada",
    "/proyecto/ejemplo/tienda/tareas/mas",
  ])("%s lleva a /", async (path) => {
    stubFetch(json(SUMMARY));
    const router = open(path);
    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    await screen.findByRole("heading", { level: 2, name: "Nada te espera" });
  });

  it("una ruta desconocida lleva a / aunque la pantalla esté cargando", async () => {
    stubFetch(new Promise<Response>(() => {}));
    const router = open("/nada");
    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    // La ruta cambia antes de que React pinte la pantalla: se espera a verla, no se mira ya.
    expect(await screen.findByText("Cargando…")).toBeTruthy();
  });

  it("una pestaña que no existe lleva a / aunque la pantalla esté en error", async () => {
    stubFetch(new TypeError("Failed to fetch"));
    const router = open("/proyecto/ejemplo/tienda/otra");
    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    await screen.findByRole("button", { name: "Reintentar" });
  });

  it("al redirigir una pestaña que no existe se conserva la consulta, donde vive el filtro", async () => {
    stubFetch(new TypeError("Failed to fetch"));
    const router = open("/proyecto/ejemplo/tienda/otra?proyecto=ejemplo/tienda");
    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
    expect(router.state.location.search).toBe("?proyecto=ejemplo/tienda");
  });
});
