// hito-1.md «Estados de la pantalla»: un test por cada celda que no es «Se ignora», y una tabla
// con las que sí lo son (el estado no cambia ni pide nada).
import { describe, expect, it } from "vitest";
import type { Summary } from "../shared/api.ts";
import {
  initialState,
  type PanelEvent,
  type PanelState,
  type Phase,
  transition,
} from "./panel-state.ts";
import { projectOf } from "./testing/projects.ts";

const FIRST: Summary = {
  readAt: "2026-12-30T12:00:00Z",
  list: "ok",
  repos: [{ repo: "ejemplo/tienda", readAt: "2026-12-30T12:00:00Z", error: null, notices: [] }],
  toca: [],
  projects: [projectOf("ejemplo/tienda")],
};
const SECOND: Summary = {
  readAt: "2026-12-30T12:05:00Z",
  list: "ok",
  repos: [
    { repo: "ejemplo/tienda", readAt: "2026-12-30T12:05:00Z", error: null, notices: [] },
    { repo: "ejemplo/recetas", readAt: "2026-12-30T12:05:00Z", error: null, notices: [] },
  ],
  toca: [],
  projects: [projectOf("ejemplo/tienda"), projectOf("ejemplo/recetas")],
};

const request = (id: number, reload: boolean) => ({ id, reload });

/** One state per row of the table, with a request already made when the row needs one. */
const states: Record<Phase, PanelState> = {
  empty: {
    phase: "empty",
    summary: null,
    list: "missing",
    failure: null,
    request: request(1, false),
  },
  loading: {
    phase: "loading",
    summary: null,
    list: null,
    failure: null,
    request: request(1, false),
  },
  data: { phase: "data", summary: FIRST, list: null, failure: null, request: request(1, false) },
  reloading: {
    phase: "reloading",
    summary: FIRST,
    list: null,
    failure: null,
    request: request(2, true),
  },
  error: {
    phase: "error",
    summary: null,
    list: null,
    failure: "Sin red",
    request: request(1, false),
  },
};

const open: PanelEvent = { type: "open" };
const reload: PanelEvent = { type: "reload" };
const data: PanelEvent = { type: "data", summary: SECOND };
const noRepos: PanelEvent = { type: "no-repos", list: "empty" };
const failed: PanelEvent = { type: "failed", detail: "El panel no responde" };

describe("la pantalla arranca en Vacía, sin pedir nada", () => {
  it("estado inicial", () => {
    expect(initialState).toEqual({
      phase: "empty",
      summary: null,
      list: null,
      failure: null,
      request: null,
    });
  });
});

describe("Vacía", () => {
  it("se abre la página: pide los datos y pasa a Cargando", () => {
    expect(transition(initialState, open)).toEqual({
      phase: "loading",
      summary: null,
      list: null,
      failure: null,
      request: request(1, false),
    });
  });

  it("se pulsa «Recargar»: pide los datos y pasa a Cargando", () => {
    expect(transition(states.empty, reload)).toEqual({
      phase: "loading",
      summary: null,
      list: null,
      failure: null,
      request: request(2, true),
    });
  });
});

describe("Cargando", () => {
  it("llegan los datos: muestra lo que le toca y los proyectos, y pasa a Con datos", () => {
    const next = transition(states.loading, data);
    expect(next.phase).toBe("data");
    expect(next.summary).toBe(SECOND);
    expect(next.failure).toBeNull();
  });

  it("llega sin repos en la lista: muestra cómo crear la lista y pasa a Vacía", () => {
    const next = transition(states.loading, noRepos);
    expect(next.phase).toBe("empty");
    expect(next.list).toBe("empty");
    expect(next.summary).toBeNull();
  });

  it("llega sin repos porque falta el fichero: lo recuerda para explicarlo", () => {
    const next = transition(states.loading, { type: "no-repos", list: "missing" });
    expect(next).toMatchObject({ phase: "empty", list: "missing" });
  });

  it("falla la carga: muestra el motivo y «Reintentar», y pasa a Con error", () => {
    const next = transition(states.loading, failed);
    expect(next).toMatchObject({
      phase: "error",
      summary: null,
      failure: "El panel no responde",
    });
  });
});

