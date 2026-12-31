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
    <section className="wrap repo-notices" aria-labelledby="repo-notices-title">
      <h2 id="repo-notices-title">Repos que no se pudieron leer</h2>
      <ul>
        {failed.map(({ repo, error }) => (
          <li key={repo.toLowerCase()}>
            <span className="repo">{repo}</span>
            <code className="code">{error.error}</code>
            <span className="detail">{error.detalle}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
