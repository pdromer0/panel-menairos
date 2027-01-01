import { useId } from "react";
import { Link, useLocation } from "react-router";
import type { ProjectSummary, Summary } from "../shared/api.ts";
import { barLabel, milestoneLabel, stateClass, tocaCountLabel } from "./project-labels.ts";
import { orderProjects } from "./project-order.ts";
import { TO_DETAIL } from "./scroll-to-detail.ts";
import { projectPath } from "./tabs.ts";

/** One project: its name (the link), its hito, a bar with a segment per task and what waits for Pedro. */
function ProjectItem({
  project,
  chosen,
  onAddress,
}: {
  project: ProjectSummary;
  chosen: boolean;
  onAddress: boolean;
}) {
  const description = useId();
  // The filter of what waits for Pedro lives in the address (`?proyecto=`): choosing a project keeps it.
  const { search } = useLocation();
  // The name is the link, and the rest describes it: a link named only «ejemplo/tienda» is what a
  // screen reader lists, and the card is clickable as a whole (the link stretches over it).
  return (
    <li className="pitem" data-chosen={chosen || undefined}>
      <Link
        className="pbtn"
        to={{ pathname: projectPath(project.repo), search }}
        // Choosing a project does not reset the scroll to the top: on a wide screen the detail stays in view
        // where it is. On a narrow one (the detail is below the list) the panel takes the page, once, to the
        // start of the detail: this state is how it knows that a project was chosen (hito-1.md «Elegir sin saltar»).
        preventScrollReset
        state={TO_DETAIL}
        aria-current={chosen ? (onAddress ? "page" : "true") : undefined}
        aria-describedby={description}
      >
        {project.repo}
      </Link>
      <div id={description}>
        <p className="hito">{milestoneLabel(project.milestone)}</p>
        <span className="seg" role="img" aria-label={barLabel(project.taskStates)}>
          {project.taskStates.map((state, index) => (
            // The order of the tracking table is the identity of a segment: nothing is reordered.
            // biome-ignore lint/suspicious/noArrayIndexKey: segments have no other identity
            <span key={index} className={stateClass(state)} />
          ))}
        </span>
        {project.tocaCount > 0 && (
          <span className="count">{tocaCountLabel(project.tocaCount)}</span>
        )}
      </div>
    </li>
  );
}

/**
 * The projects of the column: first those with something waiting for Pedro, then the others, each group in
 * the order of the list (hito-1.md «Proyectos»). `current` is the chosen `owner/repo` and `onAddress`
 * says whether the address names it.
 */
export function ProjectList({
  summary,
  current,
  onAddress = false,
}: {
  summary: Summary;
  current: string | null;
  onAddress?: boolean;
}) {
  const projects = orderProjects(summary.projects);
  return (
    <nav aria-labelledby="projects-title">
      <h2 id="projects-title" className="list-title">
        Proyectos
      </h2>
      {projects.length === 0 ? (
        <p className="empty">Ningún proyecto se pudo leer.</p>
      ) : (
        <ul className="plist">
          {projects.map((project) => (
            <ProjectItem
              key={project.repo.toLowerCase()}
              project={project}
              chosen={project.repo.toLowerCase() === current?.toLowerCase()}
              onAddress={onAddress}
            />
          ))}
        </ul>
      )}
    </nav>
  );
}