describe("Con datos", () => {
  it("se abre la página: pide los datos y pasa a Cargando", () => {
    expect(transition(states.data, open)).toEqual({
      phase: "loading",
      summary: null,
      list: null,
      failure: null,
      request: request(2, false),
    });
  });

  it("se pulsa «Recargar»: mantiene lo que se ve, marca «Recargando…» y pide sin caché", () => {
    expect(transition(states.data, reload)).toEqual({
      phase: "reloading",
      summary: FIRST,
      list: null,
      failure: null,
      request: request(2, true),
    });
  });

  it("un aviso de un fallo anterior no sobrevive a otra petición", () => {
    const withWarning = { ...states.data, failure: "No se pudo recargar" };
    expect(transition(withWarning, reload).failure).toBeNull();
    expect(transition(withWarning, open).failure).toBeNull();
  });
});

describe("Recargando", () => {
  it("llegan los datos: sustituye lo que se ve y pasa a Con datos", () => {
    const next = transition(states.reloading, data);
    expect(next).toMatchObject({ phase: "data", summary: SECOND, failure: null });
  });

  it("llega sin repos en la lista: muestra cómo crear la lista y pasa a Vacía", () => {
    const next = transition(states.reloading, noRepos);
    expect(next).toMatchObject({ phase: "empty", summary: null, list: "empty" });
  });

  it("falla la carga: mantiene lo que se ve, avisa del fallo y pasa a Con datos", () => {
    const next = transition(states.reloading, failed);
    expect(next).toMatchObject({
      phase: "data",
      summary: FIRST,
      failure: "El panel no responde",
    });
  });
});

describe("Con error", () => {
  it("se abre la página: pide los datos y pasa a Cargando", () => {
    expect(transition(states.error, open)).toEqual({
      phase: "loading",
      summary: null,
      list: null,
      failure: null,
      request: request(2, false),
    });
  });

  it("se pulsa «Recargar» (o «Reintentar»): pide los datos y pasa a Cargando", () => {
    expect(transition(states.error, reload)).toEqual({
      phase: "loading",
      summary: null,
      list: null,
      failure: null,
      request: request(2, true),
    });
  });
});

describe("las celdas «Se ignora»", () => {
  // Las celdas que no cambian nada, de la tabla de hito-1.md, fila por fila.
  const ignored: [Phase, string, PanelEvent][] = [
    ["empty", "llegan los datos", data],
    ["empty", "llega sin repos", noRepos],
    ["empty", "falla la carga", failed],
    ["loading", "se abre la página", open],
    ["loading", "se pulsa «Recargar»", reload],
    ["data", "llegan los datos", data],
    ["data", "llega sin repos", noRepos],
    ["data", "falla la carga", failed],
    ["reloading", "se abre la página", open],
    ["reloading", "se pulsa «Recargar»", reload],
    ["error", "llegan los datos", data],
    ["error", "llega sin repos", noRepos],
    ["error", "falla la carga", failed],
  ];

  it.each(ignored)("%s, si %s: sigue igual y no pide nada", (phase, _event, event) => {
    const before = states[phase];
    const after = transition(before, event);
    expect(after).toBe(before);
    expect(after.request).toBe(before.request);
  });
});

describe("el camino completo", () => {
  it("abrir, recargar, fallar y volver a cargar", () => {
    let state = transition(initialState, open);
    state = transition(state, { type: "data", summary: FIRST });
    state = transition(state, reload);
    expect(state.phase).toBe("reloading");
    state = transition(state, failed);
    expect(state).toMatchObject({ phase: "data", summary: FIRST, failure: failed.detail });
    state = transition(state, reload);
    state = transition(state, data);
    expect(state).toMatchObject({ phase: "data", summary: SECOND, failure: null });
    expect(state.request?.id).toBe(3);
  });
});
