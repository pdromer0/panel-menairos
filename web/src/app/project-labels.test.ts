import { describe, expect, it } from "vitest";
import { TASK_STATES, type TaskState } from "../shared/api.ts";
import {
  barLabel,
  closedLabel,
  doneLabel,
  milestoneLabel,
  sessionsLabel,
  stateClass,
  tocaCountLabel,
} from "./project-labels.ts";

describe("el hito", () => {
  it("«Hito N · título», «Hito N.1 · Corrección» o «Sin hito en curso»", () => {
    expect(milestoneLabel({ number: 2, title: "Pagos", correction: false })).toBe("Hito 2 · Pagos");
    expect(milestoneLabel({ number: 1, title: "Corrección", correction: true })).toBe(
      "Hito 1.1 · Corrección",
    );
    expect(milestoneLabel(null)).toBe("Sin hito en curso");
  });

  it("un hito cerrado", () => {
    expect(closedLabel(3, "Catálogo")).toBe("Hito 3 · Catálogo");
  });

  it("el hito 0 se escribe con su 0 (no se pierde como un valor falso)", () => {
    expect(milestoneLabel({ number: 0, title: "Cimientos", correction: false })).toBe(
      "Hito 0 · Cimientos",
    );
    expect(milestoneLabel({ number: 0, title: "Corrección", correction: true })).toBe(
      "Hito 0.1 · Corrección",
    );
    expect(closedLabel(0, "Cimientos")).toBe("Hito 0 · Cimientos");
  });
});

describe("las cuentas", () => {
  it("tareas hechas de las totales", () => {
    expect(doneLabel(3, 6)).toBe("3 de 6 tareas hechas");
    expect(doneLabel(0, 0)).toBe("0 de 0 tareas hechas");
  });

  it("sesiones gastadas frente al límite; sin límite, solo las gastadas; sin sesiones, nada", () => {
    expect(sessionsLabel({ spent: 6, limit: 20 })).toBe("Sesiones 6 / 20");
    expect(sessionsLabel({ spent: 0, limit: 20 })).toBe("Sesiones 0 / 20");
    expect(sessionsLabel({ spent: 6, limit: null })).toBe("Sesiones 6");
    expect(sessionsLabel(null)).toBeNull();
  });

  it("lo que le toca a Pedro", () => {
    expect(tocaCountLabel(1)).toBe("1 para ti");
    expect(tocaCountLabel(12)).toBe("12 para ti");
  });
});

describe("la barra", () => {
  it("dice cuántas tareas hay y cuántas en cada estado, en el orden de 3.2.1", () => {
    expect(
      barLabel([
        "pendiente",
        "hecha",
        "esperando a Pedro",
        "hecha",
        "esperando a Pedro",
        "en curso",
      ]),
    ).toBe("6 tareas: 1 pendiente, 1 en curso, 2 esperando a Pedro, 2 hecha");
  });

  it("una tarea, en singular; ninguna, «Sin tareas»", () => {
    expect(barLabel(["hecha"])).toBe("1 tarea: 1 hecha");
    expect(barLabel([])).toBe("Sin tareas");
  });

  it("cada estado tiene su pintura: hecha, esperando a Pedro, pendiente y el resto", () => {
    const classes = Object.fromEntries(TASK_STATES.map((state) => [state, stateClass(state)]));
    expect(classes).toEqual({
      pendiente: "pend",
      "en curso": "cur",
      "en revisión": "cur",
      "esperando a Pedro": "esp",
      "local pendiente": "cur",
      hecha: "hecha",
    } satisfies Record<TaskState, string>);
  });
});
