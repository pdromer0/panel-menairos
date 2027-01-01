// The formats of Menairos 3.2.1 that the panel understands (hito-1.md, «Formatos de Menairos 3.2.1»):
// the marks of tasks, comments and milestones, the title of a milestone and the tracking table. This
// is the only place that knows them. What does not have the exact form is `bad`, never guessed.
import { TASK_STATES, type TaskState } from "../shared/api.ts";

/** The GitHub App of Menairos: only what it publishes counts. */
export const APP_LOGIN = "menairos-agente[bot]";
export const APP_TYPE = "Bot";
/** The slug of the App in the checks (`app.slug`). */
export const APP_SLUG = "menairos-agente";

export interface Author {
  login: string;
  type: string;
}

export function isApp(author: Author): boolean {
  return author.login === APP_LOGIN && author.type === APP_TYPE;
}

/** The owner of a repo written `owner/repo`. */
export function ownerOf(repo: string): string {
  return repo.split("/")[0] ?? "";
}

/**
 * What Menairos 3.2.1 believes (`is_trusted`): the App, and the owner of the repo (its login, of type
 * `User`), who publishes the issues of task and the milestones with `menairos spec publicar`. Anyone else
 * does not count, even with the marks of Menairos. GitHub does not tell logins apart by case.
 */
export function isTrusted(author: Author, owner: string): boolean {
  return (
    isApp(author) ||
    (author.type === "User" &&
      author.login !== "" &&
      author.login.toLowerCase() === owner.toLowerCase())
  );
}

/** What looking for a mark in a text can give. */
export type MarkResult<T> =
  | { kind: "none" }
  | { kind: "ok"; value: T }
  /** It starts like a mark of Menairos but does not have its form. */
  | { kind: "bad"; line: string };

const HASH = "[0-9a-f]{16}";
const COMMENT_KINDS = [
  "sesion",
  "escalado",
  "metricas",
  "fallo",
  "revision",
  "reserva",
  "fusion",
  "seguimiento",
  "aviso",
  "lanzamiento",
  "recordatorio",
];

const COMMENT_MARK = new RegExp(
  `^<!-- menairos:comentario tipo=(${COMMENT_KINDS.join("|")}) hito=(\\d+) tarea=(T-\\d+|cierre) papel=([a-z-]+) intento=(\\d+) ejecucion=(\\d+) huella=(${HASH}) -->$`,
);
const TASK_MARK = new RegExp(
  `^<!-- menairos:tarea=(T-\\d+) hito=(\\d+)(?: modo=([a-z]+))? huella=(${HASH}(?:\\.${HASH})*) -->$`,
);
const MILESTONE_MARK = new RegExp(`^<!-- menairos:publicado hito=(\\d+) huella=(${HASH}) -->$`);

function lines(text: string): string[] {
  return text.replaceAll("\r\n", "\n").split("\n");
}

function shorten(text: string): string {
  return text.length > 80 ? `${text.slice(0, 80)}…` : text;
}

export interface CommentMark {
  kind: string;
  hito: number;
  /** `T-NN` or `cierre`. */
  task: string;
  role: string;
}

/** The mark of a comment or of the body of an issue of the App: its first line, whole. */
export function readCommentMark(body: string): MarkResult<CommentMark> {
  const first = (lines(body)[0] ?? "").trimEnd();
  // Only a first line that claims to be a comment mark can be a bad one: another mark of Menairos (the
  // task's) is not read here, and `readTaskMark` looks at it.
  if (!first.startsWith("<!-- menairos:comentario")) {
    return { kind: "none" };
  }
  const match = COMMENT_MARK.exec(first);
  if (match === null) {
    return { kind: "bad", line: shorten(first) };
  }
  return {
    kind: "ok",
    value: {
      kind: match[1] ?? "",
      hito: Number(match[2]),
      task: match[3] ?? "",
      role: match[4] ?? "",
    },
  };
}

export interface TaskMark {
  /** `T-NN`. */
  task: string;
  hito: number;
  mode: string | null;
}

