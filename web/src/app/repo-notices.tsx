import type { Summary } from "../shared/api.ts";

/** One line per repo that could not be read, with its code and the text for Pedro. */
export function RepoNotices({ summary }: { summary: Summary }) {
  const failed = summary.repos.flatMap((status) =>
    status.error === null ? [] : [{ repo: status.repo, error: status.error }],
  );
  if (failed.length === 0) {
    return null;
  }
  return (
    <section className="wrap avisos" aria-labelledby="avisos-titulo">
      <h2 id="avisos-titulo">Repos que no se pudieron leer</h2>
      <ul>
        {failed.map(({ repo, error }) => (
          <li key={repo.toLowerCase()}>
            <span className="repo">{repo}</span>
            <code className="codigo">{error.error}</code>
            <span className="detalle">{error.detalle}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
