// hito-1.md «Proyectos»: el orden de la columna y el proyecto elegido.
import { describe, expect, it } from "vitest";
import type { Summary } from "../shared/api.ts";
import { chooseProject, orderProjects } from "./project-order.ts";
import { projectOf } from "./testing/projects.ts";

const repo = (name: string, error: Summary["repos"][number]["error"] = null) => ({
  repo: name,
  readAt: "2026-12-30T12:00:00Z",
  error,
  notices: [],
});

const summary = (counts: Record<string, number>, unreadable: string[] = []): Summary => ({
  readAt: "2026-12-30T12:00:00Z",
  list: "ok",
  repos: [
    ...Object.keys(counts).map((name) => repo(name)),
    ...unreadable.map((name) => repo(name, { error: "repo-no-encontrado", detalle: "No existe" })),
  ],
  toca: [],
  projects: Object.entries(counts).map(([name, count]) => projectOf(name, { tocaCount: count })),
});

describe("el orden de la columna", () => {
  it("primero los que tienen algo que le toca a Pedro y después los demás, cada grupo en el orden de la lista", () => {
    const { projects } = summary({
      "ejemplo/a": 0,
      "ejemplo/b": 2,
      "ejemplo/c": 0,
      "ejemplo/d": 1,
      "ejemplo/e": 5,
    });
    expect(orderProjects(projects).map((project) => project.repo)).toEqual([
      "ejemplo/b",
      "ejemplo/d",
      "ejemplo/e",
      "ejemplo/a",
      "ejemplo/c",
    ]);
  });

  it("no ordena por cuántas le tocan: dos con algo siguen el orden de la lista", () => {
    const { projects } = summary({ "ejemplo/a": 1, "ejemplo/b": 9, "ejemplo/c": 3 });
    expect(orderProjects(projects).map((project) => project.repo)).toEqual([
      "ejemplo/a",
      "ejemplo/b",
      "ejemplo/c",
    ]);
  });

  it("sin ninguno que tenga algo, el orden de la lista; sin proyectos, nada", () => {
    expect(
      orderProjects(summary({ "ejemplo/z": 0, "ejemplo/a": 0 }).projects).map((one) => one.repo),
    ).toEqual(["ejemplo/z", "ejemplo/a"]);
    expect(orderProjects([])).toEqual([]);
  });

  it("no cambia lo que recibe", () => {
    const { projects } = summary({ "ejemplo/a": 0, "ejemplo/b": 1 });
    orderProjects(projects);
    expect(projects.map((one) => one.repo)).toEqual(["ejemplo/a", "ejemplo/b"]);
  });
});

describe("el proyecto elegido", () => {
  const all = summary({ "ejemplo/a": 0, "ejemplo/b": 2, "ejemplo/c": 1 }, ["ejemplo/roto"]);

  it("el de la dirección, si su repo está en la lista", () => {
    expect(chooseProject(all, "ejemplo/c")).toBe("ejemplo/c");
    expect(chooseProject(all, "ejemplo/a")).toBe("ejemplo/a");
  });

  it("con otras mayúsculas, el de la lista tal como está escrito", () => {
    expect(chooseProject(all, "Ejemplo/C")).toBe("ejemplo/c");
  });

  it("un repo de la lista que no se pudo leer también es el elegido: el detalle dirá por qué", () => {
    expect(chooseProject(all, "ejemplo/roto")).toBe("ejemplo/roto");
  });

  it("sin proyecto en la dirección, el primero de la columna (el primero con algo que le toca)", () => {
    expect(chooseProject(all, null)).toBe("ejemplo/b");
    expect(chooseProject(summary({ "ejemplo/a": 0, "ejemplo/b": 0 }), null)).toBe("ejemplo/a");
  });

  it("si el de la dirección ya no está en la lista, el primero de la columna", () => {
    expect(chooseProject(all, "ejemplo/fuera")).toBe("ejemplo/b");
    expect(chooseProject(all, "")).toBe("ejemplo/b");
  });

  it("sin proyectos, ninguno", () => {
    const none = summary({}, ["ejemplo/roto"]);
    expect(chooseProject(none, null)).toBeNull();
    expect(chooseProject(none, "ejemplo/fuera")).toBeNull();
    // Pero si la dirección nombra a uno de la lista, ése es el elegido aunque no se leyera.
    expect(chooseProject(none, "ejemplo/roto")).toBe("ejemplo/roto");
  });
});
