// The interpreter of Menairos 3.2.1 (diseno.md, «Intérprete de Menairos 3.2.1»): it turns what was read
// of a repo into «lo que le toca a Pedro» and into the warnings of the project. It is the only module
// that knows labels, marks, the tracking issue and the `director` branch; if Menairos changes, only this
// and `menairos-formats.ts` change. It reads nothing and writes nothing: it takes a `RepoData`, so the
// command of an item and the item itself come from the same read.
//
// Only what the App and the owner of the repo publish counts (`isTrusted`, as in Menairos), and from the
// `director` branch, `docs/director/`. What has the look of Menairos but not its form is reported, never
// guessed, and makes no item.
import type {
  ClosedMilestone,
  ProjectMilestone,
  ProjectPull,
  ProjectSessions,
  ProjectTask,
  RepoNotice,
  TocaItem,
  TocaType,
} from "../shared/api.ts";
import { TOCA_TYPES } from "../shared/api.ts";
import {
  approvalCommand,
  type BuiltCommand,
  closeIssueCommand,
  closingViewCommand,
  directorCommand,
  escalationCommand,
  orchestratorCommand,
  sweepCommand,
} from "./commands.ts";
import {
  APP_SLUG,
  type Author,
  effectiveMode,
  isTrusted,
  ownerOf,
  readBudgetDays,
  readClosingRelease,
  readCommentMark,
  readDirectorQuestion,
  readDirectorTracking,
  readMilestoneMark,
  readMilestoneTitle,
  readTaskFields,
  readTaskMark,
  readTracking,
  type TaskFields,
  type TaskMark,
  type TrackingResult,
  type TrackingRow,
} from "./menairos-formats.ts";
import type {
  CheckRecord,
  CommentRecord,
  IssueRecord,
  MilestoneRecord,
  PullRecord,
  RepoData,
} from "./repo-data.ts";

export interface InterpretInput {
  /** `owner/repo`, as written in the list. */
  repo: string;
  /** The local folder of the project, from the list, or `null`. */
  folder: string | null;
  data: RepoData;
  /** The clock, in milliseconds. */
  now: number;
}

/** What the interpreter says of the project itself: the hito in progress, its tasks and the closed ones. */
export interface ProjectView {
  milestone: ProjectMilestone | null;
  /** The rows of the tracking table of the hito in progress; empty if there is none that can be read. */
  tasks: ProjectTask[];
  sessions: ProjectSessions | null;
  closed: ClosedMilestone[];
}

export interface Interpretation {
  items: TocaItem[];
  notices: RepoNotice[];
  project: ProjectView;
}

const MINUTE = 60_000;
/** A task that has not moved for 10 minutes without anything alive is a stop. */
const STUCK_MS = 10 * MINUTE;
const NOTE_APPROXIMATE = "desde aproximado";
/** How many things that failed a notice lists before saying «y N más». */
const MAX_PROBLEMS = 8;

const LABELS: Record<TocaType, string> = {
  escalado: "Escalado",
  retenido: "PR retenido",
  cierre: "Cierre listo",
  prueba: "Prueba del director",
  parada: "Parada",
  director: "El director pregunta",
  otro: "Otro",
};

interface Built extends TocaItem {
  /** The issues the item is about: the rows of the tracking table that are one of these are not «Otro». */
  subjects: number[];
}

interface Task {
  issue: IssueRecord;
  mark: TaskMark;
  fields: TaskFields;
  /**
   * The orchestrator can start it: mode `automatico`, not for Codex and not for the laptop. A task that is
   * not launchable (manual, didactic, local or Codex) is led by Pedro, and its `en-curso` is no stop.
   */
  launchable: boolean;
}

interface Hito {
  milestone: MilestoneRecord;
  hito: number;
  /** The title after the dash. */
  title: string;
  correction: boolean;
}

const time = (iso: string) => Date.parse(iso);

function latest(dates: (string | null)[]): string | null {
  let best: string | null = null;
  for (const date of dates) {
    if (date !== null && (best === null || time(date) > time(best))) {
      best = date;
    }
  }
  return best;
}

