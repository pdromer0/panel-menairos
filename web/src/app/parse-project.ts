// Checks the projects of `/api/resumen` and the detail of `/api/proyectos/REPO` before the page uses
// them: whatever does not have the shape of `shared/api.ts` is not shown.
import {
  type ClosedMilestone,
  type ProjectDetail,
  type ProjectLink,
  type ProjectMilestone,
  type ProjectPull,
  type ProjectSessions,
  type ProjectSummary,
  type ProjectTask,
  TASK_STATES,
  type TaskState,
} from "../shared/api.ts";
import { isCount, isDate, isGitHubUrl, isNotice, isRecord } from "./guards.ts";

const isTaskState = (value: unknown): value is TaskState =>
  (TASK_STATES as readonly unknown[]).includes(value);

const isNumber = (value: unknown): value is number => isCount(value) && value > 0;

function isMilestone(value: unknown): value is ProjectMilestone {
  return (
    isRecord(value) &&
    isNumber(value.number) &&
    typeof value.title === "string" &&
    typeof value.correction === "boolean"
  );
}

function isSessions(value: unknown): value is ProjectSessions {
  return isRecord(value) && isCount(value.spent) && (value.limit === null || isNumber(value.limit));
}

function isLink(value: unknown): value is ProjectLink {
  return isRecord(value) && isNumber(value.number) && isGitHubUrl(value.url);
}

function isPull(value: unknown): value is ProjectPull {
  return (
    isRecord(value) &&
    isNumber(value.number) &&
    isGitHubUrl(value.url) &&
    (value.state === "open" || value.state === "merged" || value.state === "closed")
  );
}

export function isProjectSummary(value: unknown): value is ProjectSummary {
  return (
    isRecord(value) &&
    typeof value.repo === "string" &&
    value.repo !== "" &&
    (value.milestone === null || isMilestone(value.milestone)) &&
    isCount(value.tasksDone) &&
    isCount(value.tasksTotal) &&
    Array.isArray(value.taskStates) &&
    value.taskStates.every(isTaskState) &&
    value.taskStates.length === value.tasksTotal &&
    value.tasksDone <= value.tasksTotal &&
    (value.sessions === null || isSessions(value.sessions)) &&
    isCount(value.tocaCount)
  );
}

function isTask(value: unknown): value is ProjectTask {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    value.id !== "" &&
    typeof value.title === "string" &&
    isTaskState(value.state) &&
    typeof value.step === "string" &&
    isCount(value.sessions) &&
    typeof value.time === "string" &&
    isLink(value.issue) &&
    (value.pull === null || isPull(value.pull))
  );
}

function isClosed(value: unknown): value is ClosedMilestone {
  return (
    isRecord(value) &&
    typeof value.version === "string" &&
    value.version !== "" &&
    isNumber(value.number) &&
    typeof value.title === "string" &&
    isDate(value.date) &&
    isGitHubUrl(value.url)
  );
}

/** The `ProjectDetail` in `value`, or `null` if it does not have its shape. */
export function parseProjectDetail(value: unknown): ProjectDetail | null {
  if (
    !isRecord(value) ||
    typeof value.repo !== "string" ||
    value.repo === "" ||
    !isDate(value.readAt) ||
    !(value.milestone === null || isMilestone(value.milestone)) ||
    !Array.isArray(value.tasks) ||
    !value.tasks.every(isTask) ||
    !(value.sessions === null || isSessions(value.sessions)) ||
    !Array.isArray(value.closed) ||
    !value.closed.every(isClosed) ||
    !isRecord(value.links) ||
    !isGitHubUrl(value.links.issues) ||
    !isGitHubUrl(value.links.pulls) ||
    !Array.isArray(value.notices) ||
    !value.notices.every(isNotice)
  ) {
    return null;
  }
  return value as unknown as ProjectDetail;
}
