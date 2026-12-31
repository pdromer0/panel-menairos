// The screen as a state machine: hito-1.md «Estados de la pantalla», one function, no effects. A
// transition that asks for the data says so in `request`; whoever runs the machine does the fetch
// and sends back what came of it.
import type { ListState, Summary } from "../shared/api.ts";

export type Phase = "empty" | "loading" | "data" | "reloading" | "error";

/** A list state that is not `ok`: the page explains how to create the list. */
export type MissingList = Exclude<ListState, "ok">;

export interface PanelRequest {
  /** Changes with every request, so an effect can tell a new one from the same one. */
  id: number;
  /** `true`: `?recargar=1`, without the server cache. */
  reload: boolean;
}

export interface PanelState {
  phase: Phase;
  /** What is shown: the last good read. Only in `data` and `reloading`. */
  summary: Summary | null;
  /** Why the list is empty. `null` before the first answer, and outside `empty`. */
  list: MissingList | null;
  /** In `error`, the reason. In `data`, the warning of a reload that failed. */
  failure: string | null;
  /** The last request the machine made; `null` before the first. */
  request: PanelRequest | null;
}

export type PanelEvent =
  /** The page is opened. */
  | { type: "open" }
  /** «Recargar» (or «Reintentar») is pressed. */
  | { type: "reload" }
  /** The data arrive, with repos in the list. */
  | { type: "data"; summary: Summary }
  /** The data arrive, without repos in the list. */
  | { type: "no-repos"; list: MissingList }
  /** The load fails. */
  | { type: "failed"; detail: string };

export const initialState: PanelState = {
  phase: "empty",
  summary: null,
  list: null,
  failure: null,
  request: null,
};

function asking(state: PanelState, reload: boolean): PanelRequest {
  return { id: (state.request?.id ?? 0) + 1, reload };
}

/** The next state. A cell of the table that says «Se ignora» returns the same object. */
export function transition(state: PanelState, event: PanelEvent): PanelState {
  switch (state.phase) {
    case "empty":
    case "error":
      if (event.type === "open" || event.type === "reload") {
        return {
          phase: "loading",
          summary: null,
          list: null,
          failure: null,
          request: asking(state, event.type === "reload"),
        };
      }
      return state;
    case "loading":
      return loaded(state, event, "error");
    case "data":
      if (event.type === "open") {
        return {
          ...state,
          phase: "loading",
          summary: null,
          failure: null,
          request: asking(state, false),
        };
      }
      if (event.type === "reload") {
        return { ...state, phase: "reloading", failure: null, request: asking(state, true) };
      }
      return state;
    case "reloading":
      return loaded(state, event, "data");
  }
}

/** `loading` and `reloading` differ only in what a failure leaves on screen. */
function loaded(state: PanelState, event: PanelEvent, onFailure: "error" | "data"): PanelState {
  switch (event.type) {
    case "data":
      return { ...state, phase: "data", summary: event.summary, list: null, failure: null };
    case "no-repos":
      return { ...state, phase: "empty", summary: null, list: event.list, failure: null };
    case "failed":
      return onFailure === "error"
        ? { ...state, phase: "error", summary: null, failure: event.detail }
        : { ...state, phase: "data", failure: event.detail };
    default:
      return state;
  }
}
