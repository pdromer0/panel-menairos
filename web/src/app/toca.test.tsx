// @vitest-environment jsdom
// «Lo que le toca a Pedro» en la página: titular, filtro, escala, lista y botón «Copiar».
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Summary, TocaItem } from "../shared/api.ts";
import { createPageRouter } from "./render-app.tsx";
import { detailOf, projectOf } from "./testing/projects.ts";

const MINUTE = 60_000;
const NOW = new Date(2026, 11, 30, 12, 0, 0).getTime();
const READ = new Date(NOW).toISOString();

/** Una cosa que espera desde hace `minutes`. */
function item(minutes: number, over: Partial<TocaItem> = {}): TocaItem {
  return {
    type: "escalado",
    label: "Escalado",
    repo: "ejemplo/tienda",
    what: "Decide qué hacer con T-03",
    reference: "T-03 · #23",
    shortReference: "T-03",
    url: "https://github.com/ejemplo/tienda/issues/23",
    since: new Date(NOW - minutes * MINUTE).toISOString(),
    command: "gh issue edit 23 -R ejemplo/tienda --add-label aprobado-pedro",
    note: "Revisa el plan antes de aprobarlo.",
    ...over,
  };
}

const TIENDA_1 = item(2 * 24 * 60 + 30, {
  reference: "T-03 · #23",
  shortReference: "T-03",
});
const TIENDA_2 = item(300, {
  type: "retenido",
  label: "PR retenido",
  what: "Decide si dejas pasar el PR",
  reference: "PR #28",
  shortReference: "PR #28",
  url: "https://github.com/ejemplo/tienda/pull/28",
  command: "gh pr edit 28 -R ejemplo/tienda --add-label aprobado-pedro",
  note: "Retenido en 0123456789abcdef0123456789abcdef01234567.",
});
const RECETAS_1 = item(40, {
  repo: "ejemplo/recetas",
  type: "parada",
  label: "Parada",
  what: "Arranca la siguiente tarea",
  reference: "T-05 · #7",
  shortReference: "T-05",
  url: "https://github.com/ejemplo/recetas/issues/7",
  command: null,
  note: "Sin orden: no hay carpeta del director.",
});

function summary(toca: TocaItem[], repos?: Summary["repos"]): Summary {
  const all = repos ?? [
    { repo: "ejemplo/tienda", readAt: READ, error: null, notices: [] },
    { repo: "ejemplo/recetas", readAt: READ, error: null, notices: [] },
    { repo: "ejemplo/agenda", readAt: READ, error: null, notices: [] },
  ];
  return {
    readAt: READ,
    list: "ok",
    repos: all,
    toca,
    // One project per repo that was read, with what waits for Pedro counted from `toca`.
    projects: all
      .filter((status) => status.error === null)
      .map((status) =>
        projectOf(status.repo, {
          tocaCount: toca.filter((one) => one.repo === status.repo).length,
        }),
      ),
  };
}

const ALL = summary([TIENDA_1, TIENDA_2, RECETAS_1]);
const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });

/** `fetch` that answers each call to the summary with the next response; the detail of a project, always. */
function stubFetch(...answers: Response[]) {
  const pending = [...answers];
  const fetchMock = vi.fn(async (url: string) => {
    if (url.startsWith("/api/proyectos/")) {
      return json(detailOf(decodeURIComponent(url.slice("/api/proyectos/".length))));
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

/** Abre la página; devuelve el router para mirar la dirección y el historial. */
async function open(path: string, history?: { entries: string[]; index: number }) {
  const page = createPageRouter(path, history);
  render(page.element);
  await screen.findByRole("heading", { level: 2, name: /Te toca|Nada te espera/ });
  return { router: page.router };
}

const address = (router: { state: { location: { pathname: string; search: string } } }) =>
  router.state.location.pathname + router.state.location.search;

const headline = () => document.getElementById("headline-title")?.textContent;
const filterButtons = () =>
  within(screen.getByRole("group", { name: "Filtrar por proyecto" })).getAllByRole("button");
const listItems = () =>
  within(screen.getByRole("list", { name: "Lo que te toca" })).getAllByRole("listitem");

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("el titular", () => {
  const THREE = [TIENDA_1, TIENDA_2, RECETAS_1];
  it.each<[string, TocaItem[], string, string]>([
    ["ninguna cosa", [], "/", "Nada te espera"],
    ["una cosa", [RECETAS_1], "/", "Te toca 1 cosa"],
    ["tres cosas", THREE, "/", "Te tocan 3 cosas"],
    [
      "dos en el proyecto filtrado",
      THREE,
      "/?proyecto=ejemplo/tienda",
      "Te tocan 2 en ejemplo/tienda",
    ],
    [
      "una en el proyecto filtrado",
      THREE,
      "/?proyecto=ejemplo/recetas",
      "Te toca 1 en ejemplo/recetas",
    ],
  ])("con %s dice lo que toca", async (_name, toca, path, title) => {
    stubFetch(json(summary(toca)));
    await open(path);
    expect(headline()).toBe(title);
  });

  it("debajo dice qué es lo que más lleva esperando, con su tiempo", async () => {
    stubFetch(json(ALL));
    await open("/");
    expect(
      screen.getByText("La que más lleva esperando: escalado en ejemplo/tienda, 2 d."),
    ).toBeTruthy();
  });

  it("filtrado, lo más antiguo es de ese proyecto", async () => {
    stubFetch(json(ALL));
    await open("/?proyecto=ejemplo/recetas");
    expect(
      screen.getByText("La que más lleva esperando: parada en ejemplo/recetas, 40 min."),
    ).toBeTruthy();
  });

  it("sin nada no hay filtro, ni escala, ni lista, ni línea de lo más antiguo", async () => {
    stubFetch(json(summary([])));
    await open("/");
    expect(screen.queryByRole("group", { name: "Filtrar por proyecto" })).toBeNull();
    expect(screen.queryByRole("navigation", { name: "Lo que espera, por tiempo" })).toBeNull();
    expect(screen.queryByRole("list", { name: "Lo que te toca" })).toBeNull();
    expect(screen.queryByText(/La que más lleva esperando/)).toBeNull();
  });
});

describe("la lista", () => {
  it("enseña cada cosa con su tipo, qué hacer, proyecto, referencia, tiempo, orden y nota", async () => {
    stubFetch(json(ALL));
    await open("/");
    const [first, second, third] = listItems();
    expect(first?.textContent).toContain("Escalado");
    expect(first?.textContent).toContain("Decide qué hacer con T-03");
    expect(first?.textContent).toContain("ejemplo/tienda");
    const link = within(first as HTMLElement).getByRole("link", { name: "T-03 · #23" });
    expect(link.getAttribute("href")).toBe("https://github.com/ejemplo/tienda/issues/23");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    expect(first?.querySelector(".waited")?.textContent).toBe("2 d");
    expect(first?.querySelector("code")?.textContent).toBe(TIENDA_1.command);
    expect(first?.textContent).toContain("Revisa el plan antes de aprobarlo.");
    expect(second?.querySelector(".waited")?.textContent).toBe("5 h");
    expect(third?.querySelector(".waited")?.textContent).toBe("40 min");
  });

  it("va en el orden en que llega: de lo que más espera a lo que menos", async () => {
    stubFetch(json(ALL));
    await open("/");
    expect(listItems().map((li) => li.querySelector(".kind")?.textContent)).toEqual([
      "Escalado",
      "PR retenido",
      "Parada",
    ]);
  });

  it("sin orden no hay botón «Copiar» y la nota dice por qué", async () => {
    stubFetch(json(summary([RECETAS_1])));
    await open("/");
    const [only] = listItems();
    expect(
      within(only as HTMLElement).queryByRole("button", { name: /Copiar|Copiada/ }),
    ).toBeNull();
    expect(only?.querySelector("code")).toBeNull();
    expect(only?.textContent).toContain("Sin orden: no hay carpeta del director.");
  });

  it("la orden con varias líneas se enseña entera, sin recortarla", async () => {
    const two =
      "gh issue edit 23 -R ejemplo/tienda --remove-label aprobado-pedro\ngh issue edit 23 -R ejemplo/tienda --add-label aprobado-pedro";
    stubFetch(json(summary([item(60, { command: two })])));
    await open("/");
    expect(document.querySelector(".order code")?.textContent).toBe(two);
  });
});

describe("la escala", () => {
  it("tiene las marcas de 10 min a 3 d", async () => {
    stubFetch(json(ALL));
    await open("/");
    const scale = screen.getByRole("navigation", { name: "Lo que espera, por tiempo" });
    expect([...scale.querySelectorAll(".tick span")].map((el) => el.textContent)).toEqual([
      "10 min",
      "1 h",
      "6 h",
      "1 d",
      "3 d",
    ]);
  });

  it("cada marca enlaza con su elemento de la lista y lleva su referencia corta", async () => {
    stubFetch(json(ALL));
    await open("/");
    const scale = screen.getByRole("navigation", { name: "Lo que espera, por tiempo" });
    const links = within(scale).getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual(["T-03", "PR #28", "T-05"]);
    for (const [index, link] of links.entries()) {
      const target = link.getAttribute("href")?.slice(1) ?? "";
      expect(document.getElementById(target)).toBe(listItems()[index]);
    }
  });

  it("lo que lleva menos de 10 min va al borde izquierdo y lo que lleva más de 3 d, al derecho", async () => {
    stubFetch(json(summary([item(4 * 24 * 60), item(1000), item(3)])));
    await open("/");
    const left = [...document.querySelectorAll<HTMLElement>(".needle")].map((el) => el.style.left);
    expect(left[0]).toBe("96%");
    expect(left[2]).toBe("4%");
    const middle = Number.parseFloat(left[1] ?? "");
    expect(middle).toBeGreaterThan(4);
    expect(middle).toBeLessThan(96);
  });

  it("es logarítmica: el doble de espera no está al doble de distancia", async () => {
    stubFetch(json(summary([item(120), item(60), item(30)])));
    await open("/");
    const [a, b, c] = [...document.querySelectorAll<HTMLElement>(".needle")].map((el) =>
      Number.parseFloat(el.style.left),
    );
    // 30, 60 y 120 minutos están a la misma distancia unos de otros.
    expect((a as number) - (b as number)).toBeCloseTo((b as number) - (c as number), 3);
  });

  it("H-06: nueve cosas que esperan casi lo mismo tienen cada una su carril, y la escala crece con ellos", async () => {
    const nine = Array.from({ length: 9 }, (_, n) =>
      item(30 + (n % 3) / 100, {
        reference: `T-0${n + 1} · #${n + 1}`,
        shortReference: `T-0${n + 1}`,
        url: `https://github.com/ejemplo/tienda/issues/${n + 1}`,
      }),
    );
    stubFetch(json(summary(nine)));
    await open("/");
    const scale = screen.getByRole("navigation", { name: "Lo que espera, por tiempo" });
    const needles = [...scale.querySelectorAll<HTMLElement>(".needle")];
    expect(needles).toHaveLength(9);
    // Sin pantalla no se mide nada: la escala se reparte como si midiera 1000 px. Las nueve caen a menos
    // de 52 px unas de otras (el ancho de una etiqueta y el hueco): ninguna comparte carril.
    expect(scale.style.getPropertyValue("--lanes")).toBe("9");
    expect(needles.map((needle) => needle.style.getPropertyValue("--lane")).sort()).toEqual(
      ["0", "1", "2", "3", "4", "5", "6", "7", "8"].sort(),
    );
    // Cada etiqueta sigue siendo un enlace a su elemento, con su texto entero.
    expect(needles.map((needle) => needle.textContent)).toEqual(
      nine.map((one) => one.shortReference),
    );
  });

  it("H-06: con las cosas repartidas en el tiempo basta un carril", async () => {
    stubFetch(json(summary([item(20), item(120), item(1000), item(3000)])));
    await open("/");
    const scale = screen.getByRole("navigation", { name: "Lo que espera, por tiempo" });
    expect(scale.style.getPropertyValue("--lanes")).toBe("1");
  });

  it("filtrada, solo lleva las marcas de ese proyecto", async () => {
    stubFetch(json(ALL));
    await open("/?proyecto=ejemplo/tienda");
    const scale = screen.getByRole("navigation", { name: "Lo que espera, por tiempo" });
    expect(
      within(scale)
        .getAllByRole("link")
        .map((link) => link.textContent),
    ).toEqual(["T-03", "PR #28"]);
  });
});

describe("el filtro", () => {
  it("ofrece «Todos» y cada proyecto con algo pendiente, con su cuenta", async () => {
    stubFetch(json(ALL));
    await open("/");
    expect(filterButtons().map((button) => button.textContent)).toEqual([
      "Todos 3",
      "ejemplo/tienda 2",
      "ejemplo/recetas 1",
    ]);
    expect(filterButtons().map((button) => button.getAttribute("aria-pressed"))).toEqual([
      "true",
      "false",
      "false",
    ]);
  });

  it("elegir «Todos» estando en Todos no cambia nada, ni siquiera la dirección", async () => {
    stubFetch(json(ALL));
    const { router } = await open("/");
    const before = router.state.historyAction;
    fireEvent.click(filterButtons()[0] as HTMLElement);
    expect(address(router)).toBe("/");
    expect(router.state.historyAction).toBe(before);
    expect(headline()).toBe("Te tocan 3 cosas");
  });

  it("elegir un proyecto estando en Todos lo pone en la dirección, entra en el historial y filtra", async () => {
    stubFetch(json(ALL));
    const { router } = await open("/");
    fireEvent.click(screen.getByRole("button", { name: /^ejemplo\/tienda/ }));
    await waitFor(() => expect(address(router)).toBe("/?proyecto=ejemplo%2Ftienda"));
    expect(router.state.historyAction).toBe("PUSH");
    expect(headline()).toBe("Te tocan 2 en ejemplo/tienda");
    expect(listItems()).toHaveLength(2);
    expect(filterButtons().map((button) => button.getAttribute("aria-pressed"))).toEqual([
      "false",
      "true",
      "false",
    ]);
  });

  it("elegir «Todos» estando en un proyecto quita el filtro de la dirección y lo enseña todo", async () => {
    stubFetch(json(ALL));
    const { router } = await open("/?proyecto=ejemplo/tienda");
    fireEvent.click(filterButtons()[0] as HTMLElement);
    await waitFor(() => expect(address(router)).toBe("/"));
    expect(headline()).toBe("Te tocan 3 cosas");
  });

  it("elegir otro proyecto estando en uno cambia la dirección y sigue filtrado", async () => {
    stubFetch(json(ALL));
    const { router } = await open("/?proyecto=ejemplo/tienda");
    fireEvent.click(screen.getByRole("button", { name: /^ejemplo\/recetas/ }));
    await waitFor(() => expect(address(router)).toBe("/?proyecto=ejemplo%2Frecetas"));
    expect(headline()).toBe("Te toca 1 en ejemplo/recetas");
  });

  it("elegir el mismo proyecto en el que ya está no cambia nada", async () => {
    stubFetch(json(ALL));
    const { router } = await open("/?proyecto=ejemplo/tienda");
    const before = router.state.historyAction;
    fireEvent.click(screen.getByRole("button", { name: /^ejemplo\/tienda/ }));
    expect(router.state.historyAction).toBe(before);
    expect(headline()).toBe("Te tocan 2 en ejemplo/tienda");
  });

  describe("volver atrás trata la dirección anterior igual que al abrirla", () => {
    it("desde Todos, a una dirección con un proyecto que se puede filtrar: filtra", async () => {
      stubFetch(json(ALL));
      const { router } = await open("/", { entries: ["/?proyecto=ejemplo/tienda", "/"], index: 1 });
      await act(() => router.navigate(-1));
      expect(headline()).toBe("Te tocan 2 en ejemplo/tienda");
    });

    it("desde Todos, a una dirección con un proyecto que no se puede filtrar: la limpia y sigue en Todos", async () => {
      stubFetch(json(ALL));
      const { router } = await open("/", { entries: ["/?proyecto=ejemplo/agenda", "/"], index: 1 });
      await act(() => router.navigate(-1));
      await waitFor(() => expect(address(router)).toBe("/"));
      expect(headline()).toBe("Te tocan 3 cosas");
    });

    it("desde un proyecto, a otra dirección con un proyecto que se puede filtrar: sigue filtrado con ese", async () => {
      stubFetch(json(ALL));
      const { router } = await open("/?proyecto=ejemplo/tienda", {
        entries: ["/?proyecto=ejemplo/recetas", "/?proyecto=ejemplo/tienda"],
        index: 1,
      });
      await act(() => router.navigate(-1));
      expect(headline()).toBe("Te toca 1 en ejemplo/recetas");
    });

    it("desde un proyecto, a una dirección con uno que no se puede filtrar: la limpia y pasa a Todos", async () => {
      stubFetch(json(ALL));
      const { router } = await open("/?proyecto=ejemplo/tienda", {
        entries: ["/?proyecto=ejemplo/agenda", "/?proyecto=ejemplo/tienda"],
        index: 1,
      });
      await act(() => router.navigate(-1));
      await waitFor(() => expect(address(router)).toBe("/"));
      expect(headline()).toBe("Te tocan 3 cosas");
    });

    it("desde un proyecto, a Todos: pasa a Todos", async () => {
      stubFetch(json(ALL));
      const { router } = await open("/?proyecto=ejemplo/tienda", {
        entries: ["/", "/?proyecto=ejemplo/tienda"],
        index: 1,
      });
      await act(() => router.navigate(-1));
      expect(headline()).toBe("Te tocan 3 cosas");
    });
  });

  describe("abrir una dirección con ?proyecto=", () => {
    it.each([
      [
        "un proyecto que se puede filtrar",
        "/?proyecto=ejemplo/recetas",
        "Te toca 1 en ejemplo/recetas",
        "/?proyecto=ejemplo/recetas",
      ],
      [
        "el mismo con otras mayúsculas",
        "/?proyecto=EJEMPLO/Recetas",
        "Te toca 1 en ejemplo/recetas",
        "/?proyecto=EJEMPLO/Recetas",
      ],
      [
        "un proyecto de la lista sin nada pendiente",
        "/?proyecto=ejemplo/agenda",
        "Te tocan 3 cosas",
        "/",
      ],
      ["un proyecto que no está en la lista", "/?proyecto=otro/repo", "Te tocan 3 cosas", "/"],
      ["un valor vacío", "/?proyecto=", "Te tocan 3 cosas", "/"],
    ])("%s", async (_name, path, title, finalAddress) => {
      stubFetch(json(ALL));
      const { router } = await open(path);
      // The address is fixed by an effect, and a navigation settles after the heading is there.
      await waitFor(() => expect(address(router)).toBe(finalAddress));
      expect(headline()).toBe(title);
    });

    it("lo que no se puede filtrar se quita sustituyendo esa dirección, sin añadir otra", async () => {
      stubFetch(json(ALL));
      const { router } = await open("/?proyecto=otro/repo", {
        entries: ["/", "/?proyecto=ejemplo/tienda", "/?proyecto=otro/repo"],
        index: 2,
      });
      await waitFor(() => expect(address(router)).toBe("/"));
      expect(router.state.historyAction).toBe("REPLACE");
      await act(() => router.navigate(-1));
      await waitFor(() => expect(address(router)).toBe("/?proyecto=ejemplo/tienda"));
      expect(headline()).toBe("Te tocan 2 en ejemplo/tienda");
    });

    it("conserva otros parámetros de la dirección al quitar el filtro", async () => {
      stubFetch(json(ALL));
      const { router } = await open("/?otro=1&proyecto=otro/repo");
      // El titular sale antes que la navegación que quita el filtro (un efecto): se espera a la dirección.
      await waitFor(() => expect(address(router)).toBe("/?otro=1"));
    });
  });

  it("llega un resumen en el que ya no está el proyecto: quita el filtro y enseña todo", async () => {
    const without = summary([TIENDA_1, TIENDA_2]);
    stubFetch(json(ALL), json(without));
    const { router } = await open("/?proyecto=ejemplo/recetas");
    expect(headline()).toBe("Te toca 1 en ejemplo/recetas");
    fireEvent.click(screen.getByRole("button", { name: "Recargar" }));
    await screen.findByRole("heading", { level: 2, name: "Te tocan 2 cosas" });
    // El filtro se quita con un efecto, después de pintar el titular: se espera a la dirección.
    await waitFor(() => expect(address(router)).toBe("/"));
  });

  it("llega un resumen sin proyecto filtrado: enseña el nuevo y sigue en Todos", async () => {
    stubFetch(json(ALL), json(summary([RECETAS_1])));
    const { router } = await open("/");
    fireEvent.click(screen.getByRole("button", { name: "Recargar" }));
    await screen.findByRole("heading", { level: 2, name: "Te toca 1 cosa" });
    expect(address(router)).toBe("/");
    expect(filterButtons().map((button) => button.textContent)).toEqual([
      "Todos 1",
      "ejemplo/recetas 1",
    ]);
  });
});

/** Un portapapeles que apunta lo que se le escribe, o falla. */
function stubClipboard(behaviour: "ok" | "fail" | "missing") {
  const writeText = vi.fn(async (_text: string) => {
    if (behaviour === "fail") {
      throw new Error("denegado");
    }
  });
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: behaviour === "missing" ? undefined : { writeText },
  });
  return writeText;
}

describe("el botón «Copiar»", () => {
  /** Abre con un solo elemento y deja correr solo el reloj de los temporizadores (el momento de «Copiada»). */
  async function openOne(behaviour: "ok" | "fail" | "missing", command = TIENDA_2.command) {
    const writeText = stubClipboard(behaviour);
    stubFetch(json(summary([item(60, { command })])));
    await open("/");
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
    vi.setSystemTime(NOW);
    return writeText;
  }

  const button = () => screen.getByRole("button", { name: /^(Copiar|Copiada)$/ });
  const press = () => act(async () => void fireEvent.click(button()));
  const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

  it("Copiar → se pulsa y se copia: copia la orden exacta y enseña «Copiada»", async () => {
    const writeText = await openOne("ok");
    expect(button().textContent).toBe("Copiar");
    await press();
    expect(writeText).toHaveBeenCalledExactlyOnceWith(TIENDA_2.command);
    expect(button().textContent).toBe("Copiada");
    expect(document.querySelector(".copy-status")?.textContent).toBe("Orden copiada");
  });

  it("copia la orden tal cual, con comillas, espacios y saltos de línea", async () => {
    const nasty = "cd '/tmp/a b/it'\\''s $HOME' && claude --continue\nsegunda  línea";
    const writeText = await openOne("ok", nasty);
    await press();
    expect(writeText.mock.calls[0]?.[0]).toBe(nasty);
  });

  it("Copiada → pasa el momento: vuelve a «Copiar», y no antes", async () => {
    await openOne("ok");
    await press();
    await advance(1499);
    expect(button().textContent).toBe("Copiada");
    await advance(1);
    expect(button().textContent).toBe("Copiar");
  });

  it("Copiada → se pulsa y se copia: copia otra vez y el momento empieza de nuevo", async () => {
    const writeText = await openOne("ok");
    await press();
    await advance(1000);
    await press();
    expect(writeText).toHaveBeenCalledTimes(2);
    await advance(1000);
    expect(button().textContent).toBe("Copiada");
    await advance(500);
    expect(button().textContent).toBe("Copiar");
  });

  it("Copiar → se pulsa y falla el portapapeles: avisa y sigue en «Copiar»", async () => {
    await openOne("fail");
    await press();
    expect(button().textContent).toBe("Copiar");
    expect(screen.getByText(/No se pudo copiar/)).toBeTruthy();
  });

  it("sin portapapeles en el navegador también avisa", async () => {
    await openOne("missing");
    await press();
    expect(button().textContent).toBe("Copiar");
    expect(screen.getByText(/No se pudo copiar/)).toBeTruthy();
  });

  it("Copiada → se pulsa y falla el portapapeles: avisa y muestra «Copiar»", async () => {
    const writeText = await openOne("ok");
    await press();
    expect(button().textContent).toBe("Copiada");
    writeText.mockRejectedValueOnce(new Error("denegado"));
    await press();
    expect(button().textContent).toBe("Copiar");
    expect(screen.getByText(/No se pudo copiar/)).toBeTruthy();
    // Y el momento de antes ya no vuelve a cambiar nada.
    await advance(5000);
    expect(button().textContent).toBe("Copiar");
  });

  it("el aviso sigue hasta la siguiente pulsación, y una copia que sale bien lo quita", async () => {
    const writeText = await openOne("ok");
    writeText.mockRejectedValueOnce(new Error("denegado"));
    await press();
    await advance(5000);
    expect(screen.getByText(/No se pudo copiar/)).toBeTruthy();
    await press();
    expect(screen.queryByText(/No se pudo copiar/)).toBeNull();
    expect(button().textContent).toBe("Copiada");
  });

  it("cada orden tiene su botón con su propio estado", async () => {
    const writeText = stubClipboard("ok");
    stubFetch(
      json(
        summary([
          item(60, { command: "primera" }),
          item(30, { command: "segunda", url: "https://github.com/ejemplo/tienda/issues/9" }),
        ]),
      ),
    );
    await open("/");
    const [first, second] = screen.getAllByRole("button", { name: "Copiar" });
    await act(async () => void fireEvent.click(second as HTMLElement));
    expect(writeText).toHaveBeenCalledExactlyOnceWith("segunda");
    expect(screen.getAllByRole("button").filter((b) => b.textContent === "Copiada")).toHaveLength(
      1,
    );
    expect(first?.textContent).toBe("Copiar");
  });
});

describe("los avisos de los proyectos", () => {
  it("enseñan el título, el proyecto y los detalles de cada aviso", async () => {
    const withNotice = summary(
      [],
      [
        {
          repo: "ejemplo/tienda",
          readAt: READ,
          error: null,
          notices: [
            {
              code: "formato-no-reconocido",
              title: "Formato de Menairos no reconocido",
              details: ["Issue #4: la tabla de seguimiento no se entiende."],
            },
            { code: "pausa-ilegible", title: "No se pudo leer la pausa", details: [] },
          ],
        },
      ],
    );
    stubFetch(json(withNotice));
    await open("/");
    const region = screen.getByRole("region", { name: "Avisos de los proyectos" });
    expect(region.textContent).toContain("ejemplo/tienda");
    expect(region.textContent).toContain("Formato de Menairos no reconocido");
    expect(region.textContent).toContain("Issue #4: la tabla de seguimiento no se entiende.");
    expect(region.textContent).toContain("No se pudo leer la pausa");
  });

  it("sin avisos no hay región", async () => {
    stubFetch(json(ALL));
    await open("/");
    expect(screen.queryByRole("region", { name: "Avisos de los proyectos" })).toBeNull();
  });
});

describe("H-04: /proyecto/DUEÑO/REPO/PESTAÑA enseña lo mismo que /, con su proyecto elegido", () => {
  function mustFind<T>(value: T | null | undefined): T {
    if (value === null || value === undefined) {
      throw new Error("el test esperaba que existiera");
    }
    return value;
  }
  const toca = () => mustFind(document.querySelector<HTMLElement>(".toca"));

  it.each(["tareas", "documentos", "especificacion", "decisiones", "cerrados"])(
    "en la pestaña %s: titular, filtro, escala y lista arriba, y los proyectos debajo",
    async (tab) => {
      stubFetch(json(ALL), json(ALL));
      await open("/");
      const home = toca().innerHTML;
      cleanup();
      await open(`/proyecto/ejemplo/tienda/${tab}`);
      expect(headline()).toBe("Te tocan 3 cosas");
      expect(filterButtons().map((button) => button.textContent)).toEqual([
        "Todos 3",
        "ejemplo/tienda 2",
        "ejemplo/recetas 1",
      ]);
      expect(screen.getByRole("navigation", { name: "Lo que espera, por tiempo" })).toBeTruthy();
      expect(listItems()).toHaveLength(3);
      // Exactamente lo mismo que en `/`, y los proyectos y su detalle debajo de ello.
      expect(toca().innerHTML).toBe(home);
      const below = mustFind(toca().nextElementSibling) as HTMLElement;
      expect(below.className).toContain("proy");
      expect(within(below).getByRole("navigation", { name: "Proyectos" })).toBeTruthy();
      expect(
        (await screen.findByRole("heading", { level: 2, name: "ejemplo/tienda" })).textContent,
      ).toBe("ejemplo/tienda");
    },
  );

  it("con el filtro en la dirección también: solo lo de ese proyecto, y el proyecto de la dirección", async () => {
    stubFetch(json(ALL));
    await open("/proyecto/ejemplo/recetas/tareas?proyecto=ejemplo/recetas");
    expect(headline()).toBe("Te toca 1 en ejemplo/recetas");
    expect(listItems()).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 2, name: "ejemplo/recetas" })).toBeTruthy();
  });
});

