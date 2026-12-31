// hito-1.md «Estados del detalle de un proyecto»: cada celda de la tabla, una por una.
import { describe, expect, it } from "vitest";
import {
  type DetailEvent,
  type DetailPhase,
  type DetailState,
  detailTransition,
  initialDetailState,
} from "./project-state.ts";
import { detailOf } from "./testing/projects.ts";

const REPO = "ejemplo/tienda";
const OTHER = "ejemplo/recetas";
const WITH_MILESTONE = detailOf(REPO);
const WITHOUT_MILESTONE = detailOf(REPO, { milestone: null });
const ID = 3;
const request = { id: ID, repo: REPO };

const STATES: Record<DetailPhase, DetailState> = {
  empty: { ...initialDetailState, lastId: ID },
  loading: { phase: "loading", detail: null, failure: null, request, lastId: ID },
  data: { phase: "data", detail: WITH_MILESTONE, failure: null, request, lastId: ID },
  error: { phase: "error", detail: null, failure: "GitHub no responde", request, lastId: ID },
};

const EVENTS = {
  choose: { type: "choose", repo: OTHER },
  data: { type: "data", id: ID, detail: WITH_MILESTONE },
  noMilestone: { type: "no-milestone", id: ID, detail: WITHOUT_MILESTONE },
  failed: { type: "failed", id: ID, reason: "Falla la carga" },
  retry: { type: "retry" },
  summary: { type: "summary", repo: OTHER },
  summaryWithout: { type: "summary", repo: null },
} satisfies Record<string, DetailEvent>;

const next = (phase: DetailPhase, event: DetailEvent) => detailTransition(STATES[phase], event);

/** The state after asking for `repo`: the id is the next one and what was there is gone. */
const asking = (repo: string): DetailState => ({
  phase: "loading",
  detail: null,
  failure: null,
  request: { id: ID + 1, repo },
  lastId: ID + 1,
});

describe("Vacía", () => {
  it("se elige el proyecto: lo pide y pasa a Cargando", () => {
    expect(next("empty", EVENTS.choose)).toEqual(asking(OTHER));
  });

  it.each([
    ["llegan los datos", EVENTS.data],
    ["llega sin hito en curso", EVENTS.noMilestone],
    ["falla la carga", EVENTS.failed],
    ["se pulsa «Reintentar»", EVENTS.retry],
  ])("%s: se ignora y sigue en Vacía", (_name, event) => {
    expect(next("empty", event)).toBe(STATES.empty);
  });

  it("llega un resumen nuevo con proyectos: pide el del elegido y pasa a Cargando", () => {
    expect(next("empty", EVENTS.summary)).toEqual(asking(OTHER));
  });

  it("llega un resumen nuevo sin proyectos: sigue en Vacía", () => {
    expect(next("empty", EVENTS.summaryWithout)).toBe(STATES.empty);
  });
});

