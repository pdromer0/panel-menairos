// @vitest-environment jsdom
// H-15 (T-09): un proyecto con el hito 0 se ve entero en la página. Lo que contesta el servidor de verdad
// (sobre las respuestas grabadas de `ejemplo/cero`, con su hito 0 cerrado y su corrección 0.1) pasa por la
// página sin que esta diga «El servidor del panel contestó algo que la página no entiende».
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../server/app.ts";
import { createGitHub } from "../server/github.ts";
import { NOW, RECORDINGS, recordedClosings } from "../server/testing/recorded.ts";
import { BAD_ANSWER } from "./load-summary.ts";
import { createPageRouter } from "./render-app.tsx";

const HOST = "127.0.0.1:4317";

let folder: string;

/** `fetch` de la página contra el servidor de verdad, con las respuestas grabadas. */
async function serverFor(repos: string[]) {
  const listPath = path.join(folder, "repos");
  await writeFile(listPath, `${repos.join("\n")}\n`);
  const app = createApp({
    port: 4317,
    github: createGitHub({ recordings: RECORDINGS }),
    repoListPath: listPath,
    now: () => NOW,
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => app.request(`http://${HOST}${url}`, { headers: { host: HOST } })),
  );
}

beforeEach(async () => {
  folder = await mkdtemp(path.join(os.tmpdir(), "pagina-cero-"));
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
});

afterEach(async () => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  await rm(folder, { recursive: true, force: true });
});

const TABS = ["Tareas", "Documentos", "Especificación", "Decisiones", "Hitos cerrados"];

async function open(pathname: string) {
  const page = createPageRouter(pathname);
  render(page.element);
  await screen.findByRole("heading", { level: 2, name: "ejemplo/cero" });
  return page.router;
}

describe("H-15: la página con el hito 0", () => {
  it("enseña el detalle del proyecto y sus cinco pestañas, con el hito 0 en «Hitos cerrados»", async () => {
    await serverFor(["ejemplo/cero"]);
    await open("/proyecto/ejemplo/cero/cerrados");

    const tabs = within(screen.getByRole("navigation", { name: "Pestañas del proyecto" }));
    expect(tabs.getAllByRole("link").map((link) => link.textContent)).toEqual(TABS);

    // El hito 0 cerrado, con su versión, su título y su enlace.
    const closed = await waitFor(() => {
      const list = document.querySelector("ul.cerr") as HTMLElement;
      expect(list).not.toBeNull();
      return list;
    });
    expect(within(closed).getByText("v0.1.0")).toBeTruthy();
    expect(within(closed).getByText("Hito 0 · Cimientos")).toBeTruthy();
    expect(screen.queryByText(BAD_ANSWER)).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("la columna dice «Hito 0.1 · Corrección» y el detalle, el hito en curso con sus sesiones sin límite", async () => {
    await serverFor(["ejemplo/cero"]);
    await open("/");
    await screen.findByText("Hito 0.1 · Corrección", { selector: ".det span" });
    // Sin limite_sesiones en seguimiento.json: «Sesiones 0», sin « / N», y ningún aviso.
    expect(screen.getByText("Sesiones 0")).toBeTruthy();
    expect(screen.queryByText(BAD_ANSWER)).toBeNull();
    expect(document.querySelector(".det-notices")).toBeNull();
  });

  it("la pestaña Especificación enseña la del hito 0", async () => {
    await serverFor(["ejemplo/cero"]);
    await open("/proyecto/ejemplo/cero/especificacion");
    await screen.findByText(/Especificación completa del hito 0/);
    expect(screen.getByText(/Dejar el proyecto listo para trabajar: estructura/)).toBeTruthy();
    expect(screen.queryByText(BAD_ANSWER)).toBeNull();
  });

  it("la pestaña Decisiones enseña el ADR 0000", async () => {
    await serverFor(["ejemplo/cero"]);
    await open("/proyecto/ejemplo/cero/decisiones");
    await screen.findByText(/ADR 0000/);
    expect(screen.getByText(/Partir de cero/)).toBeTruthy();
    expect(screen.queryByText(BAD_ANSWER)).toBeNull();
  });

  it("la pestaña Tareas enseña la tarea de la corrección", async () => {
    await serverFor(["ejemplo/cero"]);
    await open("/proyecto/ejemplo/cero/tareas");
    await screen.findByText("Corregir el nombre del paquete");
    expect(screen.queryByText(BAD_ANSWER)).toBeNull();
  });
});

describe("H-13: la página con una release de parche", () => {
  it("el proyecto con una release de parche se ve, con sus dos hitos cerrados y sin aviso", async () => {
    await serverFor(["ejemplo/blog"]);
    const page = createPageRouter("/proyecto/ejemplo/blog/cerrados");
    render(page.element);
    await screen.findByRole("heading", { level: 2, name: "ejemplo/blog" });
    const closed = await waitFor(() => {
      const list = document.querySelector("ul.cerr") as HTMLElement;
      expect(list).not.toBeNull();
      return list;
    });
    // Lo propio de esta tarea: la release de parche (v0.2.1) no sale; salen tantas como releases de cierre grabadas.
    expect(within(closed).getAllByRole("listitem")).toHaveLength(
      (await recordedClosings("ejemplo/blog")).length,
    );
    expect(within(closed).queryByText("v0.2.1")).toBeNull();
    expect(document.querySelector(".det-notices")).toBeNull();
  });
});
