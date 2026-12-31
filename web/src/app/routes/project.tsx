import { type LoaderFunctionArgs, redirect, useParams } from "react-router";
import { usePanel } from "../panel-context.tsx";
import { ProjectList } from "../project-list.tsx";
import { chooseProject } from "../project-order.ts";
import { ProjectPanel } from "../project-panel.tsx";
import { isTab } from "../tabs.ts";

/** A tab that does not exist leads to `/`, whatever state the screen is in. */
export function clientLoader({ params }: LoaderFunctionArgs) {
  return isTab(params.tab) ? null : redirect("/");
}

/**
 * `/proyecto/DUEÑO/REPO/PESTAÑA`: the projects and the detail of the one in the address if it is in the
 * list; if it is not, the first of the column (hito-1.md «Proyectos»).
 */
export default function Project() {
  const { owner, repo, tab } = useParams();
  const summary = usePanel().state.summary;
  if (summary === null || !isTab(tab) || owner === undefined || repo === undefined) {
    return null;
  }
  const chosen = chooseProject(summary, `${owner}/${repo}`);
  const onAddress = chosen !== null && chosen.toLowerCase() === `${owner}/${repo}`.toLowerCase();
  return (
    <section className="wrap proy">
      <ProjectList summary={summary} current={chosen} onAddress={onAddress} />
      <ProjectPanel summary={summary} chosen={chosen} tab={tab} onAddress={onAddress} />
    </section>
  );
}
