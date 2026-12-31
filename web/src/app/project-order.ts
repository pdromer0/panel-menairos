// Which projects the page lists, in which order, and which one is the chosen (hito-1.md «Proyectos»).
import type { ProjectSummary, Summary } from "../shared/api.ts";

/**
 * The projects of the column: first those with something waiting for Pedro, then the others, each
 * group in the order of the repo list (which is the order the server gives them in).
 */
export function orderProjects(projects: ProjectSummary[]): ProjectSummary[] {
  return [
    ...projects.filter((project) => project.tocaCount > 0),
    ...projects.filter((project) => project.tocaCount === 0),
  ];
}

/**
 * The chosen project: the one of the address (`owner/repo`) if its repo is in the list, whether it could
 * be read or not; if there is none or it is not there any more, the first of the column; and `null` when
 * the column is empty.
 */
export function chooseProject(summary: Summary, address: string | null): string | null {
  if (address !== null) {
    const listed = summary.repos.find(
      (status) => status.repo.toLowerCase() === address.toLowerCase(),
    );
    if (listed !== undefined) {
      return listed.repo;
    }
  }
  return orderProjects(summary.projects)[0]?.repo ?? null;
}
