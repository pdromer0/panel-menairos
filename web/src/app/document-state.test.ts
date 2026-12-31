// One test per cell of hito-1.md «Estados de un documento» that is not «Se ignora», and one per «si…» of those
// cells. The cells that drop an answer let it arrive afterwards and check that what is seen does not change.
// A cell that says «Se ignora» is checked in the last block: the same object comes back.
import { describe, expect, it } from "vitest";
import type { DocumentView } from "../shared/api.ts";
import {
  type DocumentEvent,
  type DocumentState,
  documentTransition,
  initialDocumentState,
} from "./document-state.ts";

const REPO = "ejemplo/tienda";
const OTHER = "ejemplo/agenda";
const PATH = "docs/director/acuerdo.md";
const OTHER_PATH = "docs/decisiones/0001-node-y-postgres.md";

const documentOf = (path = PATH): DocumentView => ({
  path,
  title: "Un documento",
  markdown: "# Un documento",
  url: `https://github.com/${REPO}/blob/HEAD/${path}`,
});

function run(events: DocumentEvent[], from: DocumentState = initialDocumentState): DocumentState {
  return events.reduce(documentTransition, from);
}

/** The id of the request the state is waiting for. */
function idOf(state: DocumentState): number {
  if (state.request === null) {
    throw new Error("no hay petición");
  }
  return state.request.id;
}

const choose = (repo = REPO, path = PATH): DocumentEvent => ({ type: "choose", repo, path });
const summaryWith = (...repos: string[]): DocumentEvent => ({ type: "summary", repos });

// The four states, each one built by the transitions of the table.
const empty = () => initialDocumentState;
const loading = () => run([choose()]);
const withData = () => {
  const state = loading();
  return run([{ type: "data", id: idOf(state), document: documentOf() }], state);
};
const withError = () => {
  const state = loading();
  return run([{ type: "failed", id: idOf(state), reason: "GitHub no respondió" }], state);
};

describe("Vacía", () => {
  it("se elige el documento: lo pide y pasa a Cargando", () => {
    const state = run([choose()]);
    expect(state.phase).toBe("loading");
    expect(state.request).toEqual({ id: 1, repo: REPO, path: PATH });
    expect(state.document).toBeNull();
  });
});

describe("Cargando", () => {
  it("se elige otro: pide el nuevo, descarta el anterior y sigue en Cargando", () => {
    const first = loading();
    const second = run([choose(REPO, OTHER_PATH)], first);
    expect(second.phase).toBe("loading");
    expect(second.request).toEqual({ id: 2, repo: REPO, path: OTHER_PATH });
    // La respuesta del primero llega tarde, de cualquier clase: no cambia lo que se ve.
    expect(
      documentTransition(second, { type: "data", id: idOf(first), document: documentOf() }),
    ).toBe(second);
    expect(documentTransition(second, { type: "missing", id: idOf(first) })).toBe(second);
    expect(documentTransition(second, { type: "failed", id: idOf(first), reason: "x" })).toBe(
      second,
    );
  });

  it("se elige el mismo otra vez: es otra petición, con otro id", () => {
    const first = loading();
    const second = run([choose()], first);
    expect(idOf(second)).not.toBe(idOf(first));
    expect(
      documentTransition(second, { type: "data", id: idOf(first), document: documentOf() }),
    ).toBe(second);
  });

  it("llega el documento: lo muestra y pasa a Con datos", () => {
    const state = loading();
    const shown = run([{ type: "data", id: idOf(state), document: documentOf() }], state);
    expect(shown.phase).toBe("data");
    expect(shown.document).toEqual(documentOf());
    expect(shown.failure).toBeNull();
  });

  it("llega sin documento: dice que no está y pasa a Vacía", () => {
    const state = loading();
    const missing = run([{ type: "missing", id: idOf(state) }], state);
    expect(missing.phase).toBe("empty");
    expect(missing.missing).toBe(true);
    expect(missing.document).toBeNull();
    // Se sabe qué documento no está, para decirlo.
    expect(missing.path).toBe(PATH);
    expect(missing.repo).toBe(REPO);
  });

  it("falla la carga: muestra el motivo y pasa a Con error", () => {
    const state = loading();
    const failed = run([{ type: "failed", id: idOf(state), reason: "GitHub no respondió" }], state);
    expect(failed.phase).toBe("error");
    expect(failed.failure).toBe("GitHub no respondió");
    expect(failed.document).toBeNull();
  });

  describe("llega un resumen nuevo: descarta la respuesta pendiente", () => {
    it("si su proyecto ya no está en la lista, lo quita y pasa a Vacía", () => {
      const pending = loading();
      const state = run([summaryWith(OTHER)], pending);
      expect(state.phase).toBe("empty");
      expect(state.repo).toBeNull();
      expect(state.path).toBeNull();
      expect(state.request).toBeNull();
      // La respuesta descartada llega después: el documento sigue ausente.
      const later = documentTransition(state, {
        type: "data",
        id: idOf(pending),
        document: documentOf(),
      });
      expect(later).toBe(state);
      expect(later.document).toBeNull();
      expect(later.phase).toBe("empty");
    });

    it("sin ningún proyecto en el resumen, también lo quita", () => {
      expect(run([summaryWith()], loading()).phase).toBe("empty");
    });

    it("si está, lo pide de nuevo y sigue en Cargando", () => {
      const pending = loading();
      const state = run([summaryWith(OTHER, REPO)], pending);
      expect(state.phase).toBe("loading");
      expect(state.request).toEqual({ id: 2, repo: REPO, path: PATH });
      // La respuesta de la petición anterior llega después: no cambia lo que se ve.
      expect(
        documentTransition(state, { type: "data", id: idOf(pending), document: documentOf() }),
      ).toBe(state);
      expect(documentTransition(state, { type: "missing", id: idOf(pending) })).toBe(state);
      expect(documentTransition(state, { type: "failed", id: idOf(pending), reason: "x" })).toBe(
        state,
      );
    });

    it("el proyecto se reconoce sin distinguir mayúsculas", () => {
      expect(run([summaryWith("Ejemplo/TIENDA")], loading()).phase).toBe("loading");
    });
  });
});

