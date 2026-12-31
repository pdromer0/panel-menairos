// The formats of Menairos 3.2.1 that the panel understands (hito-1.md, «Formatos de Menairos 3.2.1»):
// the marks of tasks, comments and milestones, the title of a milestone and the tracking table. This
// is the only place that knows them. What does not have the exact form is `bad`, never guessed.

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

/** The mark of a task: the line that ends the body of its issue. */
export function readTaskMark(body: string): MarkResult<TaskMark> {
  const all = lines(body).map((line) => line.trimEnd());
  const marked = all.flatMap((line, index) =>
    line.startsWith("<!-- menairos:tarea") ? [index] : [],
  );
  if (marked.length === 0) {
    return { kind: "none" };
  }
  let last = all.length - 1;
  while (last >= 0 && all[last] === "") {
    last -= 1;
  }
  const line = all[marked[0] ?? 0] ?? "";
  const match = TASK_MARK.exec(line);
  if (marked.length !== 1 || marked[0] !== last || match === null) {
    return { kind: "bad", line: shorten(line) };
  }
  return {
    kind: "ok",
    value: { task: match[1] ?? "", hito: Number(match[2]), mode: match[3] ?? null },
  };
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
  /** `true` for «Hito N.1 — Corrección». */
  correction: boolean;
}

/** «Hito N — título» or «Hito N.1 — Corrección»; `null` for any other title. */
export function readMilestoneTitle(title: string): MilestoneTitle | null {
  const correction = /^Hito (\d+)\.1 — Corrección$/.exec(title);
  if (correction !== null) {
    return { hito: Number(correction[1]), correction: true };
  }
  const normal = /^Hito (\d+) — \S.*$/.exec(title);
  return normal === null ? null : { hito: Number(normal[1]), correction: false };
}

export const TRACKING_STATES = [
  "pendiente",
  "en curso",
  "en revisión",
  "esperando a Pedro",
  "local pendiente",
  "hecha",
] as const;
export type TrackingState = (typeof TRACKING_STATES)[number];

export interface TrackingRow {
  /** `T-NN`. */
  task: string;
  /** The number of the issue of the task. */
  issue: number;
  state: TrackingState;
  /** The «Paso» cell. */
  step: string;
}

export type TrackingResult =
  { kind: "ok"; rows: TrackingRow[] } | { kind: "bad"; problems: string[] };

const HEADER = ["Tarea", "Estado", "Paso", "Sesiones", "Tiempo"];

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
 * The tracking table of hito `hito`, below `### Seguimiento del hito N` in the body of its issue
 * (after the mark). Any row that is not `| T-NN · #N | estado | paso | sesiones | tiempo |` makes the
 * whole table `bad`: nothing is taken from a table that cannot be read whole.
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
    const ref = /^(T-\d+) · #(\d+)$/.exec(task);
    if (ref === null) {
      problems.push(`${label}: la fila «${shorten(line)}» no empieza por «T-NN · #N».`);
    } else if (!(TRACKING_STATES as readonly string[]).includes(state)) {
      problems.push(
        `${label}: la fila de ${ref[1]} tiene el estado «${shorten(state)}», que no es de 3.2.1.`,
      );
    } else if (!/^\d+$/.test(sessions) || !/^\d+:\d{2}:\d{2}$/.test(time)) {
      problems.push(`${label}: la fila de ${ref[1]} no tiene sesiones y tiempo con su forma.`);
    } else {
      rows.push({
        task: ref[1] ?? "",
        issue: Number(ref[2]),
        state: state as TrackingState,
        step,
      });
    }
  }
  return problems.length > 0 ? { kind: "bad", problems } : { kind: "ok", rows };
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
