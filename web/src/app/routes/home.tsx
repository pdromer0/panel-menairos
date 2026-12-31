import { usePanel } from "../panel-context.tsx";
import { ProjectList } from "../project-list.tsx";
import { TocaSection } from "../toca-section.tsx";

/** `/`: everything. What is waiting for Pedro (T-03) comes first; the projects, with T-04. */
export default function Home() {
  const summary = usePanel().state.summary;
  if (summary === null) {
    return null;
  }
  return (
    <>
      <TocaSection summary={summary} />
      <section className="wrap proy">
        <ProjectList summary={summary} current={null} />
      </section>
    </>
  );
}