/** The last check of each name: the one that started last. */
function latestByName(checks: CheckRecord[]): CheckRecord[] {
  const byName = new Map<string, CheckRecord>();
  const key = (check: CheckRecord) =>
    time(check.startedAt ?? check.completedAt ?? "1970-01-01T00:00:00Z");
  for (const check of checks) {
    const kept = byName.get(check.name);
    if (
      kept === undefined ||
      key(check) > key(kept) ||
      (key(check) === key(kept) && check.id > kept.id)
    ) {
      byName.set(check.name, check);
    }
  }
  return [...byName.values()];
}

const isGreen = (check: CheckRecord) =>
  check.status === "completed" && check.conclusion === "success";
const isCodeql = (check: CheckRecord) =>
  /^(codeql|analyze)\b/i.test(check.name) || check.appSlug === "github-advanced-security";

function shorten(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export function interpretRepo(input: InterpretInput): Interpretation {
  const { repo, folder, data, now } = input;
  const problems: string[] = [];
  const problem = (text: string) => {
    if (!problems.includes(text)) {
      problems.push(text);
    }
  };
  const issueUrl = (number: number) => `https://github.com/${repo}/issues/${number}`;
  const pullUrl = (number: number) => `https://github.com/${repo}/pull/${number}`;
  // The App and the owner of the repo: what anyone else writes does not count, marks or not.
  const owner = ownerOf(repo);
  const trusted = (author: Author) => isTrusted(author, owner);

  // ---- What Menairos published: tasks, tracking issues and comments ------------------------------
  const issueByNumber = new Map(data.issues.map((item) => [item.number, item]));
  const tasks = new Map<number, Task>();
  const trackingIssues: { issue: IssueRecord; hito: number }[] = [];
  const unreadable = new Set<number>();
  for (const item of data.issues) {
    if (!trusted(item.author) || item.isPull) {
      continue;
    }
    const head = readCommentMark(item.body);
    if (head.kind === "bad") {
      problem(`Issue #${item.number}: la marca «${head.line}» no es la de 3.2.1.`);
      unreadable.add(item.number);
      continue;
    }
    if (
      head.kind === "ok" &&
      head.value.kind === "seguimiento" &&
      head.value.task === "cierre" &&
      head.value.role === "seguimiento"
    ) {
      trackingIssues.push({ issue: item, hito: head.value.hito });
      continue;
    }
    const mark = readTaskMark(item.body);
    if (mark.kind === "bad") {
      problem(`Issue #${item.number}: la marca de tarea «${mark.line}» no es la de 3.2.1.`);
      unreadable.add(item.number);
    } else if (mark.kind === "ok") {
      const fields = readTaskFields(item.body);
      const mode = effectiveMode(item.labels, mark.value.mode, data.config.defaultMode);
      tasks.set(item.number, {
        issue: item,
        mark: mark.value,
        fields,
        launchable: mode === "automatico" && !fields.byCodex && !fields.local,
      });
    }
  }
  for (const text of data.configProblems) {
    problem(text);
  }

  const appComments: { comment: CommentRecord; task: string; hito: number }[] = [];
  for (const comment of data.comments) {
    if (!trusted(comment.author)) {
      continue;
    }
    const mark = readCommentMark(comment.body);
    if (mark.kind === "bad") {
      problem(`Comentario de #${comment.issue}: la marca «${mark.line}» no es la de 3.2.1.`);
    } else if (mark.kind === "ok") {
      appComments.push({ comment, task: mark.value.task, hito: mark.value.hito });
    }
  }
  const lastCommentOn = (issue: number) =>
    latest(
      appComments.filter((entry) => entry.comment.issue === issue).map((e) => e.comment.createdAt),
    );

  // ---- The milestones of the hitos -----------------------------------------------------------------
  // The owner publishes them. The one of a hito carries no mark; only the one of a correction
  // (`Hito N.1 — Corrección`) does, and only with it is it published.
  const hitoMilestones = new Map<number, Hito>();
  const corrections = new Map<number, Hito>();
  for (const milestone of data.milestones) {
    if (!trusted(milestone.creator)) {
      continue;
    }
    const title = readMilestoneTitle(milestone.title);
    const mark = readMilestoneMark(milestone.description);
    const name = `Milestone «${shorten(milestone.title, 40)}»`;
    if (title === null) {
      if (mark.kind !== "none") {
        problem(
          `${name}: lleva una marca de Menairos, pero su título no es «Hito N — título» ni «Hito N.1 — Corrección».`,
        );
      }
      continue;
    }
    const hito: Hito = {
      milestone,
      hito: title.hito,
      title: title.title,
      correction: title.correction,
    };
    if (!title.correction) {
      const kept = hitoMilestones.get(title.hito);
      if (kept === undefined || milestone.number < kept.milestone.number) {
        hitoMilestones.set(title.hito, hito);
      }
    } else if (mark.kind === "bad") {
      problem(`${name}: la marca «${mark.line}» no es la de 3.2.1.`);
    } else if (mark.kind === "ok" && mark.value.hito !== title.hito) {
      problem(`${name}: el hito de su marca (${mark.value.hito}) no es el de su título.`);
    } else if (mark.kind === "ok") {
      const kept = corrections.get(title.hito);
      if (kept === undefined || milestone.number < kept.milestone.number) {
        corrections.set(title.hito, hito);
      }
    }
  }

  // ---- The tracking tables and the active hitos ----------------------------------------------------
  // A hito EXISTS only if `docs/specs/hito-N.tareas.yaml` is on the default branch (`data.specs`): a
  // milestone or an issue of task without that file is no hito. It is active (milestone_status.active) if
  // its tracking issue is open, or is closed with a row that is not `hecha`, or if one of its tasks has an
  // open issue. The tracking issue of a hito is the one with the lowest number; the correction has none of
  // its own: its rows are in that of hito N.
  const exists = (hito: number) => data.specs.includes(hito);
  interface Tracking {
    issue: IssueRecord;
    read: TrackingResult;
  }
  const trackings = new Map<number, Tracking>();
  for (const { issue: item, hito } of [...trackingIssues].sort(
    (a, b) => a.issue.number - b.issue.number,
  )) {
    if (exists(hito) && !trackings.has(hito)) {
      trackings.set(hito, {
        issue: item,
        read: readTracking(item.body, hito, `Seguimiento del hito ${hito} (#${item.number})`),
      });
    }
  }
  const activeSet = new Set<number>();
  for (const [hito, { issue: item, read }] of trackings) {
    if (item.open || (read.kind === "ok" && read.rows.some((row) => row.state !== "hecha"))) {
      activeSet.add(hito);
    }
  }
  for (const { issue: item, mark } of tasks.values()) {
    if (item.open && exists(mark.hito)) {
      activeSet.add(mark.hito);
    }
  }
  const active = [...activeSet].sort((a, b) => a - b);
  // What cannot be read in the table of an active hito is reported (the whole table, or only its rows that
  // do not have the form); that of a hito long closed is not.
  for (const hito of active) {
    for (const text of trackings.get(hito)?.read.problems ?? []) {
      problem(text);
    }
  }
  /** The readable rows of the tracking table of an active hito, all of them (hito and correction). */
  const rowsOfHito = (hito: number): TrackingRow[] | null => {
    const read = trackings.get(hito)?.read;
    return read?.kind === "ok" ? read.rows : null;
  };
  /**
   * Is the table of a hito read whole? With a row that is not understood the others are still read, but what
   * depends on ALL the rows (the last task of the hito is the proof; how many tasks are running) is not
   * decided: a missing row would make it look done or free.
   */
  const wholeTable = (hito: number): boolean => {
    const read = trackings.get(hito)?.read;
    return read?.kind === "ok" && read.problems.length === 0;
  };
  /**
   * Is the row of the tracking table of a hito one of the tasks of this milestone? A task not published yet
   * (`T-NN` alone) has no issue, so it is one of the hito itself, never of its correction.
   */
  const rowInMilestone = (row: TrackingRow, hito: number, milestoneNumber: number): boolean =>
    row.issue === null
      ? hitoMilestones.get(hito)?.milestone.number === milestoneNumber
      : issueByNumber.get(row.issue)?.milestone?.number === milestoneNumber;

  // A hito is CLOSED when its closing pull request, `chore/hN-cierre`, is merged (Menairos never closes the
  // milestone of a hito, so an open milestone says nothing).
  const closedHitos = new Set<number>();
  for (const item of data.pulls) {
    const closing = /^chore\/h(\d+)-cierre$/.exec(item.headRef);
    if (
      closing !== null &&
      item.mergedAt !== null &&
      trusted(item.author) &&
      item.headRepo === repo.toLowerCase()
    ) {
      closedHitos.add(Number(closing[1]));
    }
  }

  // ---- The hito in progress (milestone_status): the lowest active hito that is not closed; a closed one with
  // its correction published and a task of it not done counts as its correction, in its place ----------
  let current: Hito | null = null;
  for (const hito of active) {
    const own = hitoMilestones.get(hito);
    if (!closedHitos.has(hito)) {
      current = own ?? null;
      if (current === null) {
        problem(
          `Hito ${hito}: no se encuentra su milestone «Hito ${hito} — título», publicado por el dueño del repo.`,
        );
      }
      break;
    }
    const correction = corrections.get(hito);
    if (
      correction !== undefined &&
      rowsOfHito(hito)?.some(
        (row) => row.state !== "hecha" && rowInMilestone(row, hito, correction.milestone.number),
      ) === true
    ) {
      current = correction;
      break;
    }
  }

  let tracking: IssueRecord | null = null;
  let rows: TrackingRow[] | null = null;
  if (current !== null) {
    const shown = current;
    tracking = trackings.get(shown.hito)?.issue ?? null;
    // The rows of this hito: those whose issue is in its milestone (a correction has only its own).
    rows =
      rowsOfHito(shown.hito)?.filter((row) =>
        rowInMilestone(row, shown.hito, shown.milestone.number),
      ) ?? null;
  }
  // The row of an issue in any tracking table: the first one, as a search in order would find it.
  const rowByIssue = new Map<number, TrackingRow>();
  for (const { read } of trackings.values()) {
    for (const row of read.kind === "ok" ? read.rows : []) {
      if (row.issue !== null && !rowByIssue.has(row.issue)) {
        rowByIssue.set(row.issue, row);
      }
    }
  }
  const rowOf = (issue: number) => rowByIssue.get(issue);

  // The pull request of a task (`is_own_pull`): one of the App or the owner, from the branch of the task
  // (the `Rama` of its issue) in this same repo; never by a «Closes #N» of its body.
  const ownPulls = new Map<number, PullRecord[]>();
  for (const [number, { fields }] of tasks) {
    ownPulls.set(
      number,
      fields.branch === null
        ? []
        : data.pulls.filter(
            (item) =>
              item.headRef === fields.branch &&
              item.headRepo === repo.toLowerCase() &&
              trusted(item.author),
          ),
    );
  }
  /** The tasks a pull request is the own pull request of. */
  const tasksOfPull = (item: PullRecord): number[] =>
    [...ownPulls].flatMap(([number, own]) => (own.includes(item) ? [number] : []));

  /** The pull requests of a task: its own, and the one its row names in «Paso». */
  const pullsOf = (issue: number): PullRecord[] => {
    const named = Number(/PR #(\d+)/.exec(rowOf(issue)?.step ?? "")?.[1]);
    const own = ownPulls.get(issue) ?? [];
    return [...own, ...data.pulls.filter((item) => item.number === named && !own.includes(item))];
  };

  /**
   * The pull request that shows next to a task: its own, or the one its «Paso» names. The open one
   * first, then the merged one, then the closed one; the latest of each.
   */
  const pullOfTask = (issue: number, step: string): ProjectPull | null => {
    const named = Number(/PR #(\d+)/.exec(step)?.[1]);
    const own = ownPulls.get(issue) ?? [];
    const rank = (item: PullRecord) => (item.open ? 0 : item.mergedAt !== null ? 1 : 2);
    const best = data.pulls
      .filter((item) => own.includes(item) || item.number === named)
      .sort((a, b) => rank(a) - rank(b) || b.number - a.number)[0];
    return best === undefined
      ? null
      : {
          number: best.number,
          url: pullUrl(best.number),
          state: best.open ? "open" : best.mergedAt !== null ? "merged" : "closed",
        };
  };

  const items: Built[] = [];
  const add = (
    type: TocaType,
    fields: {
      what: string;
      reference: string;
      shortReference: string;
      url: string;
      since: string;
      approximate: boolean;
      /** The command with the reason there is none; `null` for a kind that has no command by design. */
      built: BuiltCommand | null;
      note: string;
      subjects: number[];
    },
  ) => {
    const command = fields.built?.command ?? null;
    // With real values there is a command and the note of the table; without them, the note says why.
    const note =
      fields.built !== null && command === null
        ? `Sin orden: ${fields.built.why ?? "faltan valores reales"}`
        : fields.note;
    items.push({
      type,
      label: LABELS[type],
      repo,
      what: fields.what,
      reference: fields.reference,
      shortReference: fields.shortReference,
      url: fields.url,
      since: fields.since,
      command,
      note: fields.approximate ? `${note} · ${NOTE_APPROXIMATE}` : note,
      subjects: fields.subjects,
    });
  };

  // ---- Escalado: an issue or PR of the App, open, with `necesita-pedro` ---------------------------
  for (const item of data.issues) {
    if (
      !item.open ||
      !trusted(item.author) ||
      unreadable.has(item.number) ||
      !item.labels.includes("necesita-pedro")
    ) {
      continue;
    }
    const labeledAt = latest(
      data.events
        .filter((event) => event.issue === item.number && event.label === "necesita-pedro")
        .map((event) => event.at),
    );
    const task = tasks.get(item.number);
    const pullRecord = item.isPull
      ? data.pulls.find((entry) => entry.number === item.number)
      : undefined;
    add("escalado", {
      what: item.isPull
        ? `Responde al escalado del PR «${shorten(item.title, 80)}»`
        : `Responde al escalado: ${shorten(item.title, 100)}`,
      reference: item.isPull
        ? `PR #${item.number}`
        : task === undefined
          ? `#${item.number}`
          : `${task.mark.task} · #${item.number}`,
      shortReference: item.isPull ? `PR #${item.number}` : (task?.mark.task ?? `#${item.number}`),
      url: item.isPull ? pullUrl(item.number) : issueUrl(item.number),
      since: labeledAt ?? item.updatedAt,
      approximate: labeledAt === null,
      built: escalationCommand(repo, item.number),
      note: "Antes, contesta en el issue",
      subjects: [item.number, ...(pullRecord === undefined ? [] : tasksOfPull(pullRecord))],
    });
  }

  // ---- PR retenido and Cierre listo: open PRs of the App ------------------------------------------
  for (const item of data.pulls) {
    if (!item.open || !trusted(item.author)) {
      continue;
    }
    const checks = latestByName(data.checks[item.number] ?? []);
    const closing = /^chore\/h(\d+)-cierre$/.exec(item.headRef);
    if (closing !== null) {
      const ended = checks.map((check) => check.completedAt);
      if (checks.length === 0 || !checks.every((check) => check.status === "completed")) {
        continue;
      }
      const since = latest(ended);
      if (since === null) {
        continue;
      }
      add("cierre", {
        what: `Revisa el informe del hito ${closing[1]} y apruébalo`,
        reference: `PR #${item.number}`,
        shortReference: `PR #${item.number}`,
        url: pullUrl(item.number),
        since,
        approximate: false,
        built: closingViewCommand(repo, item.number),
        note: `Marca el informe; después, \`/menairos:cerrar-hito ${closing[1]} --aprobar\``,
        subjects: [item.number],
      });
      continue;
    }
    const policy = checks.find((check) => check.name === "politica" && check.appSlug === APP_SLUG);
    const review = checks.find((check) => check.name === "revision" && check.appSlug === APP_SLUG);
    const ci = checks.find((check) => check.name === "ci");
    const held =
      policy !== undefined &&
      policy.status === "completed" &&
      policy.conclusion === "failure" &&
      (policy.title ?? "").startsWith("Retenido");
    if (
      !held ||
      review === undefined ||
      ci === undefined ||
      !isGreen(review) ||
      !isGreen(ci) ||
      !checks.filter(isCodeql).every(isGreen)
    ) {
      continue;
    }
    const since = policy.completedAt ?? policy.startedAt;
    if (since === null) {
      continue;
    }
    const reason = (policy.title ?? "").replace(/^Retenido:?\s*/, "");
    add("retenido", {
      what: `Aprueba o rechaza el PR «${shorten(item.title, 80)}»${reason === "" ? "" : `: ${shorten(reason, 100)}`}`,
      reference: `PR #${item.number}`,
      shortReference: `PR #${item.number}`,
      url: pullUrl(item.number),
      since,
      approximate: false,
      built: approvalCommand(
        repo,
        item.number,
        item.headSha,
        item.labels.includes("aprobado-pedro"),
      ),
      note: `Cabeza ${item.headSha}, checks en verde`,
      subjects: [item.number, ...tasksOfPull(item)],
    });
  }

  // ---- Prueba del director ------------------------------------------------------------------------
  // Of any active hito, not only of the one in progress: the other tasks are the rows of the tracking
  // table of its hito whose issue is in the same milestone (a correction has its own).
  for (const { issue: item, mark } of tasks.values()) {
    const trackingOfTask = trackings.get(mark.hito)?.issue;
    const hitoRows = rowsOfHito(mark.hito);
    const inMilestoneOfHito = [hitoMilestones.get(mark.hito), corrections.get(mark.hito)].some(
      (hito) => hito !== undefined && hito.milestone.number === item.milestone?.number,
    );
    if (
      !item.open ||
      !inMilestoneOfHito ||
      trackingOfTask === undefined ||
      hitoRows === null ||
      !wholeTable(mark.hito) ||
      !/^T-\d+ · Prueba del director$/.test(item.title)
    ) {
      continue;
    }
    const others = hitoRows.filter(
      (row) =>
        row.issue !== item.number &&
        item.milestone !== null &&
        rowInMilestone(row, mark.hito, item.milestone.number),
    );
    if (!others.every((row) => row.state === "hecha")) {
      continue;
    }
    const merged = others.flatMap((row) =>
      row.issue === null
        ? []
        : pullsOf(row.issue)
            .filter((entry) => trusted(entry.author))
            .map((entry) => entry.mergedAt),
    );
    const mergedAt = latest(merged);
    add("prueba", {
      what: `Prueba el hito ${mark.hito} y cierra la tarea si está bien`,
      reference: `${mark.task} · #${item.number}`,
      shortReference: mark.task,
      url: issueUrl(item.number),
      since: mergedAt ?? trackingOfTask.updatedAt,
      approximate: mergedAt === null,
      built: closeIssueCommand(repo, item.number),
      note: "Cuando la hayas probado",
      subjects: [item.number],
    });
  }

  // ---- Parada ------------------------------------------------------------------------------------
  const notices: RepoNotice[] = [];
  if (data.pause === "unreadable") {
    notices.push({
      code: "pausa-ilegible",
      title: "No se pudo leer la pausa",
      details: ["No se muestran las paradas de tareas pendientes de este proyecto."],
    });
  } else if (data.pause === "invalid") {
    notices.push({
      code: "pausa-ilegible",
      title: "Pausa ilegible",
      details: [
        "MENAIROS_PAUSA no está vacía ni vale 1: Menairos la trata como una pausa.",
        "No se muestran las paradas de tareas pendientes de este proyecto.",
      ],
    });
  }
  const runs = data.runs;
  if (runs !== null && !runs.some((run) => run.status !== "completed")) {
    const lastRun = latest(runs.map((run) => run.updatedAt));
    const stuck = (since: string) => now - time(since) >= STUCK_MS;
    // En curso: an issue of a launchable task with `en-curso`, without `necesita-pedro` and without an
    // open PR of its branch. The sweep (`repaso.yml`) recovers it, not the orchestrator. A task that is
    // manual, didactic, local or for Codex is led by Pedro: its `en-curso` is no stop.
    for (const { issue: item, mark, launchable } of tasks.values()) {
      if (
        !item.open ||
        !launchable ||
        !item.labels.includes("en-curso") ||
        item.labels.includes("necesita-pedro")
      ) {
        continue;
      }
      if (pullsOf(item.number).some((entry) => entry.open)) {
        continue;
      }
      const since = latest([lastRun, lastCommentOn(item.number)]);
      const approximate = since === null;
      if (!stuck(since ?? item.createdAt)) {
        continue;
      }
      add("parada", {
        what: `${mark.task} está en curso, sin PR ni ejecución viva`,
        reference: `${mark.task} · #${item.number}`,
        shortReference: mark.task,
        url: issueUrl(item.number),
        since: since ?? item.createdAt,
        approximate,
        built: sweepCommand(repo),
        note: "Relanza el repaso",
        subjects: [item.number],
      });
    }
    // Pendiente (orchestrator.py, `decide`): the first `pendiente` row with step `lista` of a launchable
    // task, if there are fewer launchable tasks in progress than `autonomia.paralelismo` allows, no
    // pause (not even an unreadable one), the budget of today is not spent and nothing is alive.
    const launchableTask = (issue: number | null) =>
      issue !== null && tasks.get(issue)?.launchable === true;
    const running = new Set<number>([
      ...(rows ?? []).flatMap((row) =>
        row.state === "en curso" && row.issue !== null && launchableTask(row.issue)
          ? [row.issue]
          : [],
      ),
      ...[...tasks.values()].flatMap(({ issue: item, launchable }) =>
        item.open && launchable && item.labels.includes("en-curso") ? [item.number] : [],
      ),
    ]);
    const today = new Date(now).toISOString().slice(0, 10);
    const budgetSpent = tracking !== null && readBudgetDays(tracking.body).includes(today);
    if (
      current !== null &&
      tracking !== null &&
      rows !== null &&
      wholeTable(current.hito) &&
      data.pause === "off" &&
      !budgetSpent &&
      running.size < data.config.parallelism
    ) {
      const ready = rows.filter(
        (row) => row.state === "pendiente" && row.step === "lista" && launchableTask(row.issue),
      );
      const first = ready[0];
      const firstIssue = first?.issue ?? null;
      if (first !== undefined && firstIssue !== null) {
        const since = latest([lastRun, lastCommentOn(tracking.number)]);
        if (stuck(since ?? tracking.createdAt)) {
          add("parada", {
            what:
              ready.length === 1
                ? `${first.task} puede empezar y nada la ha arrancado`
                : `${first.task} puede empezar y nada la ha arrancado (y ${ready.length - 1} más)`,
            reference: `${first.task} · #${firstIssue}`,
            shortReference: first.task,
            url: issueUrl(firstIssue),
            since: since ?? tracking.createdAt,
            approximate: since === null,
            built: orchestratorCommand(repo),
            note: "Relanza el orquestador",
            subjects: [firstIssue],
          });
        }
      }
    }
  }

  // ---- El director pregunta -----------------------------------------------------------------------
  const next = data.director.next;
  if (next !== null) {
    const question = readDirectorQuestion(next.text);
    if (question.kind === "bad") {
      problem(
        `siguiente.md: la línea «${question.line}» no es «- **Esperando a Pedro:** pregunta».`,
      );
    } else if (question.kind === "ok") {
      if (next.changedAt === null) {
        problem("siguiente.md: no se pudo saber cuándo cambió por última vez.");
      } else {
        const order = directorCommand(folder);
        add("director", {
          what: shorten(question.value, 300),
          reference: "siguiente.md",
          shortReference: "Director",
          url: `https://github.com/${repo}/blob/director/docs/director/siguiente.md`,
          since: next.changedAt,
          approximate: false,
          built: { command: order.command, why: null },
          note: order.note,
          subjects: [],
        });
      }
    }
  }

  // ---- Otro: a row «esperando a Pedro» or «local pendiente» that is none of the above --------------------
  // Of every active hito, not only of the one in progress. Its note is the «Paso» of the row; for a task
  // that waits for the laptop, the order to launch it.
  const taken = new Set(items.flatMap((item) => item.subjects));
  for (const hito of active) {
    const trackingOfHito = trackings.get(hito)?.issue;
    for (const row of rowsOfHito(hito) ?? []) {
      if (
        trackingOfHito === undefined ||
        (row.state !== "esperando a Pedro" && row.state !== "local pendiente") ||
        (row.issue !== null && taken.has(row.issue))
      ) {
        continue;
      }
      const commentedAt = latest(
        appComments
          .filter((entry) => entry.task === row.task && entry.hito === hito)
          .map((entry) => entry.comment.createdAt),
      );
      const title = row.issue === null ? undefined : issueByNumber.get(row.issue)?.title;
      add("otro", {
        what: `Te espera ${shorten(title ?? row.task, 100)}`,
        reference: `${row.task} · seguimiento #${trackingOfHito.number}`,
        shortReference: row.task,
        url: issueUrl(trackingOfHito.number),
        since: commentedAt ?? trackingOfHito.updatedAt,
        approximate: commentedAt === null,
        built: null,
        note:
          row.state === "local pendiente" && row.issue !== null
            ? `Lánzala con \`/implementar ${row.issue}\` en local`
            : row.step,
        subjects: row.issue === null ? [] : [row.issue],
      });
    }
  }

  // ---- The project: hito in progress, tasks, sessions and closed hitos ------------------------------
  const project = buildProject();

  function buildProject(): ProjectView {
    const tasks: ProjectTask[] = (rows ?? []).map((row) => {
      const issueRecord = row.issue === null ? undefined : issueByNumber.get(row.issue);
      return {
        id: row.task,
        title: (issueRecord?.title ?? row.task).replace(/^T-\d+ · /, ""),
        state: row.state,
        step: row.step,
        sessions: row.sessions,
        time: row.time,
        issue: row.issue === null ? null : { number: row.issue, url: issueUrl(row.issue) },
        pull: row.issue === null ? null : pullOfTask(row.issue, row.step),
      };
    });

    let limit: number | null = null;
    if (data.director.tracking !== null) {
      const read = readDirectorTracking(data.director.tracking);
      if (read.kind === "bad") {
        problem(
          `seguimiento.json: «${read.line}» no es un objeto cuyo «hito» (si lo lleva) sea un número entero desde 0 y cuyo «limite_sesiones» (si lo lleva) sea un número entero mayor que 0.`,
        );
      } else if (
        read.kind === "ok" &&
        (read.value.hito === null || read.value.hito === current?.hito)
      ) {
        limit = read.value.limit;
      }
    }
    const sessions =
      rows === null ? null : { spent: rows.reduce((total, row) => total + row.sessions, 0), limit };

    const closed: ClosedMilestone[] = [];
    for (const release of data.releases) {
      if (!trusted(release.author) || release.draft) {
        continue;
      }
      const read = readClosingRelease(release.tag, release.body);
      if (read.kind === "bad") {
        problem(
          `Release ${release.tag}: su cuerpo no empieza por «Cierre del hito N: título» («${read.line}»).`,
        );
      } else if (read.kind === "ok") {
        if (release.date === null) {
          problem(`Release ${release.tag}: no tiene fecha de publicación.`);
          continue;
        }
        closed.push({
          version: read.value.version,
          number: read.value.hito,
          title: read.value.title,
          date: release.date,
          url: `https://github.com/${repo}/releases/tag/${read.value.version}`,
        });
      }
    }
    closed.sort(
      (a, b) =>
        time(b.date) - time(a.date) || b.number - a.number || (a.version < b.version ? 1 : -1),
    );

    return {
      milestone:
        current === null
          ? null
          : { number: current.hito, title: current.title, correction: current.correction },
      tasks,
      sessions,
      closed,
    };
  }

  // ---- The notices of the project ------------------------------------------------------------------
  if (problems.length > 0) {
    const shown = problems.slice(0, MAX_PROBLEMS);
    if (problems.length > MAX_PROBLEMS) {
      shown.push(`Y ${problems.length - MAX_PROBLEMS} más.`);
    }
    notices.unshift({
      code: "formato-no-reconocido",
      title: "Formato de Menairos no reconocido",
      details: shown,
    });
  }

  return {
    items: sortItems(items).map(({ subjects: _subjects, ...item }) => item),
    notices,
    project,
  };
}

/**
 * From what waits longest to what waits least. A tie keeps the order of the table, then the order of
 * the repos in the list (`order`), then the reference.
 */
export function sortItems<T extends TocaItem>(items: T[], order?: Map<string, number>): T[] {
  const position = (repo: string) => order?.get(repo) ?? 0;
  return [...items].sort(
    (a, b) =>
      time(a.since) - time(b.since) ||
      TOCA_TYPES.indexOf(a.type) - TOCA_TYPES.indexOf(b.type) ||
      position(a.repo) - position(b.repo) ||
      a.reference.localeCompare(b.reference, "es", { numeric: true }),
  );
}
