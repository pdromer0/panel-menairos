import { useEffect } from "react";
import type { ProjectDetail } from "../shared/api.ts";
import { DocumentViewer, isOfProject } from "./document-viewer.tsx";
import type { DocumentControl } from "./use-document.ts";

/**
 * The documents of the director that exist, in the order of the table, and the one that is open: the next
 * step, or the first that exists (hito-1.md «Documentos, especificación y decisiones»).
 */
export function DocumentsTab({
  detail,
  control,
}: {
  detail: ProjectDetail;
  control: DocumentControl;
}) {
  const { state, choose } = control;
  const next = detail.documents.find((document) => document.kind === "siguiente");
  const opening = (next ?? detail.documents[0])?.path ?? null;
  const mine = isOfProject(control, detail.repo);

  // Nothing of this project has been chosen yet: its next step (or its first document) opens by itself.
  // Once chosen, also when it turns out not to be there, it is not chosen again.
  useEffect(() => {
    if (!mine && opening !== null) {
      choose(detail.repo, opening);
    }
  }, [mine, opening, detail.repo, choose]);

  if (!detail.director) {
    return <p className="empty">Este proyecto no tiene director.</p>;
  }
  if (detail.documents.length === 0) {
    return <p className="empty">La rama director aún no tiene documentos que enseñar.</p>;
  }
  return (
    <div className="docs">
      <ul className="doc-list" aria-label="Documentos del director">
        {detail.documents.map((document) => (
          <li key={document.path}>
            <button
              type="button"
              aria-current={mine && state.path === document.path ? "true" : undefined}
              onClick={() => choose(detail.repo, document.path)}
            >
              {document.title}
            </button>
          </li>
        ))}
      </ul>
      <div className="doc-view">
        <DocumentViewer control={control} repo={detail.repo} hint="Elige un documento." />
      </div>
    </div>
  );
}