/**
 * The lines of a body that are not inside a fenced code block (``` or ~~~, as in Markdown): Menairos
 * reads its marks and its fields only out of them (`find_markers`).
 */
function outsideCode(body: string): string[] {
  const kept: string[] = [];
  let fence: { char: string; size: number } | null = null;
  for (const line of lines(body)) {
    const edge = /^ {0,3}(`{3,}|~{3,})/.exec(line);
    if (fence === null) {
      // In Markdown a fence of backticks cannot have a backtick in its info string: that line is text.
      const opens =
        edge !== null && !(edge[1]?.[0] === "`" && line.slice(edge[0].length).includes("`"));
      if (edge !== null && opens) {
        fence = { char: edge[1]?.[0] ?? "`", size: edge[1]?.length ?? 3 };
        continue;
      }
      kept.push(line);
    } else if (
      edge !== null &&
      edge[1]?.[0] === fence.char &&
      (edge[1]?.length ?? 0) >= fence.size &&
      line.slice(edge[0].length).trim() === ""
    ) {
      fence = null;
    }
  }
  return kept;
}

/**
 * The mark of a task: a whole line anywhere in the body of its issue, outside the code blocks (it does not
 * have to be the last one). One that does not have the form, or a second one, is `bad`.
 */
export function readTaskMark(body: string): MarkResult<TaskMark> {
  const marked = outsideCode(body)
    .map((line) => line.trimEnd())
    .filter((line) => line.startsWith("<!-- menairos:tarea"));
  if (marked.length === 0) {
    return { kind: "none" };
  }
  const line = marked[0] ?? "";
  const match = TASK_MARK.exec(line);
  if (marked.length !== 1 || match === null) {
    return { kind: "bad", line: shorten(line) };
  }
  return {
    kind: "ok",
    value: { task: match[1] ?? "", hito: Number(match[2]), mode: match[3] ?? null },
  };
}

/** What the «Datos» lines of the body of an issue of task say (`task_issues.py`, `_content`). */
export interface TaskFields {
  /** The `- **Rama:** \`RAMA\`` line: the branch of the task. */
  branch: string | null;
  /** `true` if `- **La hace:**` says Codex. */
  byCodex: boolean;
  /** `true` if `- **Necesita el portátil:**` says «sí». */
  local: boolean;
}

