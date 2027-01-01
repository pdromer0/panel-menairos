import { useEffect, useReducer, useRef } from "react";
import { Link, useLocation, useNavigationType } from "react-router";
import type { ProjectDetail, RepoNotice, Summary } from "../shared/api.ts";
import { ClosedList } from "./closed-list.tsx";
import { DecisionsTab } from "./decisions-tab.tsx";
import { DocumentsTab } from "./documents-tab.tsx";
import { loadProject } from "./load-project.ts";
import { doneLabel, milestoneLabel, sessionsLabel } from "./project-labels.ts";
import { detailTransition, initialDetailState } from "./project-state.ts";
import { asksForDetail, scrollToDetail } from "./scroll-to-detail.ts";
import { SpecificationTab } from "./specification-tab.tsx";
import { projectPath, TABS, type TabSlug } from "./tabs.ts";
import { TaskTable } from "./task-table.tsx";
import { type DocumentControl, useDocument } from "./use-document.ts";

/** What the project says is wrong with what it has: the same notices as the line at the top. */
function Notices({ notices }: { notices: RepoNotice[] }) {
  if (notices.length === 0) {
    return null;
  }
  return (
    <section className="det-notices" aria-label="Avisos del proyecto">
      {notices.map((notice, position) => (
        // The notices have no id of their own and may repeat a code or a line: the position is their key.
        // biome-ignore lint/suspicious/noArrayIndexKey: a static list that is only ever replaced whole
        <div key={`${position}-${notice.code}`}>
          <strong>{notice.title}</strong>
          {notice.details.length > 0 && (
            <ul>
              {notice.details.map((detail, line) => (
                // biome-ignore lint/suspicious/noArrayIndexKey: same: lines can repeat
                <li key={`${line}-${detail}`}>{detail}</li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </section>
  );
}

/** The line under the name: hito, tasks done, sessions and the links to the issues and the PRs. */
function Sub({ detail }: { detail: ProjectDetail }) {
  const done = detail.tasks.filter((task) => task.state === "hecha").length;
  const sessions = sessionsLabel(detail.sessions);
  return (
    <div className="sub">
      <span>{milestoneLabel(detail.milestone)}</span>
      {detail.milestone !== null && <span>{doneLabel(done, detail.tasks.length)}</span>}
      {sessions !== null && <span>{sessions}</span>}
      <a className="ref" href={detail.links.issues}>
        Issues
      </a>
      <a className="ref" href={detail.links.pulls}>
        PRs
      </a>
    </div>
  );
}

/** The body of the tab when there is a detail. */
function Body({
  detail,
  tab,
  documents,
  decisions,
}: {
  detail: ProjectDetail;
  tab: TabSlug;
  documents: DocumentControl;
  decisions: DocumentControl;
}) {
  if (tab === "cerrados") {
    return <ClosedList closed={detail.closed} />;
  }
  if (tab === "documentos") {
    return <DocumentsTab detail={detail} control={documents} />;
  }
  if (tab === "especificacion") {
    return <SpecificationTab detail={detail} />;
  }
  if (tab === "decisiones") {
    return <DecisionsTab detail={detail} control={decisions} />;
  }
  if (detail.milestone === null) {
    return (
      <>
        <p className="empty">Este proyecto no tiene hito en curso.</p>
        <h3 className="list-title">Hitos cerrados</h3>
        <ClosedList closed={detail.closed} />
      </>
    );
  }
  return detail.tasks.length === 0 ? (
    <p className="empty">El seguimiento de este hito no tiene tareas que se puedan enseñar.</p>
  ) : (
    <TaskTable tasks={detail.tasks} />
  );
}

/**
 * The detail of the chosen project: its name, its tabs and, below, what the tab shows. The detail is
 * asked of the server by the machine of `project-state.ts`; this component only feeds it (a project is
 * chosen, a new summary arrives, «Reintentar» is pressed) and runs the requests it asks for.
 * `chosen` is `owner/repo` or `null` without projects; `onAddress` says whether the address names it.
 */
export function ProjectPanel({
  summary,
  chosen,
  tab,
  onAddress,
}: {
  summary: Summary;
  chosen: string | null;
  tab: TabSlug;
  onAddress: boolean;
}) {
  const [state, dispatch] = useReducer(detailTransition, initialDetailState);
  // The filter of what waits for Pedro lives in the address (`?proyecto=`): choosing a tab keeps it.
  const { search, state: linkState, key } = useLocation();
  const navigation = useNavigationType();
  const seen = useRef<{ summary: Summary; chosen: string | null } | null>(null);
  const detailBox = useRef<HTMLDivElement>(null);
  // A project was chosen with its link (not a tab, not «atrás»): on a narrow screen the page goes, once, to
  // the start of its detail. The key of the navigation tells one choice from the next.
  const chosenByLink = navigation !== "POP" && asksForDetail(linkState) ? key : null;
  useEffect(() => {
    if (chosenByLink !== null) {
      scrollToDetail(detailBox.current);
    }
  }, [chosenByLink]);
  // The machines of the documents live here, above the detail, so a new summary reaches them while the
  // detail is loading again.
  const documents = useDocument(summary);
  const decisions = useDocument(summary);

  // A project is chosen, or a new summary arrives (it asks for the detail again, whatever it shows).
  useEffect(() => {
    const before = seen.current;
    seen.current = { summary, chosen };
    if (before === null) {
      if (chosen !== null) {
        dispatch({ type: "choose", repo: chosen });
      }
    } else if (before.summary !== summary) {
      dispatch({ type: "summary", repo: chosen });
    } else if (before.chosen !== chosen && chosen !== null) {
      dispatch({ type: "choose", repo: chosen });
    }
  }, [summary, chosen]);

  const request = state.request;
  useEffect(() => {
    if (request === null) {
      return;
    }
    const controller = new AbortController();
    loadProject(request.repo, request.id, controller.signal).then((event) => {
      if (!controller.signal.aborted) {
        dispatch(event);
      }
    });
    return () => controller.abort();
  }, [request]);

  if (chosen === null) {
    return (
      <div className="det">
        <p className="empty">No hay ningún proyecto que enseñar.</p>
      </div>
    );
  }
  // Before the machine has asked for it, the detail is as good as loading.
  const phase = state.phase === "empty" ? "loading" : state.phase;
  return (
    <div className="det" ref={detailBox}>
      <h2>{chosen}</h2>
      <nav aria-label="Pestañas del proyecto">
        <ul className="tabs">
          {TABS.map(({ slug, label }) => (
            <li key={slug}>
              <Link
                to={{ pathname: projectPath(chosen, slug), search }}
                // Choosing a tab does not move the page: the detail stays in view.
                preventScrollReset
                aria-current={slug === tab ? (onAddress ? "page" : "true") : undefined}
              >
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {phase === "loading" && (
        <p className="status" role="status">
          Cargando…
        </p>
      )}
      {phase === "error" && (
        <div className="error" role="alert">
          <p>{state.failure}</p>
          <button type="button" onClick={() => dispatch({ type: "retry" })}>
            Reintentar
          </button>
        </div>
      )}
      {phase === "data" && state.detail !== null && (
        <>
          <Sub detail={state.detail} />
          <Notices notices={state.detail.notices} />
          <Body detail={state.detail} tab={tab} documents={documents} decisions={decisions} />
        </>
      )}
    </div>
  );
}
