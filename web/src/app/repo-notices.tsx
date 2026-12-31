import type { Summary } from "../shared/api.ts";

/** One line per repo that could not be read, with its code and the text for Pedro. */
function FailedRepos({ summary }: { summary: Summary }) {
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

/** What a project that was read says is wrong with what it has (an unknown format, an unreadable pause). */
function ProjectNotices({ summary }: { summary: Summary }) {
  const notices = summary.repos.flatMap((status) =>
    status.notices.map((notice) => ({ repo: status.repo, notice })),
  );
  if (notices.length === 0) {
    return null;
  }
  return (
    <section className="wrap repo-notices" aria-labelledby="project-notices-title">
      <h2 id="project-notices-title">Avisos de los proyectos</h2>
      <ul>
        {notices.map(({ repo, notice }) => (
          <li key={`${repo.toLowerCase()}|${notice.code}`}>
            <span className="repo">{repo}</span>
            <strong className="title">{notice.title}</strong>
            {notice.details.length > 0 && (
              <ul className="details">
                {notice.details.map((detail) => (
                  <li key={detail}>{detail}</li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function RepoNotices({ summary }: { summary: Summary }) {
  return (
    <>
      <FailedRepos summary={summary} />
      <ProjectNotices summary={summary} />
    </>
  );
}