/** The fields of the «Datos» of a task; a line that is not there says nothing (`null`, or `false`). */
export function readTaskFields(body: string): TaskFields {
  const text = outsideCode(body).map((line) => line.trimEnd());
  const field = (name: string): string | null => {
    for (const line of text) {
      const match = new RegExp(`^- \\*\\*${name}:\\*\\* *(\\S.*)$`).exec(line);
      if (match !== null) {
        return match[1] ?? null;
      }
    }
    return null;
  };
  const branch = /^`([^`\s]+)`$/.exec(field("Rama") ?? "")?.[1] ?? null;
  return {
    branch,
    byCodex: (field("La hace") ?? "").toLowerCase().startsWith("codex"),
    local: /^s[ií]$/i.test((field("Necesita el portátil") ?? "").trim()),
  };
}

export const TASK_MODES = ["manual", "didactico", "automatico"] as const;

/**
 * The mode of a task (`effective_mode`): the only `modo:*` label; without one, the `modo=` of its mark;
 * without it, the default of `menairos.toml`. With two `modo:*` labels, none (`null`).
 */
export function effectiveMode(
  labels: string[],
  markMode: string | null,
  defaultMode: string,
): string | null {
  const byLabel = labels.flatMap((label) => (label.startsWith("modo:") ? [label.slice(5)] : []));
  if (byLabel.length > 1) {
    return null;
  }
  return byLabel[0] ?? markMode ?? defaultMode;
}

export interface MenairosConfig {
  /** `modo.defecto`. */
  defaultMode: string;
  /** `autonomia.paralelismo`: how many tasks run at once. */
  parallelism: number;
}

export const DEFAULT_CONFIG: MenairosConfig = { defaultMode: "automatico", parallelism: 1 };

/** The `value` of a TOML line without its comment; `null` if there is no `key = value`. */
function tomlValue(line: string, key: string): string | null {
  const match = new RegExp(`^${key}\\s*=\\s*(.*)$`).exec(line.trim());
  if (match === null) {
    return null;
  }
  const rest = match[1] ?? "";
  const quoted = /^"([^"]*)"/.exec(rest);
  return quoted !== null ? `"${quoted[1]}"` : rest.replace(/\s*#.*$/, "").trim();
}

/**
 * The two values of `menairos.toml` that the panel needs: `modo.defecto` (`automatico` if it is missing) and
 * `autonomia.paralelismo` (1 if it is missing). What is there but is not valid gives the default and a
 * problem for Pedro; nothing else of the file is read.
 */
export function readConfig(text: string): { config: MenairosConfig; problems: string[] } {
  const config = { ...DEFAULT_CONFIG };
  const problems: string[] = [];
  let section = "";
  for (const raw of lines(text)) {
    const line = raw.trim();
    const header = /^\[([A-Za-z0-9_.-]+)\]$/.exec(line);
    if (header !== null) {
      section = header[1] ?? "";
      continue;
    }
    if (section === "modo") {
      const value = tomlValue(line, "defecto");
      if (value !== null) {
        const mode = /^"([a-z]+)"$/.exec(value)?.[1];
        if ((TASK_MODES as readonly string[]).includes(mode ?? "")) {
          config.defaultMode = mode ?? config.defaultMode;
        } else {
          problems.push(
            `menairos.toml: «modo.defecto = ${shorten(value)}» no es manual, didactico ni automatico.`,
          );
        }
      }
    } else if (section === "autonomia") {
      const value = tomlValue(line, "paralelismo");
      if (value !== null) {
        if (/^\d+$/.test(value) && Number(value) > 0 && Number.isSafeInteger(Number(value))) {
          config.parallelism = Number(value);
        } else {
          problems.push(
            `menairos.toml: «autonomia.paralelismo = ${shorten(value)}» no es un número entero mayor que 0.`,
          );
        }
      }
    }
  }
  return { config, problems };
}

/**
 * The days of the «Presupuesto del día agotado (AAAA-MM-DD): …» notices of a tracking issue, in its
 * `### Avisos` list (`milestone_status.py`, `budget_notice`).
 */
export function readBudgetDays(body: string): string[] {
  const all = lines(body).map((line) => line.trimEnd());
  const start = all.indexOf("### Avisos");
  if (start === -1) {
    return [];
  }
  const days: string[] = [];
  for (const line of all.slice(start + 1)) {
    const match = /^- Presupuesto del día agotado \((\d{4}-\d{2}-\d{2})\)/.exec(line);
    if (match !== null) {
      days.push(match[1] ?? "");
    }
  }
  return days;
}

/** The mark of a published milestone, in its description. */
export function readMilestoneMark(description: string): MarkResult<{ hito: number }> {
  const marked = lines(description)
    .map((line) => line.trimEnd())
    .filter((line) => line.startsWith("<!-- menairos:publicado"));
  if (marked.length === 0) {
    return { kind: "none" };
  }
  const line = marked[0] ?? "";
  const match = MILESTONE_MARK.exec(line);
  if (marked.length !== 1 || match === null) {
    return { kind: "bad", line: shorten(line) };
  }
  return { kind: "ok", value: { hito: Number(match[1]) } };
}

export interface MilestoneTitle {
  hito: number;
  /** The title after the dash: «Pagos», «Corrección». */
  title: string;
  /** `true` for «Hito N.1 — Corrección». */
  correction: boolean;
}

/** «Hito N — título» or «Hito N.1 — Corrección»; `null` for any other title. */
export function readMilestoneTitle(title: string): MilestoneTitle | null {
  const correction = /^Hito (\d+)\.1 — Corrección$/.exec(title);
  if (correction !== null) {
    return { hito: Number(correction[1]), title: "Corrección", correction: true };
  }
  const normal = /^Hito (\d+) — (\S.*)$/.exec(title);
  return normal === null
    ? null
    : { hito: Number(normal[1]), title: normal[2] ?? "", correction: false };
}

