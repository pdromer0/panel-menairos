// Helpers of the page's tests: projects and details with the shape of `shared/api.ts`. Only tests
// import this.
import type {
  ProjectDetail,
  ProjectSummary,
  ProjectTask,
  Summary,
  TaskState,
} from "../../shared/api.ts";

/** A project with nothing in it (no hito in progress), unless `partial` says otherwise. */
export function projectOf(repo: string, partial: Partial<ProjectSummary> = {}): ProjectSummary {
  return {
    repo,
    milestone: null,
    tasksDone: 0,
    tasksTotal: 0,
    taskStates: [],
    sessions: null,
    tocaCount: 0,
    ...partial,
  };
}

/** A project with a hito in progress and the given states, in the order of the tracking table. */
export function projectWith(
  repo: string,
  states: TaskState[],
  partial: Partial<ProjectSummary> = {},
): ProjectSummary {
  return projectOf(repo, {
    milestone: { number: 1, title: "Cimientos", correction: false },
    tasksDone: states.filter((state) => state === "hecha").length,
    tasksTotal: states.length,
    taskStates: states,
    sessions: { spent: states.length, limit: 20 },
    ...partial,
  });
}

/** A task of the detail. */
export function taskOf(
  id: string,
  state: TaskState,
  partial: Partial<ProjectTask> = {},
): ProjectTask {
  const number = Number(id.replace("T-", "")) + 20;
  return {
    id,
    title: `Título de ${id}`,
    state,
    step: "lista",
    sessions: 1,
    time: "0:05:00",
    issue: { number, url: `https://github.com/ejemplo/tienda/issues/${number}` },
    pull: null,
    ...partial,
  };
}

/** The detail of a project, with a hito in progress and the given tasks unless `partial` says otherwise. */
export function detailOf(repo: string, partial: Partial<ProjectDetail> = {}): ProjectDetail {
  return {
    repo,
    readAt: "2026-12-30T12:00:00.000Z",
    milestone: { number: 1, title: "Cimientos", correction: false },
    tasks: [],
    sessions: null,
    closed: [],
    links: {
      issues: `https://github.com/${repo}/issues`,
      pulls: `https://github.com/${repo}/pulls`,
    },
    notices: [],
    director: false,
    documents: [],
    specification: null,
    decisions: [],
    ...partial,
  };
}

/** The projects of a summary whose repos could all be read. */
export function projectsFor(summary: Pick<Summary, "repos">): ProjectSummary[] {
  return summary.repos.filter((status) => status.error === null).map((s) => projectOf(s.repo));
}
