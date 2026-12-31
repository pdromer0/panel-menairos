import { usePanel } from "../panel-context.tsx";
import { ProjectList } from "../project-list.tsx";

function headline(read: number): string {
  if (read === 0) {
    return "Ningún proyecto leído";
  }
  return read === 1 ? "1 proyecto leído" : `${read} proyectos leídos`;
}

/** `/`: everything. What is waiting for Pedro comes with T-03; the projects, with T-04. */
export default function Home() {
  const summary = usePanel().state.summary;
  if (summary === null) {
    return null;
  }
  const read = summary.repos.filter((status) => status.error === null).length;
  return (
    <>
      <section className="wrap reading" aria-labelledby="headline-title">
        <h2 id="headline-title">{headline(read)}</h2>
      </section>
      <section className="wrap proy">
        <ProjectList summary={summary} current={null} />
      </section>
    </>
  );
}
