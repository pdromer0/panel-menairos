import { Markdown } from "./markdown.tsx";
import type { DocumentControl } from "./use-document.ts";

/** Whether the document of the machine is one of `repo`: the machine is above the project that is shown. */
export function isOfProject(control: DocumentControl, repo: string): boolean {
  const { state } = control;
  return state.repo !== null && state.repo.toLowerCase() === repo.toLowerCase();
}

/**
 * The document of the machine, by its phase (hito-1.md «Estados de un documento»): loading, the document
 * formatted with its «Ver en GitHub», the reason with «Reintentar», or, when nothing is chosen, `hint`.
 */
export function DocumentViewer({
  control,
  repo,
  hint,
}: {
  control: DocumentControl;
  repo: string;
  hint: string;
}) {
  const { state, retry } = control;
  if (!isOfProject(control, repo) || (state.phase === "empty" && !state.missing)) {
    return <p className="empty">{hint}</p>;
  }
  if (state.phase === "empty") {
    return (
      <p className="empty" role="status">
        El documento {state.path} ya no está en el proyecto.
      </p>
    );
  }
  if (state.phase === "loading") {
    return (
      <p className="status" role="status">
        Cargando…
      </p>
    );
  }
  if (state.phase === "error") {
    return (
      <div className="error" role="alert">
        <p>{state.failure}</p>
        <button type="button" onClick={retry}>
          Reintentar
        </button>
      </div>
    );
  }
  if (state.document === null) {
    return null;
  }
  return (
    <article className="doc" aria-label={state.document.title}>
      <p className="doc-link">
        <a className="ref" href={state.document.url} target="_blank" rel="noopener noreferrer">
          Ver en GitHub
        </a>
      </p>
      <Markdown source={state.document.markdown} />
    </article>
  );
}
