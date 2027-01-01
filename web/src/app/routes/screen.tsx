import { Outlet, useParams } from "react-router";
import { usePanel } from "../panel-context.tsx";
import { ProjectList } from "../project-list.tsx";
import { chooseProject } from "../project-order.ts";
import { ProjectPanel } from "../project-panel.tsx";
import { isTab } from "../tabs.ts";
import { TocaSection } from "../toca-section.tsx";

/**
 * The one screen of the page (hito-1.md «Página base»): what waits for Pedro on top and, below, the
 * projects with the detail of the chosen one. `/` and `/proyecto/DUEÑO/REPO/PESTAÑA` only say which
 * project and which tab: they are children of this route and draw nothing. Because the screen is their
 * parent, it is not built again when one goes to the other (or from a project to another, or from a tab
 * to another): the detail stays where it is, with what it already read.
 *
 * The chosen project is the one of the address if it is in the list; if there is none or it is not there
 * any more, the first of the column (hito-1.md «Proyectos»).
 */
export default function Screen() {
  const { owner, repo, tab } = useParams();
  const summary = usePanel().state.summary;
  if (summary === null) {
    return null;
  }
  const address = owner !== undefined && repo !== undefined ? `${owner}/${repo}` : null;
  const chosen = chooseProject(summary, address);
  const onAddress =
    address !== null && chosen !== null && chosen.toLowerCase() === address.toLowerCase();
  return (
    <>
      <TocaSection summary={summary} />
      <section className="wrap proy">
        <ProjectList summary={summary} current={chosen} onAddress={onAddress} />
        <ProjectPanel
          summary={summary}
          chosen={chosen}
          tab={isTab(tab) ? tab : "tareas"}
          onAddress={onAddress}
        />
      </section>
      <Outlet />
    </>
  );
}
