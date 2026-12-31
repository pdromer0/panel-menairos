import { Link, type LoaderFunctionArgs, redirect, useParams } from "react-router";
import { usePanel } from "../panel-context.tsx";
import { ProjectList } from "../project-list.tsx";
import { isTab, projectPath, TABS } from "../tabs.ts";

/** A tab that does not exist leads to `/`, whatever state the screen is in. */
export function clientLoader({ params }: LoaderFunctionArgs) {
  return isTab(params.tab) ? null : redirect("/");
}

/** `/proyecto/DUEÑO/REPO/PESTAÑA`. The tabs have their address; their content comes with T-04 and T-05. */
export default function Project() {
  const { owner, repo, tab } = useParams();
  const summary = usePanel().state.summary;
  if (summary === null || !isTab(tab) || owner === undefined || repo === undefined) {
    return null;
  }
  const name = `${owner}/${repo}`;
  const status = summary.repos.find((one) => one.repo.toLowerCase() === name.toLowerCase());
  return (
    <section className="wrap proy">
      <ProjectList summary={summary} current={name} />
      <div className="det">
        <h2>{name}</h2>
        {status === undefined ? (
          <p className="empty">Este repo no está en la lista de repos.</p>
        ) : (
          <>
            <nav aria-label="Pestañas del proyecto">
              <ul className="tabs">
                {TABS.map(({ slug, label }) => (
                  <li key={slug}>
                    <Link
                      to={projectPath(status.repo, slug)}
                      aria-current={slug === tab ? "page" : undefined}
                    >
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
            <p className="empty">
              {status.error === null
                ? "El contenido de esta pestaña llega con otra tarea."
                : "Este proyecto no se pudo leer: el motivo está arriba."}
            </p>
          </>
        )}
      </div>
    </section>
  );
}
