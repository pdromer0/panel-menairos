// The detail of a project as a state machine: hito-1.md «Estados del detalle de un proyecto», one
// function, no effects. A transition that asks for the detail says so in `request`; whoever runs the
// machine does the fetch and sends back what came of it. A response carries the id of the request it
// answers: an answer to another request is not an answer to this one and is ignored.
import type { ProjectDetail } from "../shared/api.ts";

export type DetailPhase = "empty" | "loading" | "data" | "error";

export interface DetailRequest {
  /** Changes with every request, so an effect can tell a new one from the same one. */
  id: number;
  /** `owner/repo`. */
  repo: string;
}

export interface DetailState {
  phase: DetailPhase;
  /** What is shown: only in `data`. Its `milestone` is `null` for a project without a hito in progress. */
  detail: ProjectDetail | null;
  /** In `error`, the reason. */
  failure: string | null;
  /** The last request the machine made and has not given up; `null` in `empty`. */
  request: DetailRequest | null;
  /** The id of the last request made, so ids never repeat. */
  lastId: number;
}

export type DetailEvent =
  /** A project is chosen. */
  | { type: "choose"; repo: string }
  /** The detail arrives, with a hito in progress. */
  | { type: "data"; id: number; detail: ProjectDetail }
  /** The detail arrives, without a hito in progress. */
  | { type: "no-milestone"; id: number; detail: ProjectDetail }
  /** The load fails. */
  | { type: "failed"; id: number; reason: string }
  /** «Reintentar» is pressed. */
  | { type: "retry" }
  /** A new summary arrives; `repo` is the chosen project in it, `null` if it has no projects. */
  | { type: "summary"; repo: string | null };

export const initialDetailState: DetailState = {
  phase: "empty",
  detail: null,
  failure: null,
  request: null,
  lastId: 0,
};

/** Asks for the detail of `repo`: a new request, so whatever is pending is dropped. */
function asking(state: DetailState, repo: string): DetailState {
  const id = state.lastId + 1;
  return { phase: "loading", detail: null, failure: null, request: { id, repo }, lastId: id };
}

/** Nothing to show: any pending request is dropped. */
function empty(state: DetailState): DetailState {
  return { ...initialDetailState, lastId: state.lastId };
}

/** The next state. A cell of the table that says «Se ignora» returns the same object. */
export function detailTransition(state: DetailState, event: DetailEvent): DetailState {
  // «Se elige el proyecto» and «Llega un resumen nuevo» act the same in all four states: a new request
  // (which drops whatever was pending or shown), or, with no projects left, back to `empty`.
  if (event.type === "choose") {
    return asking(state, event.repo);
  }
  if (event.type === "summary") {
    return event.repo === null
      ? state.phase === "empty"
        ? state
        : empty(state)
      : asking(state, event.repo);
  }
  switch (state.phase) {
    case "empty":
    case "data":
      return state;
    case "loading":
      if (event.type === "retry" || event.id !== state.request?.id) {
        return state;
      }
      if (event.type === "failed") {
        return { ...state, phase: "error", detail: null, failure: event.reason };
      }
      return { ...state, phase: "data", detail: event.detail, failure: null };
    case "error":
      return event.type === "retry" && state.request !== null
        ? asking(state, state.request.repo)
        : state;
  }
}
