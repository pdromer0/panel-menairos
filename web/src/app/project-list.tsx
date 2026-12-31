import { Link } from "react-router";
import type { Summary } from "../shared/api.ts";
import { projectPath } from "./tabs.ts";

/** The repos that were read, each one a link to its project. `current` is `owner/repo` or `null`. */
export function ProjectList({ summary, current }: { summary: Summary; current: string | null }) {
  const readable = summary.repos.filter((status) => status.error === null);
  return (
    <nav aria-labelledby="proyectos-titulo">
      <h2 id="proyectos-titulo" className="titulo-lista">
        Proyectos
      </h2>
      {readable.length === 0 ? (
        <p className="vacio">Ningún proyecto se pudo leer.</p>
      ) : (
        <ul className="plist">
          {readable.map(({ repo }) => (
            <li key={repo.toLowerCase()}>
              <Link
                className="pbtn"
                to={projectPath(repo)}
                aria-current={repo.toLowerCase() === current?.toLowerCase() ? "page" : undefined}
              >
                {repo}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </nav>
  );
}