describe("H-05: elegir un proyecto o una pestaña no rehace la pantalla", () => {
  const click = (name: string) =>
    act(async () => void fireEvent.click(screen.getByRole("link", { name })));

  it("el detalle es el mismo elemento al pasar de / a un proyecto, a otra pestaña y a otro proyecto, sin pedir otra vez lo ya leído", async () => {
    const fetchMock = stubFetch(json(ALL));
    const { router } = await open("/");
    const detailsAsked = () =>
      fetchMock.mock.calls
        .map((call) => call[0])
        .filter((url) => url.startsWith("/api/proyectos/"));
    await screen.findByText(/no tiene tareas que se puedan enseñar/);
    const detail = document.querySelector(".det");
    const filter = document.querySelector(".filter");
    expect(detail).not.toBeNull();
    // El primero de la columna es tienda (tiene cosas que le tocan): al elegirlo no se vuelve a pedir.
    await click("ejemplo/tienda");
    expect(address(router)).toBe("/proyecto/ejemplo/tienda/tareas");
    await click("Hitos cerrados");
    expect(address(router)).toBe("/proyecto/ejemplo/tienda/cerrados");
    expect(document.querySelector(".det")).toBe(detail);
    expect(document.querySelector(".filter")).toBe(filter);
    expect(detailsAsked()).toEqual(["/api/proyectos/ejemplo/tienda"]);
    // Otro proyecto: el mismo elemento de detalle, con su proyecto y su petición.
    await click("ejemplo/recetas");
    expect(address(router)).toBe("/proyecto/ejemplo/recetas/tareas");
    expect(document.querySelector(".det")).toBe(detail);
    expect(detailsAsked()).toEqual([
      "/api/proyectos/ejemplo/tienda",
      "/api/proyectos/ejemplo/recetas",
    ]);
  });

  it("al elegir se conserva el filtro de lo que le toca, que va en la dirección", async () => {
    stubFetch(json(ALL));
    const { router } = await open("/?proyecto=ejemplo/tienda");
    await click("ejemplo/recetas");
    expect(address(router)).toBe("/proyecto/ejemplo/recetas/tareas?proyecto=ejemplo/tienda");
    expect(headline()).toBe("Te tocan 2 en ejemplo/tienda");
    await click("Documentos");
    expect(address(router)).toBe("/proyecto/ejemplo/recetas/documentos?proyecto=ejemplo/tienda");
  });

  it("los enlaces piden no subir la página: preventScrollReset en el estado de la navegación", async () => {
    stubFetch(json(ALL));
    const { router } = await open("/");
    await click("ejemplo/recetas");
    expect(router.state.navigation.state).toBe("idle");
    expect(router.state.preventScrollReset).toBe(true);
    await click("Decisiones");
    expect(router.state.preventScrollReset).toBe(true);
  });
});
