// What is kept of a repo read, already with the shape the interpreter needs. GitHub answers with much
// more; each normalizer takes only the fields that are used and drops the element that does not have
// them (so a strange answer cannot make a strange item). Nothing here interprets Menairos.
import type { Author, MenairosConfig } from "./menairos-formats.ts";

type Json = Record<string, unknown>;

function record(value: unknown): Json | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Json)
    : null;
}

function text(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function whole(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0 ? value : null;
}

/** An ISO 8601 date with a zone, as GitHub writes them; anything else is not a date. */
function date(value: unknown): string | null {
  return typeof value === "string" &&
    /Z$|[+-]\d{2}:\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value))
    ? value
    : null;
}

function author(value: unknown): Author {
  const user = record(value);
  return { login: text(user?.login) ?? "", type: text(user?.type) ?? "" };
}

function labels(value: unknown): string[] {
  return Array.isArray(value)
    ? value.flatMap((label) => {
        const name = text(record(label)?.name);
        return name === null ? [] : [name];
      })
    : [];
}

export interface MilestoneRecord {
  number: number;
  title: string;
  open: boolean;
  description: string;
  /** Who created it: the owner publishes the milestones of the hitos. */
  creator: Author;
}

export function milestone(value: unknown): MilestoneRecord | null {
  const item = record(value);
  const number = whole(item?.number);
  const title = text(item?.title);
  const state = text(item?.state);
  if (item === null || number === null || title === null || state === null) {
    return null;
  }
  return {
    number,
    title,
    open: state === "open",
    description: text(item.description) ?? "",
    creator: author(item.creator),
  };
}

export interface IssueRecord {
  number: number;
  title: string;
  open: boolean;
  author: Author;
  labels: string[];
  milestone: { number: number; title: string } | null;
  body: string;
  createdAt: string;
  updatedAt: string;
  /** The `issues` list also holds the pull requests. */
  isPull: boolean;
}

export function issue(value: unknown): IssueRecord | null {
  const item = record(value);
  const number = whole(item?.number);
  const title = text(item?.title);
  const state = text(item?.state);
  const createdAt = date(item?.created_at);
  const updatedAt = date(item?.updated_at);
  if (
    item === null ||
    number === null ||
    title === null ||
    state === null ||
    createdAt === null ||
    updatedAt === null
  ) {
    return null;
  }
  const milestoneRecord = record(item.milestone);
  const milestoneNumber = whole(milestoneRecord?.number);
  return {
    number,
    title,
    open: state === "open",
    author: author(item.user),
    labels: labels(item.labels),
    milestone:
      milestoneNumber === null
        ? null
        : { number: milestoneNumber, title: text(milestoneRecord?.title) ?? "" },
    body: text(item.body) ?? "",
    createdAt,
    updatedAt,
    isPull: record(item.pull_request) !== null,
  };
}

