// A document of a project as a state machine: hito-1.md «Estados de un documento», one function, no
// effects. A transition that asks for the document says so in `request`; whoever runs the machine does the
// fetch and sends back what came of it. A response carries the id of the request it answers: an answer to
// another request is not an answer to this one and is ignored. The Documentos tab and the Decisiones tab
// each have their own machine.
import type { DocumentView } from "../shared/api.ts";

export type DocumentPhase = "empty" | "loading" | "data" | "error";

export interface DocumentRequest {
  /** Changes with every request, so an effect can tell a new one from the same one. */
  id: number;
  /** `owner/repo`. */
  repo: string;
  /** The route, as `/api/proyectos/REPO/documento` admits it. */
  path: string;
}

export interface DocumentState {
  phase: DocumentPhase;
  /** The project and the route of the document last chosen; `null` before any, or once the project is gone. */
  repo: string | null;
  path: string | null;
  /** What is shown: only in `data`. */
  document: DocumentView | null;
  /** In `error`, the reason. */
  failure: string | null;
  /** In `empty`: the document that was chosen is not there. */
  missing: boolean;
  /** The last request the machine made and has not given up; `null` in `empty`. */
  request: DocumentRequest | null;
  /** The id of the last request made, so ids never repeat. */
  lastId: number;
}

export type DocumentEvent =
  /** A document is chosen. */
  | { type: "choose"; repo: string; path: string }
  /** The document arrives. */
  | { type: "data"; id: number; document: DocumentView }
  /** The server says it is not there. */
  | { type: "missing"; id: number }
  /** The load fails. */
  | { type: "failed"; id: number; reason: string }
  /** «Reintentar» is pressed. */
  | { type: "retry" }
  /** A new summary arrives; `repos` are the projects in it. */
  | { type: "summary"; repos: string[] };

export const initialDocumentState: DocumentState = {
  phase: "empty",
  repo: null,
  path: null,
  document: null,
  failure: null,
  missing: false,
  request: null,
  lastId: 0,
};

/** Asks for a document: a new request, so whatever is pending is dropped. */
function asking(state: DocumentState, repo: string, path: string): DocumentState {
  const id = state.lastId + 1;
  return {
    phase: "loading",
    repo,
    path,
    document: null,
    failure: null,
    missing: false,
    request: { id, repo, path },
    lastId: id,
  };
}

/** Nothing chosen and nothing to show: any pending request is dropped. */
function forgotten(state: DocumentState): DocumentState {
  return { ...initialDocumentState, lastId: state.lastId };
}

/** The next state. A cell of the table that says «Se ignora» returns the same object. */
export function documentTransition(state: DocumentState, event: DocumentEvent): DocumentState {
  // «Se elige el documento» acts the same in all four states.
  if (event.type === "choose") {
    return asking(state, event.repo, event.path);
  }
  if (state.phase === "empty") {
    // Vacía ignores everything else, also a new summary.
    return state;
  }
  if (event.type === "summary") {
    // Cargando, Con datos and Con error: if the project of the document is no longer in the list, the
    // document is taken out; if it is, it is asked for again.
    const repo = state.repo;
    const present =
      repo !== null && event.repos.some((one) => one.toLowerCase() === repo.toLowerCase());
    return present && state.path !== null ? asking(state, repo, state.path) : forgotten(state);
  }
  switch (state.phase) {
    case "data":
      return state;
    case "loading":
      if (event.type === "retry" || event.id !== state.request?.id) {
        return state;
      }
      if (event.type === "missing") {
        return { ...state, phase: "empty", missing: true, request: null };
      }
      if (event.type === "failed") {
        return { ...state, phase: "error", failure: event.reason, request: state.request };
      }
      return { ...state, phase: "data", document: event.document, failure: null };
    case "error":
      return event.type === "retry" && state.repo !== null && state.path !== null
        ? asking(state, state.repo, state.path)
        : state;
  }
}
