import type { ProjectDecision, ProjectDetail } from "../shared/api.ts";
import { DocumentViewer, isOfProject } from "./document-viewer.tsx";
import type { DocumentControl } from "./use-document.ts";

/** «ADR 0002», with the number of four digits the files use. */
export const adrLabel = (decision: ProjectDecision) =>
  `ADR ${String(decision.number).padStart(4, "0")}`;

/** The day of a date of the ADR (they go as midnight UTC). */
const day = (date: string | null) => (date === null ? "—" : date.slice(0, 10));

/** The ADR, from the most recent to the oldest as the server gives them; choosing one reads it whole. */
export function DecisionsTab({
  detail,
  control,
}: {
  detail: ProjectDetail;
  control: DocumentControl;
}) {
  const { state, choose } = control;
  if (detail.decisions.length === 0) {
    return <p className="empty">Este proyecto no tiene decisiones (ADR).</p>;
  }
  const mine = isOfProject(control, detail.repo);
  return (
    <div className="docs">
      <ul className="doc-list adr-list" aria-label="Decisiones del proyecto">
        {detail.decisions.map((decision) => (
          <li key={decision.path}>
            <button
              type="button"
              aria-current={mine && state.path === decision.path ? "true" : undefined}
              onClick={() => choose(detail.repo, decision.path)}
            >
              <span className="adr-title">
                <span className="adr-number">{adrLabel(decision)}</span> {decision.title}
              </span>
              <span className="adr-meta">
                <span>{decision.type ?? "—"}</span>
                <span>{decision.decidedBy ?? "—"}</span>
                <time dateTime={decision.date ?? undefined}>{day(decision.date)}</time>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div className="doc-view">
        <DocumentViewer
          control={control}
          repo={detail.repo}
          hint="Elige una decisión para leerla."
        />
      </div>
    </div>
  );
}
