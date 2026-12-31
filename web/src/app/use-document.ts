// Runs the machine of a document (`document-state.ts`): feeds it with the choices of the page and the new
// summaries, and runs the requests it asks for. A document that is shown is not kept when the detail of
// the project goes back to loading, so the machine lives above it, in `ProjectPanel`.
import { useCallback, useEffect, useReducer, useRef } from "react";
import type { Summary } from "../shared/api.ts";
import { documentTransition, initialDocumentState } from "./document-state.ts";
import { loadDocument } from "./load-document.ts";

export function useDocument(summary: Summary) {
  const [state, dispatch] = useReducer(documentTransition, initialDocumentState);
  const seen = useRef(summary);

  // A new summary arrives: the machine decides whether its document is asked for again or taken out.
  useEffect(() => {
    if (seen.current !== summary) {
      seen.current = summary;
      dispatch({ type: "summary", repos: summary.projects.map((project) => project.repo) });
    }
  }, [summary]);

  const request = state.request;
  useEffect(() => {
    if (request === null) {
      return;
    }
    const controller = new AbortController();
    loadDocument(request.repo, request.path, request.id, controller.signal).then((event) => {
      if (!controller.signal.aborted) {
        dispatch(event);
      }
    });
    return () => controller.abort();
  }, [request]);

  const choose = useCallback(
    (repo: string, path: string) => dispatch({ type: "choose", repo, path }),
    [],
  );
  const retry = useCallback(() => dispatch({ type: "retry" }), []);
  return { state, choose, retry };
}

/** What `useDocument` gives: the state of the document and the two things that can be done to it. */
export type DocumentControl = ReturnType<typeof useDocument>;
