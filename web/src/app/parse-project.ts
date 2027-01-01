// Checks the projects of `/api/resumen` and the detail of `/api/proyectos/REPO` before the page uses
// them: whatever does not have the shape of `shared/api.ts` is not shown.
import {
  type ClosedMilestone,
  DIRECTOR_DOCUMENTS,
  type DocumentView,
  type ProjectDecision,
  type ProjectDetail,
  type ProjectDocument,
  type ProjectLink,
  type ProjectMilestone,
  type ProjectPull,
  type ProjectSessions,
  type ProjectSummary,
  type ProjectTask,
  type SpecificationExcerpt,
  TASK_STATES,
  type TaskState,
} from "../shared/api.ts";
import { isCount, isDate, isGitHubUrl, isNotice, isRecord } from "./guards.ts";

const isTaskState = (value: unknown): value is TaskState =>
  (TASK_STATES as readonly unknown[]).includes(value);

/**
 * A whole number from 1: the number of an issue or a pull request, and `limite_sesiones`. The number of a
 * hito or of an ADR is not one of these: the hito 0 and the ADR 0000 exist (hito-1.md, «Formatos de Menairos
 * 3.2.1», «Hitos y milestones»), so those are `isCount`.
 */
const isPositive = (value: unknown): value is number => isCount(value) && value > 0;

function isMilestone(value: unknown): value is ProjectMilestone {
  return (
    isRecord(value) &&
    isCount(value.number) &&
    typeof value.title === "string" &&
    typeof value.correction === "boolean"
  );
}

function isSessions(value: unknown): value is ProjectSessions {
  return (
    isRecord(value) && isCount(value.spent) && (value.limit === null || isPositive(value.limit))
  );
}

function isLink(value: unknown): value is ProjectLink {
  return isRecord(value) && isPositive(value.number) && isGitHubUrl(value.url);
}

function isPull(value: unknown): value is ProjectPull {
  return (
    isRecord(value) &&
    isPositive(value.number) &&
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
    (value.issue === null || isLink(value.issue)) &&
    (value.pull === null || isPull(value.pull))
  );
}

function isClosed(value: unknown): value is ClosedMilestone {
  return (
    isRecord(value) &&
    typeof value.version === "string" &&
    value.version !== "" &&
    isCount(value.number) &&
    typeof value.title === "string" &&
    isDate(value.date) &&
    isGitHubUrl(value.url)
  );
}

const DOCUMENT_KINDS: readonly unknown[] = DIRECTOR_DOCUMENTS.map(({ kind }) => kind);

/** The route of a document, as the server gives it: the page asks for exactly this. */
const isDocumentPath = (value: unknown): value is string =>
  typeof value === "string" && value.startsWith("docs/") && value.endsWith(".md");

function isDocument(value: unknown): value is ProjectDocument {
  return (
    isRecord(value) &&
    DOCUMENT_KINDS.includes(value.kind) &&
    typeof value.title === "string" &&
    value.title !== "" &&
    isDocumentPath(value.path)
  );
}

const isNullableText = (value: unknown): value is string | null =>
  value === null || (typeof value === "string" && value !== "");

function isSpecification(value: unknown): value is SpecificationExcerpt {
  return (
    isRecord(value) &&
    isCount(value.hito) &&
    isDocumentPath(value.path) &&
    isGitHubUrl(value.url) &&
    isNullableText(value.objective) &&
    isNullableText(value.exitCriteria) &&
    isNullableText(value.validation)
  );
}

function isDecision(value: unknown): value is ProjectDecision {
  return (
    isRecord(value) &&
    isCount(value.number) &&
    typeof value.title === "string" &&
    value.title !== "" &&
    isNullableText(value.type) &&
    isNullableText(value.decidedBy) &&
    (value.date === null || isDate(value.date)) &&
    isDocumentPath(value.path)
  );
}

/** The `DocumentView` in `value`, or `null` if it does not have its shape. */
export function parseDocument(value: unknown): DocumentView | null {
  if (
    !isRecord(value) ||
    !isDocumentPath(value.path) ||
    typeof value.title !== "string" ||
    typeof value.markdown !== "string" ||
    !isGitHubUrl(value.url)
  ) {
    return null;
  }
  return { path: value.path, title: value.title, markdown: value.markdown, url: value.url };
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
    !value.notices.every(isNotice) ||
    typeof value.director !== "boolean" ||
    !Array.isArray(value.documents) ||
    !value.documents.every(isDocument) ||
    !(value.specification === null || isSpecification(value.specification)) ||
    !Array.isArray(value.decisions) ||
    !value.decisions.every(isDecision)
  ) {
    return null;
  }
  return value as unknown as ProjectDetail;
}