export const TRACKING_STATES = TASK_STATES;
export type TrackingState = TaskState;

export interface TrackingRow {
  /** `T-NN`. */
  task: string;
  /** The number of the issue of the task; `null` for a task not published yet (`T-NN` alone). */
  issue: number | null;
  state: TrackingState;
  /** The «Paso» cell as it is written: one that is not in the list of 3.2.1 is shown as it is. */
  step: string;
  /** The «Sesiones» cell. */
  sessions: number;
  /** The «Tiempo» cell as it is written: `—`, `sin dato`, `H:MM:SS` or `H:MM:SS (N sin dato)`. */
  time: string;
}

export type TrackingResult =
  /** The table was read; `problems` lists the rows that were not understood, each one apart. */
  | { kind: "ok"; rows: TrackingRow[]; problems: string[] }
  /** The heading or the header cannot be read: nothing is taken from the table. */
  | { kind: "bad"; problems: string[] };

const HEADER = ["Tarea", "Estado", "Paso", "Sesiones", "Tiempo"];
/** «Tiempo» (`milestone_status.py`, `_time`): `—`, `sin dato`, `H:MM:SS` or `H:MM:SS (N sin dato)`. */
const TIME_CELL = /^(?:—|sin dato|\d+:\d{2}:\d{2}(?: \(\d+ sin dato\))?)$/;

function cells(line: string): string[] | null {
  const text = line.trim();
  if (!text.startsWith("|") || !text.endsWith("|") || text.length < 2) {
    return null;
  }
  return text
    .slice(1, -1)
    .split("|")
    .map((cell) => cell.trim());
}

/**
 * The tracking table of hito `hito`, below `### Seguimiento del hito N` in the body of its issue (after
 * the mark). A row is `| T-NN · #N | estado | paso | sesiones | tiempo |`, or `| T-NN | … |` for a task
 * not published yet. A row that cannot be read gives its own problem and the others are still read; only
 * a missing heading or a changed header makes the whole table `bad`.
 */