export interface PullRecord {
  number: number;
  title: string;
  open: boolean;
  author: Author;
  labels: string[];
  body: string;
  headRef: string;
  /** `owner/repo` (lower case) of the branch of origin, or `""` if GitHub gave none (a deleted fork). */
  headRepo: string;
  /** The full SHA of the head, or `""` if it did not come in that form. */
  headSha: string;
  mergedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export function pull(value: unknown): PullRecord | null {
  const item = record(value);
  const number = whole(item?.number);
  const title = text(item?.title);
  const state = text(item?.state);
  const head = record(item?.head);
  const headRef = text(head?.ref);
  const createdAt = date(item?.created_at);
  const updatedAt = date(item?.updated_at);
  if (
    item === null ||
    number === null ||
    title === null ||
    state === null ||
    headRef === null ||
    createdAt === null ||
    updatedAt === null
  ) {
    return null;
  }
  const sha = text(head?.sha);
  return {
    number,
    title,
    open: state === "open",
    author: author(item.user),
    labels: labels(item.labels),
    body: text(item.body) ?? "",
    headRef,
    headRepo: text(record(head?.repo)?.full_name)?.toLowerCase() ?? "",
    headSha: sha !== null && /^[0-9a-f]{40}$/.test(sha) ? sha : "",
    mergedAt: date(item.merged_at),
    createdAt,
    updatedAt,
  };
}

export interface CommentRecord {
  /** The issue or pull request it belongs to. */
  issue: number;
  author: Author;
  body: string;
  createdAt: string;
}

export function comment(value: unknown): CommentRecord | null {
  const item = record(value);
  const url = text(item?.issue_url);
  const issueNumber = whole(Number(url?.match(/\/issues\/(\d+)$/)?.[1]));
  const createdAt = date(item?.created_at);
  if (item === null || issueNumber === null || createdAt === null) {
    return null;
  }
  return { issue: issueNumber, author: author(item.user), body: text(item.body) ?? "", createdAt };
}

export interface RunRecord {
  status: string;
  /** When it last changed: for a finished run, when it ended. */
  updatedAt: string | null;
}

export function run(value: unknown): RunRecord | null {
  const item = record(value);
  const status = text(item?.status);
  return item === null || status === null ? null : { status, updatedAt: date(item.updated_at) };
}

export interface CheckRecord {
  id: number;
  name: string;
  status: string;
  conclusion: string | null;
  /** `output.title`. */
  title: string | null;
  startedAt: string | null;
  completedAt: string | null;
  /** The slug of the app that made the check. */
  appSlug: string;
}

export function check(value: unknown): CheckRecord | null {
  const item = record(value);
  const id = whole(item?.id);
  const name = text(item?.name);
  const status = text(item?.status);
  if (item === null || id === null || name === null || status === null) {
    return null;
  }
  return {
    id,
    name,
    status,
    conclusion: text(item.conclusion),
    title: text(record(item.output)?.title),
    startedAt: date(item.started_at),
    completedAt: date(item.completed_at),
    appSlug: text(record(item.app)?.slug) ?? "",
  };
}

export interface LabelEventRecord {
  issue: number;
  label: string;
  at: string;
}

/** A `labeled` event. Any other event is not one. */
export function labelEvent(value: unknown): LabelEventRecord | null {
  const item = record(value);
  const issueNumber = whole(record(item?.issue)?.number);
  const label = text(record(item?.label)?.name);
  const at = date(item?.created_at);
  if (
    item === null ||
    item.event !== "labeled" ||
    issueNumber === null ||
    label === null ||
    at === null
  ) {
    return null;
  }
  return { issue: issueNumber, label, at };
}

export interface ReleaseRecord {
  tag: string;
  body: string;
  author: Author;
  draft: boolean;
  /** When it was published (or created, if it has no publication date). */
  date: string | null;
}

export function release(value: unknown): ReleaseRecord | null {
  const item = record(value);
  const tag = text(item?.tag_name);
  if (item === null || tag === null) {
    return null;
  }
  return {
    tag,
    body: text(item.body) ?? "",
    author: author(item.author),
    draft: item.draft === true,
    date: date(item.published_at) ?? date(item.created_at),
  };
}

/**
 * The pause variable of Actions: off (missing or empty), on (`1`), with a value that is neither
 * (`invalid`: Menairos fails closed, so it is a pause too), or not readable.
 */
export type Pause = "off" | "on" | "invalid" | "unreadable";

/** What is read of the `director` branch: `siguiente.md` and `seguimiento.json`, when they exist. */
export interface DirectorRecord {
  /** The branch has `docs/director/`. */
  present: boolean;
  /** `siguiente.md`, its text and the date of the last commit that changed it. */
  next: { text: string; changedAt: string | null } | null;
  /** The text of `seguimiento.json`. */
  tracking: string | null;
}

/** What is kept of a repo read. */
export interface RepoData {
  /** The `repos/OWNER/REPO` response, as GitHub gives it. */
  repo: unknown;
  milestones: MilestoneRecord[];
  /** Issues and pull requests. */
  issues: IssueRecord[];
  pulls: PullRecord[];
  comments: CommentRecord[];
  releases: ReleaseRecord[];
  /** The hitos that have their `docs/specs/hito-N.tareas.yaml` on the default branch: only those exist. */
  specs: number[];
  /** The two values of `menairos.toml` the panel needs, and what it did not understand of them. */
  config: MenairosConfig;
  configProblems: string[];
  /** The first page of runs; `null` if there was nothing that needed them. */
  runs: RunRecord[] | null;
  /** `null` if it was not read. */
  pause: Pause | null;
  /** The `labeled` events found (only if an issue or PR needed them). */
  events: LabelEventRecord[];
  /** The checks of the head of each open PR of the App, by PR number. */
  checks: Record<number, CheckRecord[]>;
  director: DirectorRecord;
}

export const normalize = {
  milestone,
  issue,
  pull,
  comment,
  release,
  run,
  check,
  labelEvent,
  record,
  text,
  date,
};
