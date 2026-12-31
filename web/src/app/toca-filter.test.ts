// «Estados del filtro» de hito-1.md: una prueba por celda. El filtro es la dirección (`?proyecto=`), así
// que abrir una dirección, volver atrás en el navegador y recibir un resumen nuevo se resuelven igual;
// elegir es lo único que cambia la dirección.
import { describe, expect, it } from "vitest";
import type { Summary, TocaItem } from "../shared/api.ts";
import { chooseFilter, filterOptions, resolveFilter } from "./toca-filter.ts";

const OFFERED = ["ejemplo/tienda", "ejemplo/recetas"];

describe("Todos", () => {
  it("se elige «Todos»: no cambia nada; sigue en Todos", () => {
    expect(chooseFilter(null, null, OFFERED)).toEqual({ navigate: false });
  });

  it("se elige un proyecto: pone ?proyecto= en la dirección y pasa a Un proyecto", () => {
    expect(chooseFilter(null, "ejemplo/tienda", OFFERED)).toEqual({
      navigate: true,
      param: "ejemplo/tienda",
    });
  });

  it("se vuelve atrás a una dirección con un proyecto que se puede filtrar: solo lo suyo, Un proyecto", () => {
    expect(resolveFilter("ejemplo/recetas", OFFERED)).toEqual({
      project: "ejemplo/recetas",
      fixAddress: false,
    });
  });

  it("se vuelve atrás a una dirección con uno que no se puede filtrar: quita el filtro y sigue en Todos", () => {
    expect(resolveFilter("ejemplo/blog", OFFERED)).toEqual({ project: null, fixAddress: true });
  });

  it("se vuelve atrás a una dirección sin filtro: Todos, sin tocar la dirección", () => {
    expect(resolveFilter(null, OFFERED)).toEqual({ project: null, fixAddress: false });
  });

  it("se abre una dirección con un proyecto que se puede filtrar: Un proyecto", () => {
    expect(resolveFilter("ejemplo/tienda", OFFERED).project).toBe("ejemplo/tienda");
  });

  it.each([
    ["fuera de la lista", "ejemplo/otro"],
    ["en la lista pero sin nada pendiente", "ejemplo/blog"],
    ["vacío", ""],
    ["con otra forma", "tienda"],
  ])(
    "se abre una dirección con un proyecto %s: quita el filtro y sigue en Todos",
    (_name, param) => {
      expect(resolveFilter(param, OFFERED)).toEqual({ project: null, fixAddress: true });
    },
  );

  it("llega un resumen en el que no hay filtro: muestra el nuevo, sigue en Todos", () => {
    expect(resolveFilter(null, ["ejemplo/agenda"])).toEqual({ project: null, fixAddress: false });
  });
});

describe("Un proyecto", () => {
  it("se elige «Todos»: quita el filtro de la dirección y pasa a Todos", () => {
    expect(chooseFilter("ejemplo/tienda", null, OFFERED)).toEqual({ navigate: true, param: null });
  });

  it("se elige otro proyecto: cambia la dirección y sigue en Un proyecto", () => {
    expect(chooseFilter("ejemplo/tienda", "ejemplo/recetas", OFFERED)).toEqual({
      navigate: true,
      param: "ejemplo/recetas",
    });
  });

  it("se elige el mismo proyecto: no se añade otra dirección igual", () => {
    expect(chooseFilter("ejemplo/tienda", "ejemplo/tienda", OFFERED)).toEqual({ navigate: false });
  });

  it("se vuelve atrás a un proyecto que se puede filtrar: solo lo suyo, sigue en Un proyecto con ese", () => {
    expect(resolveFilter("ejemplo/tienda", OFFERED).project).toBe("ejemplo/tienda");
  });

  it("se vuelve atrás a uno que no se puede filtrar: quita el filtro y pasa a Todos", () => {
    expect(resolveFilter("ejemplo/borrado", OFFERED)).toEqual({ project: null, fixAddress: true });
  });

  it("se abre una dirección con otro proyecto que se puede filtrar: solo lo suyo", () => {
    expect(resolveFilter("ejemplo/recetas", OFFERED).project).toBe("ejemplo/recetas");
  });

  it("llega un resumen en el que el filtro ya no tiene ese proyecto: quita el filtro y pasa a Todos", () => {
    // El resumen nuevo ya no ofrece ejemplo/tienda: la dirección sigue diciéndolo.
    expect(resolveFilter("ejemplo/tienda", ["ejemplo/recetas"])).toEqual({
      project: null,
      fixAddress: true,
    });
    expect(resolveFilter("ejemplo/tienda", [])).toEqual({ project: null, fixAddress: true });
  });

  it("llega un resumen que aún lo tiene: sigue igual", () => {
    expect(resolveFilter("ejemplo/tienda", ["ejemplo/tienda"])).toEqual({
      project: "ejemplo/tienda",
      fixAddress: false,
    });
  });
});

describe("lo que no se puede filtrar no se elige", () => {
  it("un proyecto que no se ofrece no cambia la dirección", () => {
    expect(chooseFilter(null, "ejemplo/blog", OFFERED)).toEqual({ navigate: false });
    expect(chooseFilter("ejemplo/tienda", "ejemplo/blog", OFFERED)).toEqual({ navigate: false });
  });
});

describe("el filtro no distingue mayúsculas, como GitHub", () => {
  it("encuentra el proyecto y lo da como lo escribe la lista", () => {
    expect(resolveFilter("Ejemplo/TIENDA", OFFERED)).toEqual({
      project: "ejemplo/tienda",
      fixAddress: false,
    });
  });
});

describe("lo que ofrece el filtro", () => {
  const item = (repo: string): TocaItem => ({
    type: "parada",
    label: "Parada",
    repo,
    what: "x",
    reference: "T-01 · #1",
    shortReference: "T-01",
    url: `https://github.com/${repo}/issues/1`,
    since: "2026-12-30T10:00:00Z",
    command: null,
    note: "",
  });
  const repo = (name: string) => ({
    repo: name,
    readAt: "2026-12-30T12:00:00Z",
    error: null,
    notices: [],
  });

  it("cada proyecto con algo pendiente y su cuenta, en el orden de la lista", () => {
    const summary: Summary = {
      readAt: "2026-12-30T12:00:00Z",
      list: "ok",
      repos: [repo("ejemplo/a"), repo("ejemplo/b"), repo("ejemplo/c")],
      toca: [item("ejemplo/c"), item("ejemplo/a"), item("ejemplo/c")],
      projects: [],
    };
    expect(filterOptions(summary)).toEqual([
      { repo: "ejemplo/a", count: 1 },
      { repo: "ejemplo/c", count: 2 },
    ]);
  });

  it("sin nada pendiente solo queda «Todos»", () => {
    expect(
      filterOptions({
        readAt: null,
        list: "ok",
        repos: [repo("ejemplo/a")],
        toca: [],
        projects: [],
      }),
    ).toEqual([]);
  });
});
