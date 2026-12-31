import { usePanel } from "../panel-context.tsx";
import { ProjectList } from "../project-list.tsx";
import { chooseProject } from "../project-order.ts";
import { ProjectPanel } from "../project-panel.tsx";
import { TocaSection } from "../toca-section.tsx";

/**
 * `/`: everything. What waits for Pedro first; below, the projects and the detail of the chosen one,
 * which without a project in the address is the first of the column (hito-1.md «Proyectos»).
 */
export default function Home() {
  const summary = usePanel().state.summary;
  if (summary === null) {
    return null;
  }
  const chosen = chooseProject(summary, null);
  return (
    <>
      <TocaSection summary={summary} />
      <section className="wrap proy">
        <ProjectList summary={summary} current={chosen} />
        <ProjectPanel summary={summary} chosen={chosen} tab="tareas" onAddress={false} />
      </section>
    </>
  );
}