describe("Cargando", () => {
  it("se elige el proyecto: pide el del nuevo, descarta el anterior y sigue en Cargando", () => {
    const state = next("loading", EVENTS.choose);
    expect(state).toEqual(asking(OTHER));
    // Descarta el anterior: la respuesta a la petición vieja ya no vale.
    expect(detailTransition(state, EVENTS.data)).toBe(state);
  });

  it("llegan los datos: muestra el detalle y pasa a Con datos", () => {
    expect(next("loading", EVENTS.data)).toEqual({
      ...STATES.loading,
      phase: "data",
      detail: WITH_MILESTONE,
    });
  });

  it("llega sin hito en curso: lo dice (el detalle no tiene hito) y pasa a Con datos", () => {
    const state = next("loading", EVENTS.noMilestone);
    expect(state.phase).toBe("data");
    expect(state.detail).toBe(WITHOUT_MILESTONE);
    expect(state.detail?.milestone).toBeNull();
  });

  it("falla la carga: guarda el motivo y pasa a Con error", () => {
    expect(next("loading", EVENTS.failed)).toEqual({
      ...STATES.loading,
      phase: "error",
      failure: "Falla la carga",
    });
  });

  it("se pulsa «Reintentar»: se ignora y sigue en Cargando", () => {
    expect(next("loading", EVENTS.retry)).toBe(STATES.loading);
  });

  it("llega un resumen nuevo: descarta la respuesta anterior y pide el del elegido", () => {
    const state = next("loading", EVENTS.summary);
    expect(state).toEqual(asking(OTHER));
    expect(detailTransition(state, EVENTS.data)).toBe(state);
    expect(detailTransition(state, EVENTS.failed)).toBe(state);
  });

  it("llega un resumen nuevo sin proyectos: pasa a Vacía y descarta lo pendiente", () => {
    const state = next("loading", EVENTS.summaryWithout);
    expect(state.phase).toBe("empty");
    expect(state.request).toBeNull();
    expect(detailTransition(state, EVENTS.data)).toBe(state);
  });

  it("la respuesta a otra petición no es la de ésta: se ignora", () => {
    for (const event of [
      { ...EVENTS.data, id: ID - 1 },
      { ...EVENTS.noMilestone, id: ID + 1 },
      { ...EVENTS.failed, id: ID - 1 },
    ]) {
      expect(next("loading", event)).toBe(STATES.loading);
    }
  });
});

describe("Con datos", () => {
  it("se elige el proyecto: pide el detalle y pasa a Cargando", () => {
    expect(next("data", EVENTS.choose)).toEqual(asking(OTHER));
  });

  it.each([
    ["llegan los datos", EVENTS.data],
    ["llega sin hito en curso", EVENTS.noMilestone],
    ["falla la carga", EVENTS.failed],
    ["se pulsa «Reintentar»", EVENTS.retry],
  ])("%s: se ignora y sigue en Con datos", (_name, event) => {
    expect(next("data", event)).toBe(STATES.data);
  });

  it("llega un resumen nuevo: pide el del elegido y pasa a Cargando", () => {
    expect(next("data", EVENTS.summary)).toEqual(asking(OTHER));
  });

  it("llega un resumen nuevo sin proyectos: pasa a Vacía", () => {
    const state = next("data", EVENTS.summaryWithout);
    expect(state).toEqual({ ...initialDetailState, lastId: ID });
  });
});

describe("Con error", () => {
  it("se elige el proyecto: pide el detalle y pasa a Cargando", () => {
    expect(next("error", EVENTS.choose)).toEqual(asking(OTHER));
  });

  it.each([
    ["llegan los datos", EVENTS.data],
    ["llega sin hito en curso", EVENTS.noMilestone],
    ["falla la carga", EVENTS.failed],
  ])("%s: se ignora y sigue en Con error", (_name, event) => {
    expect(next("error", event)).toBe(STATES.error);
  });

  it("se pulsa «Reintentar»: pide el detalle del mismo proyecto y pasa a Cargando", () => {
    expect(next("error", EVENTS.retry)).toEqual(asking(REPO));
  });

  it("llega un resumen nuevo: pide el del elegido y pasa a Cargando", () => {
    expect(next("error", EVENTS.summary)).toEqual(asking(OTHER));
  });

  it("llega un resumen nuevo sin proyectos: pasa a Vacía", () => {
    expect(next("error", EVENTS.summaryWithout).phase).toBe("empty");
  });
});

describe("las peticiones", () => {
  it("cada una lleva un número nuevo, también después de pasar por Vacía", () => {
    let state = initialDetailState;
    const ids: number[] = [];
    for (const event of [
      EVENTS.choose,
      EVENTS.summary,
      EVENTS.summaryWithout,
      EVENTS.choose,
    ] as DetailEvent[]) {
      state = detailTransition(state, event);
      if (state.request !== null) {
        ids.push(state.request.id);
      }
    }
    expect(ids).toEqual([1, 2, 3]);
  });
});