describe("Con datos", () => {
  it("se elige un documento: lo pide y pasa a Cargando", () => {
    const state = run([choose(REPO, OTHER_PATH)], withData());
    expect(state.phase).toBe("loading");
    expect(state.document).toBeNull();
    expect(state.request?.path).toBe(OTHER_PATH);
  });

  it("llega un resumen nuevo, y su proyecto ya no está: lo quita y pasa a Vacía", () => {
    const state = run([summaryWith(OTHER)], withData());
    expect(state.phase).toBe("empty");
    expect(state.document).toBeNull();
    expect(state.repo).toBeNull();
  });

  it("llega un resumen nuevo, y su proyecto está: lo pide de nuevo y pasa a Cargando", () => {
    const state = run([summaryWith(REPO)], withData());
    expect(state.phase).toBe("loading");
    expect(state.document).toBeNull();
    expect(state.request).toEqual({ id: 2, repo: REPO, path: PATH });
  });
});

describe("Con error", () => {
  it("se elige un documento: lo pide y pasa a Cargando", () => {
    const state = run([choose(REPO, OTHER_PATH)], withError());
    expect(state.phase).toBe("loading");
    expect(state.failure).toBeNull();
    expect(state.request?.path).toBe(OTHER_PATH);
  });

  it("se pulsa «Reintentar»: lo pide de nuevo y pasa a Cargando", () => {
    const failed = withError();
    const state = run([{ type: "retry" }], failed);
    expect(state.phase).toBe("loading");
    expect(state.failure).toBeNull();
    expect(state.request).toEqual({ id: idOf(failed) + 1, repo: REPO, path: PATH });
  });

  it("llega un resumen nuevo, y su proyecto ya no está: lo quita y pasa a Vacía", () => {
    const state = run([summaryWith()], withError());
    expect(state.phase).toBe("empty");
    expect(state.failure).toBeNull();
    expect(state.repo).toBeNull();
  });

  it("llega un resumen nuevo, y su proyecto está: lo pide de nuevo y pasa a Cargando", () => {
    const state = run([summaryWith(REPO)], withError());
    expect(state.phase).toBe("loading");
    expect(state.failure).toBeNull();
    expect(state.request?.path).toBe(PATH);
  });
});

describe("las celdas «Se ignora» devuelven el mismo estado", () => {
  const answers: DocumentEvent[] = [
    { type: "data", id: 1, document: documentOf() },
    { type: "missing", id: 1 },
    { type: "failed", id: 1, reason: "x" },
    { type: "retry" },
    summaryWith(REPO),
  ];

  it.each(answers.map((event) => [event.type, event] as const))(
    "Vacía ignora «%s»",
    (_name, event) => {
      const state = empty();
      expect(documentTransition(state, event)).toBe(state);
    },
  );

  it("Vacía, tras «no está», ignora también el resumen nuevo", () => {
    const pending = loading();
    const missing = run([{ type: "missing", id: idOf(pending) }], pending);
    expect(documentTransition(missing, summaryWith(REPO))).toBe(missing);
    expect(documentTransition(missing, { type: "retry" })).toBe(missing);
  });

  it.each([
    ["data", { type: "data", id: 1, document: documentOf() }],
    ["missing", { type: "missing", id: 1 }],
    ["failed", { type: "failed", id: 1, reason: "x" }],
    ["retry", { type: "retry" }],
  ] as const)("Con datos ignora «%s»", (_name, event) => {
    const state = withData();
    expect(documentTransition(state, event)).toBe(state);
  });

  it("Cargando ignora «Reintentar», y una respuesta de otra petición", () => {
    const state = loading();
    expect(documentTransition(state, { type: "retry" })).toBe(state);
    expect(documentTransition(state, { type: "data", id: 99, document: documentOf() })).toBe(state);
  });

  it.each([
    ["data", { type: "data", id: 1, document: documentOf() }],
    ["missing", { type: "missing", id: 1 }],
    ["failed", { type: "failed", id: 1, reason: "x" }],
  ] as const)("Con error ignora «%s»", (_name, event) => {
    const state = withError();
    expect(documentTransition(state, event)).toBe(state);
  });

  it("los ids no se repiten aunque el documento se quite y se vuelva a pedir", () => {
    const first = loading();
    const forgotten = run([summaryWith()], first);
    const again = run([choose()], forgotten);
    expect(idOf(again)).toBeGreaterThan(idOf(first));
    // La respuesta de la primera, que nadie esperaba, no vale para la segunda.
    expect(
      documentTransition(again, { type: "data", id: idOf(first), document: documentOf() }),
    ).toBe(again);
  });
});
