// The interpreter of Menairos 3.2.1 (diseno.md, «Intérprete de Menairos 3.2.1»): it turns what was read
// of a repo into «lo que le toca a Pedro» and into the warnings of the project. It is the only module
// that knows labels, marks, the tracking issue and the `director` branch; if Menairos changes, only this
// and `menairos-formats.ts` change. It reads nothing and writes nothing: it takes a `RepoData`, so the
// command of an item and the item itself come from the same read.
//
// Only what the App publishes counts (`isApp`), and from the `director` branch, `docs/director/`. What
// has the look of Menairos but not its form is reported, never guessed, and makes no item.
import type { RepoNotice, TocaItem, TocaType } from "../shared/api.ts";
import { TOCA_TYPES } from "../shared/api.ts";
import {
  approvalCommand,
  type BuiltCommand,
  closeIssueCommand,
  closingViewCommand,
  directorCommand,
  escalationCommand,
  orchestratorCommand,
} from "./commands.ts";
import {
  APP_SLUG,
  isApp,
  readCommentMark,
  readDirectorQuestion,
  readMilestoneMark,
  readMilestoneTitle,
  readTaskMark,
  readTracking,
  type TaskMark,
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

export interface Interpretation {
  items: TocaItem[];
  notices: RepoNotice[];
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
}

interface Hito {
  milestone: MilestoneRecord;
  hito: number;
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

/** The issues a text closes: «Closes #N», «Fixes #N», «Resolves #N». */
function closes(body: string): number[] {
  return [...body.matchAll(/\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s+#(\d+)\b/gi)].map(
    (match) => Number(match[1]),
  );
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

  // ---- What the App published: tasks, tracking issues and comments -------------------------------
  const issueByNumber = new Map(data.issues.map((item) => [item.number, item]));
  const tasks = new Map<number, Task>();
  const trackingIssues: { issue: IssueRecord; hito: number }[] = [];
  const unreadable = new Set<number>();
  for (const item of data.issues) {
    if (!isApp(item.author) || item.isPull) {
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
      tasks.set(item.number, { issue: item, mark: mark.value });
    }
  }

  const appComments: { comment: CommentRecord; task: string; hito: number }[] = [];
  for (const comment of data.comments) {
    if (!isApp(comment.author)) {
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

  // ---- The hito in progress and its tracking table ------------------------------------------------
  const hitos: Hito[] = [];
  for (const milestone of data.milestones) {
    if (!milestone.open) {
      continue;
    }
    const mark = readMilestoneMark(milestone.description);
    if (mark.kind === "none") {
      continue;
    }
    const title = readMilestoneTitle(milestone.title);
    if (mark.kind === "bad") {
      problem(
        `Milestone «${shorten(milestone.title, 40)}»: la marca «${mark.line}» no es la de 3.2.1.`,
      );
    } else if (title === null || title.hito !== mark.value.hito) {
      problem(
        `Milestone «${shorten(milestone.title, 40)}»: su título no es «Hito N — título» ni «Hito N.1 — Corrección», o no es el de su marca.`,
      );
    } else {
      hitos.push({ milestone, hito: title.hito, correction: title.correction });
    }
  }
  hitos.sort(
    (a, b) =>
      a.hito - b.hito ||
      Number(a.correction) - Number(b.correction) ||
      a.milestone.number - b.milestone.number,
  );
  const current = hitos[0] ?? null;

  let tracking: IssueRecord | null = null;
  let rows: TrackingRow[] | null = null;
  if (current !== null) {
    tracking =
      trackingIssues
        .filter((entry) => entry.hito === current.hito)
        .sort((a, b) => a.issue.number - b.issue.number)[0]?.issue ?? null;
    if (tracking !== null) {
      const read = readTracking(
        tracking.body,
        current.hito,
        `Seguimiento del hito ${current.hito} (#${tracking.number})`,
      );
      if (read.kind === "ok") {
        // The rows of this hito: those whose issue is in its milestone (a correction has only its own).
        rows = read.rows.filter(
          (row) => issueByNumber.get(row.issue)?.milestone?.number === current.milestone.number,
        );
      } else {
        for (const text of read.problems) {
          problem(text);
        }
      }
    }
  }
  const rowOf = (issue: number) => rows?.find((row) => row.issue === issue);

  /** The pull requests of an issue: those that close it, or the one its row names in «Paso». */
  const pullsOf = (issue: number): PullRecord[] => {
    const named = Number(/PR #(\d+)/.exec(rowOf(issue)?.step ?? "")?.[1]);
    return data.pulls.filter((item) => closes(item.body).includes(issue) || item.number === named);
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
      !isApp(item.author) ||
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
      subjects: [item.number, ...closes(pullRecord?.body ?? "")],
    });
  }

  // ---- PR retenido and Cierre listo: open PRs of the App ------------------------------------------
  for (const item of data.pulls) {
    if (!item.open || !isApp(item.author)) {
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
      subjects: [item.number, ...closes(item.body)],
    });
  }

  // ---- Prueba del director ------------------------------------------------------------------------
  if (current !== null && tracking !== null && rows !== null) {
    for (const { issue: item, mark } of tasks.values()) {
      if (
        !item.open ||
        item.milestone?.number !== current.milestone.number ||
        !/^T-\d+ · Prueba del director$/.test(item.title)
      ) {
        continue;
      }
      const others = rows.filter((row) => row.issue !== item.number);
      if (!others.every((row) => row.state === "hecha")) {
        continue;
      }
      const merged = others.flatMap((row) =>
        pullsOf(row.issue)
          .filter((entry) => isApp(entry.author))
          .map((entry) => entry.mergedAt),
      );
      const mergedAt = latest(merged);
      add("prueba", {
        what: `Prueba el hito ${current.hito} y cierra la tarea si está bien`,
        reference: `${mark.task} · #${item.number}`,
        shortReference: mark.task,
        url: issueUrl(item.number),
        since: mergedAt ?? tracking.updatedAt,
        approximate: mergedAt === null,
        built: closeIssueCommand(repo, item.number),
        note: "Cuando la hayas probado",
        subjects: [item.number],
      });
    }
  }

  // ---- Parada ------------------------------------------------------------------------------------
  const notices: RepoNotice[] = [];
  if (data.pause === "unreadable") {
    notices.push({
      code: "pausa-ilegible",
      title: "No se pudo leer la pausa",
      details: ["No se muestran las paradas de tareas pendientes de este proyecto."],
    });
  }
  const runs = data.runs;
  if (runs !== null && !runs.some((run) => run.status !== "completed")) {
    const lastRun = latest(runs.map((run) => run.updatedAt));
    const stuck = (since: string) => now - time(since) >= STUCK_MS;
    // En curso: an issue with `en-curso`, without an open PR.
    for (const { issue: item, mark } of tasks.values()) {
      if (!item.open || !item.labels.includes("en-curso")) {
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
        built: orchestratorCommand(repo),
        note: "Relanza el orquestador",
        subjects: [item.number],
      });
    }
    // Pendiente: tasks that could start, with nothing in progress, no pause and nothing alive.
    const inProgress =
      rows?.some((row) => row.state === "en curso" || row.state === "en revisión") === true ||
      [...tasks.values()].some(({ issue: item }) => item.open && item.labels.includes("en-curso"));
    if (
      current !== null &&
      tracking !== null &&
      rows !== null &&
      data.pause === "off" &&
      !inProgress
    ) {
      const ready = rows.filter((row) => row.state === "pendiente" && row.step === "lista");
      const first = ready[0];
      if (first !== undefined) {
        const since = latest([lastRun, lastCommentOn(tracking.number)]);
        if (stuck(since ?? tracking.createdAt)) {
          add("parada", {
            what:
              ready.length === 1
                ? `${first.task} puede empezar y nada la ha arrancado`
                : `${first.task} puede empezar y nada la ha arrancado (y ${ready.length - 1} más)`,
            reference: `${first.task} · #${first.issue}`,
            shortReference: first.task,
            url: issueUrl(first.issue),
            since: since ?? tracking.createdAt,
            approximate: since === null,
            built: orchestratorCommand(repo),
            note: "Relanza el orquestador",
            subjects: [first.issue],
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

  // ---- Otro: a row «esperando a Pedro» that is none of the above -----------------------------------
  if (current !== null && tracking !== null && rows !== null) {
    const taken = new Set(items.flatMap((item) => item.subjects));
    for (const row of rows) {
      if (row.state !== "esperando a Pedro" || taken.has(row.issue)) {
        continue;
      }
      const commentedAt = latest(
        appComments
          .filter((entry) => entry.task === row.task && entry.hito === current.hito)
          .map((entry) => entry.comment.createdAt),
      );
      add("otro", {
        what: `Te espera ${shorten(issueByNumber.get(row.issue)?.title ?? row.task, 100)}`,
        reference: `${row.task} · seguimiento #${tracking.number}`,
        shortReference: row.task,
        url: issueUrl(tracking.number),
        since: commentedAt ?? tracking.updatedAt,
        approximate: commentedAt === null,
        built: null,
        note: row.step,
        subjects: [row.issue],
      });
    }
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

  return { items: sortItems(items).map(({ subjects: _subjects, ...item }) => item), notices };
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