export function readTracking(body: string, hito: number, label: string): TrackingResult {
  const all = lines(body).map((line) => line.trimEnd());
  const heading = all.indexOf(`### Seguimiento del hito ${hito}`);
  if (heading === -1) {
    return {
      kind: "bad",
      problems: [`${label}: falta el encabezado «### Seguimiento del hito ${hito}».`],
    };
  }
  const header = cells(all[heading + 2] ?? "");
  const separator = cells(all[heading + 3] ?? "");
  if (
    all[heading + 1] !== "" ||
    header === null ||
    header.join("|") !== HEADER.join("|") ||
    separator === null ||
    separator.length !== HEADER.length ||
    !separator.every((cell) => /^:?-{3,}:?$/.test(cell))
  ) {
    return { kind: "bad", problems: [`${label}: la cabecera de la tabla no es la de 3.2.1.`] };
  }
  const rows: TrackingRow[] = [];
  const problems: string[] = [];
  for (let index = heading + 4; index < all.length; index += 1) {
    const line = all[index] ?? "";
    if (!line.startsWith("|")) {
      break;
    }
    const row = cells(line);
    if (row === null || row.length !== HEADER.length) {
      problems.push(`${label}: la fila «${shorten(line)}» no tiene 5 columnas.`);
      continue;
    }
    const [task = "", state = "", step = "", sessions = "", time = ""] = row;
    const ref = /^(T-\d+)(?: · #(\d+))?$/.exec(task);
    if (ref === null) {
      problems.push(
        `${label}: la fila «${shorten(line)}» no empieza por «T-NN · #N» ni por «T-NN».`,
      );
    } else if (!(TRACKING_STATES as readonly string[]).includes(state)) {
      problems.push(
        `${label}: la fila de ${ref[1]} tiene el estado «${shorten(state)}», que no es de 3.2.1.`,
      );
    } else if (!/^\d+$/.test(sessions) || !TIME_CELL.test(time)) {
      problems.push(`${label}: la fila de ${ref[1]} no tiene sesiones y tiempo con su forma.`);
    } else {
      rows.push({
        task: ref[1] ?? "",
        issue: ref[2] === undefined ? null : Number(ref[2]),
        state: state as TrackingState,
        step,
        sessions: Number(sessions),
        time,
      });
    }
  }
  return { kind: "ok", rows, problems };
}

export interface ClosingRelease {
  /** `vX.Y.Z`. */
  version: string;
  /** The hito that was closed. */
  hito: number;
  /** Its title. */
  title: string;
}

/**
 * The release that closes a hito: tag `vX.Y.Z` and a body whose first line with text is
 * `Cierre del hito N: título` (`milestone_closing.py`; hito-1.md, «Formatos de Menairos 3.2.1», «Cierre»).
 * A tag that is not `vX.Y.Z` is not a closing release (`none`), and neither is one whose first line with
 * text does not start with «Cierre del hito » (the patches Pedro publishes by hand start with a blank line
 * and «Parche de la v…»). One that starts with it and does not follow the format is `bad`.
 */
export function readClosingRelease(tag: string, body: string): MarkResult<ClosingRelease> {
  if (!/^v\d+\.\d+\.\d+$/.test(tag)) {
    return { kind: "none" };
  }
  const first = (lines(body).find((line) => line.trim() !== "") ?? "").trimEnd();
  if (!first.startsWith("Cierre del hito ")) {
    return { kind: "none" };
  }
  const match = /^Cierre del hito (\d+): (\S.*)$/.exec(first);
  if (match === null) {
    return { kind: "bad", line: shorten(first) };
  }
  return { kind: "ok", value: { version: tag, hito: Number(match[1]), title: match[2] ?? "" } };
}

export interface DirectorTracking {
  /** The hito `seguimiento.json` is about (`hito`, a whole number from 0: it is required). */
  hito: number;
  /** `limite_sesiones`; `null` if the file does not have it (the sessions are then shown without a limit). */
  limit: number | null;
}

const isWhole = (item: unknown, least: number): item is number =>
  typeof item === "number" && Number.isSafeInteger(item) && item >= least;

/**
 * `docs/director/seguimiento.json`, read as the director's watchman validates it (`vigil/config.py`, `parse`;
 * hito-1.md, «Formatos», «Rama director»): an object where `hito` is a whole number from 0 (required) and
 * `limite_sesiones` is optional, a whole number from 1 when it is there (a `null` is not a number: `bad`).
 * Anything else it carries is not the panel's business.
 */
export function readDirectorTracking(text: string): MarkResult<DirectorTracking> {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return { kind: "bad", line: shorten(text.trim().replace(/\s+/g, " ")) };
  }
  const object =
    typeof value === "object" && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  const limit = object?.limite_sesiones;
  const hito = object?.hito;
  if (object === null || (limit !== undefined && !isWhole(limit, 1)) || !isWhole(hito, 0)) {
    return { kind: "bad", line: shorten(text.trim().replace(/\s+/g, " ")) };
  }
  return { kind: "ok", value: { hito, limit: limit ?? null } };
}

/** The «Esperando a Pedro» line of `siguiente.md`: `null` if there is none. */
export function readDirectorQuestion(text: string): MarkResult<string> {
  const found = lines(text)
    .map((line) => line.trimEnd())
    .filter((line) => /^- \*\*Esperando a Pedro:?\*?\*?/.test(line));
  if (found.length === 0) {
    return { kind: "none" };
  }
  const line = found[0] ?? "";
  const match = /^- \*\*Esperando a Pedro:\*\* *(\S.*)$/.exec(line);
  if (found.length !== 1 || match === null) {
    return { kind: "bad", line: shorten(line) };
  }
  return { kind: "ok", value: match[1] ?? "" };
}
