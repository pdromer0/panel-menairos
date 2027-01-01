// @vitest-environment jsdom
// hito-1.md «Elegir sin saltar» (H-05): en una pantalla estrecha, elegir un proyecto lleva la página, en un
// solo movimiento, al principio de su detalle (el primero de la columna y el último, el mismo); elegir una
// pestaña, volver atrás o abrir la dirección no la mueve; en una ancha, tampoco elegir un proyecto.
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Summary } from "../shared/api.ts";
import { createPageRouter } from "./render-app.tsx";
import { asksForDetail, isNarrowScreen, NARROW_SCREEN, TO_DETAIL } from "./scroll-to-detail.ts";
import { detailOf, projectWith } from "./testing/projects.ts";

const READ = new Date(2026, 11, 30, 12, 0, 0).toISOString();
const NAMES = ["ejemplo/a", "ejemplo/b", "ejemplo/c", "ejemplo/d", "ejemplo/e"];

const SUMMARY: Summary = {
  readAt: READ,
  list: "ok",
  repos: NAMES.map((repo) => ({ repo, readAt: READ, error: null, notices: [] })),
  toca: [],
  projects: NAMES.map((repo) => projectWith(repo, ["hecha", "pendiente"])),
};

let scrollIntoView: ReturnType<typeof vi.fn>;

/** `window.matchMedia` of a screen that is narrow or not (jsdom has none). */
function screenIs(width: "narrow" | "wide") {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    writable: true,
    value: (query: string) => ({ matches: width === "narrow" && query === NARROW_SCREEN, query }),
  });
}

function open(path: string) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      const prefix = "/api/proyectos/";
      return new Response(
        JSON.stringify(
          url.startsWith(prefix) ? detailOf(decodeURIComponent(url.slice(prefix.length))) : SUMMARY,
        ),
      );
    }),
  );
  const page = createPageRouter(path);
  render(page.element);
  return page.router;
}

const column = () =>
  within(screen.getByRole("navigation", { name: "Proyectos" })).getAllByRole("link");
const tabs = () => within(screen.getByRole("navigation", { name: "Pestañas del proyecto" }));
const detail = () => document.querySelector(".det");

beforeEach(() => {
  scrollIntoView = vi.fn();
  Element.prototype.scrollIntoView = scrollIntoView as unknown as Element["scrollIntoView"];
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(Element.prototype, "scrollIntoView");
  Reflect.deleteProperty(window, "matchMedia");
});

describe("el estado que pide llegar al detalle", () => {
  it("solo lo pide el enlace de un proyecto", () => {
    expect(asksForDetail(TO_DETAIL)).toBe(true);
    for (const state of [
      null,
      undefined,
      {},
      { toDetail: false },
      { toDetail: "sí" },
      "toDetail",
      1,
    ]) {
      expect(asksForDetail(state), String(state)).toBe(false);
    }
  });

  it("una pantalla es estrecha si lo dice la consulta de medios, y sin consultas no lo es", () => {
    expect(isNarrowScreen()).toBe(false);
    screenIs("narrow");
    expect(isNarrowScreen()).toBe(true);
    screenIs("wide");
    expect(isNarrowScreen()).toBe(false);
  });
});

describe("en una pantalla estrecha (400 px)", () => {
  beforeEach(() => screenIs("narrow"));

  it("elegir el primer proyecto de la columna y el último lleva la página al principio de su detalle, una vez cada vez", async () => {
    const user = userEvent.setup();
    const router = open("/proyecto/ejemplo/c/tareas");
    await screen.findByRole("heading", { level: 2, name: "ejemplo/c" });
    expect(scrollIntoView).not.toHaveBeenCalled();

    await user.click(column()[0] as HTMLElement);
    await screen.findByRole("heading", { level: 2, name: "ejemplo/a" });
    expect(router.state.location.pathname).toBe("/proyecto/ejemplo/a/tareas");
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(scrollIntoView).toHaveBeenLastCalledWith({ block: "start", behavior: "instant" });
    expect(scrollIntoView.mock.contexts[0]).toBe(detail());

    await user.click(column().at(-1) as HTMLElement);
    await screen.findByRole("heading", { level: 2, name: "ejemplo/e" });
    expect(scrollIntoView).toHaveBeenCalledTimes(2);
    expect(scrollIntoView.mock.contexts[1]).toBe(detail());
    // El detalle que se enseña empieza por el nombre del proyecto elegido.
    expect(detail()?.firstElementChild?.textContent).toBe("ejemplo/e");
  });

  it("volver a pulsar el proyecto elegido también lleva al detalle", async () => {
    const user = userEvent.setup();
    open("/proyecto/ejemplo/c/tareas");
    await screen.findByRole("heading", { level: 2, name: "ejemplo/c" });
    await user.click(screen.getByRole("link", { name: "ejemplo/c" }));
    await waitFor(() => expect(scrollIntoView).toHaveBeenCalledTimes(1));
  });

  it("elegir una pestaña no mueve la página, ni antes ni después de elegir un proyecto", async () => {
    const user = userEvent.setup();
    open("/proyecto/ejemplo/c/tareas");
    await screen.findByRole("heading", { level: 2, name: "ejemplo/c" });
    await user.click(tabs().getByRole("link", { name: "Decisiones" }));
    await waitFor(() =>
      expect(tabs().getByRole("link", { current: "page" }).textContent).toBe("Decisiones"),
    );
    expect(scrollIntoView).not.toHaveBeenCalled();

    await user.click(column()[0] as HTMLElement);
    await screen.findByRole("heading", { level: 2, name: "ejemplo/a" });
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    await user.click(tabs().getByRole("link", { name: "Hitos cerrados" }));
    await waitFor(() =>
      expect(tabs().getByRole("link", { current: "page" }).textContent).toBe("Hitos cerrados"),
    );
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it("volver atrás al proyecto anterior (lo hace el navegador) no vuelve a mover la página", async () => {
    const user = userEvent.setup();
    const router = open("/proyecto/ejemplo/c/tareas");
    await screen.findByRole("heading", { level: 2, name: "ejemplo/c" });
    await user.click(column()[0] as HTMLElement);
    await screen.findByRole("heading", { level: 2, name: "ejemplo/a" });
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    await router.navigate(-1);
    await screen.findByRole("heading", { level: 2, name: "ejemplo/c" });
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it("abrir la dirección de un proyecto no la mueve", async () => {
    open("/proyecto/ejemplo/e/tareas");
    await screen.findByRole("heading", { level: 2, name: "ejemplo/e" });
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});

describe("en una pantalla ancha (1280 px)", () => {
  beforeEach(() => screenIs("wide"));

  it("elegir un proyecto o una pestaña no mueve la página", async () => {
    const user = userEvent.setup();
    open("/proyecto/ejemplo/c/tareas");
    await screen.findByRole("heading", { level: 2, name: "ejemplo/c" });
    await user.click(column()[0] as HTMLElement);
    await screen.findByRole("heading", { level: 2, name: "ejemplo/a" });
    await user.click(column().at(-1) as HTMLElement);
    await screen.findByRole("heading", { level: 2, name: "ejemplo/e" });
    await user.click(tabs().getByRole("link", { name: "Documentos" }));
    await waitFor(() =>
      expect(tabs().getByRole("link", { current: "page" }).textContent).toBe("Documentos"),
    );
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});
