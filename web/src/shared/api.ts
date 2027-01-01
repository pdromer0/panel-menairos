// The shape of every API response, defined once for the server and the page (diseno.md, «Contrato
// de la API»). Tasks that extend a route extend its type here. Dates are ISO 8601 strings with a
// zone; a missing value is `null`, never omitted.

/** Error codes of the API contract. */
export type ErrorCode =
  | "gh-no-instalado"
  | "gh-sin-sesion"
  | "repo-no-encontrado"
  | "github-no-responde"
  | "lista-no-legible"
  | "repo-fuera-de-la-lista"
  | "ruta-no-permitida"
  | "documento-no-encontrado"
  | "host-no-permitido"
  | "metodo-no-permitido"
  | "ruta-no-encontrada"
  | "error-interno";

/** Every error response, and the error of a repo that could not be read. */
export interface ApiError {
  error: ErrorCode;
  /** Text for Pedro. */
  detalle: string;
}

/** Error codes a repo read can end with. */
export type RepoErrorCode = Extract<
  ErrorCode,
  "gh-no-instalado" | "gh-sin-sesion" | "repo-no-encontrado" | "github-no-responde"
>;

export interface RepoError extends ApiError {
  error: RepoErrorCode;
}

/** State of the repo list file: missing, without any repo, or with repos. */
export type ListState = "missing" | "empty" | "ok";

/** One repo of the list in `/api/resumen`. */
export interface RepoStatus {
  /** `owner/repo`, as written in the list. */
  repo: string;
  /** When this repo was read (also when the read failed). */
  readAt: string;
  /** `null` if the repo could be read. */
  error: RepoError | null;
  /** Warnings of the project; empty if it could not be read. */
  notices: RepoNotice[];
}

/** `GET /api/resumen`. */
export interface Summary {
  /** The oldest read among the repos: nothing shown is older. `null` without repos. */
  readAt: string | null;
  list: ListState;
  /** In the order of the list. */
  repos: RepoStatus[];
  /** What waits for Pedro, from what waits longest to what waits least. */
  toca: TocaItem[];
  /** One per repo that could be read, in the order of the list. */
  projects: ProjectSummary[];
}

/** The states of a task in the tracking table of Menairos 3.2.1. */
export const TASK_STATES = [
  "pendiente",
  "en curso",
  "en revisión",
  "esperando a Pedro",
  "local pendiente",
  "hecha",
] as const;
export type TaskState = (typeof TASK_STATES)[number];

/** The hito in progress: `number` is N for «Hito N — título» and for «Hito N.1 — Corrección». */
export interface ProjectMilestone {
  number: number;
  /** The title after the dash: «Pagos», «Corrección». */
  title: string;
  /** `true` for «Hito N.1 — Corrección». */
  correction: boolean;
}

/** Sessions spent in the hito in progress, against the limit of the director's `seguimiento.json`. */
export interface ProjectSessions {
  spent: number;
  /** `null` without `seguimiento.json`, with one that is not of this hito, or with one without `limite_sesiones`. */
  limit: number | null;
}

/** One project of the list, in `/api/resumen`. A project is a repo: its name is `owner/repo`. */
export interface ProjectSummary {
  /** `owner/repo`, as written in the list. */
  repo: string;
  /** `null` without a hito in progress. */
  milestone: ProjectMilestone | null;
  tasksDone: number;
  tasksTotal: number;
  /** The state of each task, in the order of the tracking table. */
  taskStates: TaskState[];
  /** `null` if the hito has no tracking table that can be read. */
  sessions: ProjectSessions | null;
  /** How many things wait for Pedro in this project (those of `Summary.toca`). */
  tocaCount: number;
}

/** A link to an issue or a pull request of the project (always `https://github.com/…`). */
export interface ProjectLink {
  number: number;
  url: string;
}

export interface ProjectPull extends ProjectLink {
  state: "open" | "merged" | "closed";
}

/** A row of the tracking table of the hito in progress. */
export interface ProjectTask {
  /** `T-NN`. */
  id: string;
  /** The title of its issue, without the `T-NN · `. */
  title: string;
  state: TaskState;
  /** The «Paso» cell. */
  step: string;
  sessions: number;
  /** The «Tiempo» cell as it is written: `—`, `sin dato`, `H:MM:SS` or `H:MM:SS (N sin dato)`. */
  time: string;
  /** `null` for a task not published yet (its step says «sin publicar»). */
  issue: ProjectLink | null;
  /** `null` if the task has no pull request. */
  pull: ProjectPull | null;
}

/** A hito closed with its release `vX.Y.Z`. */
export interface ClosedMilestone {
  /** `vX.Y.Z`. */
  version: string;
  number: number;
  title: string;
  /** When the release was published. */
  date: string;
  /** The page of the release on GitHub. */
  url: string;
}

/**
 * The documents of the `director` branch that Pedro reads, in the order the panel lists them
 * (hito-1.md, «Documentos, especificación y decisiones»).
 */
export const DIRECTOR_DOCUMENTS = [
  { kind: "acuerdo", file: "acuerdo.md", title: "Acuerdo" },
  { kind: "niveles", file: "niveles.md", title: "Niveles" },
  { kind: "decisiones", file: "decisiones.md", title: "Decisiones" },
  { kind: "siguiente", file: "siguiente.md", title: "Siguiente paso" },
  { kind: "hallazgos", file: "hallazgos.md", title: "Hallazgos" },
] as const;
export type DirectorDocumentKind = (typeof DIRECTOR_DOCUMENTS)[number]["kind"];

/** A document of the `director` branch that exists. */
export interface ProjectDocument {
  kind: DirectorDocumentKind;
  /** The name as Pedro reads it: «Acuerdo», «Siguiente paso». */
  title: string;
  /** `docs/director/FILE.md`, as `/api/proyectos/REPO/documento` admits it. */
  path: string;
}

/** The excerpt of the specification of the hito in progress; a section that is missing is `null`. */
export interface SpecificationExcerpt {
  /** The number of the hito in progress. */
  hito: number;
  /** `docs/specs/hito-N.md`, as `/api/proyectos/REPO/documento` admits it. */
  path: string;
  /** The whole specification on GitHub (always `https://github.com/…`). */
  url: string;
  /** The `## Objetivo` of `docs/specs/hito-N.md`, as it is written. */
  objective: string | null;
  /** The `### Criterios de salida` of the hito in `docs/hitos.md`, as they are written. */
  exitCriteria: string | null;
  /** The `## Validación funcional` of `docs/specs/hito-N.md`, as it is written. */
  validation: string | null;
}

/** An ADR of `docs/decisiones/`. What its metadata lines do not say is `null`. */
export interface ProjectDecision {
  number: number;
  title: string;
  /** The `- **Tipo:**` line. */
  type: string | null;
  /** The `- **Decidido por:**` line. */
  decidedBy: string | null;
  /** The `- **Fecha:**` line (a day: it goes as midnight UTC). */
  date: string | null;
  /** `docs/decisiones/NNNN-….md`, as `/api/proyectos/REPO/documento` admits it. */
  path: string;
}

/** `GET /api/proyectos/REPO/documento?ruta=RUTA`. */
export interface DocumentView {
  /** The route that was asked. */
  path: string;
  /** The first `# ` heading, or the name of the file. */
  title: string;
  markdown: string;
  /** The document on GitHub (always `https://github.com/…`). */
  url: string;
}

/** `GET /api/proyectos/REPO`. */
export interface ProjectDetail {
  /** `owner/repo`, as written in the list. */
  repo: string;
  readAt: string;
  /** `null` without a hito in progress. */
  milestone: ProjectMilestone | null;
  /** In the order of the tracking table. */
  tasks: ProjectTask[];
  sessions: ProjectSessions | null;
  /** From the most recent to the oldest. */
  closed: ClosedMilestone[];
  links: { issues: string; pulls: string };
  /** The warnings of the project (unknown format, unreadable pause). */
  notices: RepoNotice[];
  /** The repo has a `director` branch with `docs/director/`. */
  director: boolean;
  /** The documents of the director that exist, in the order of `DIRECTOR_DOCUMENTS`. */
  documents: ProjectDocument[];
  /** `null` without a hito in progress. */
  specification: SpecificationExcerpt | null;
  /** From the most recent to the oldest. */
  decisions: ProjectDecision[];
}

/** Where the repo list lives, as it is shown to Pedro. */
export const REPO_LIST_PATH = "~/.config/panel-menairos/repos";

/** The seven kinds of what is waiting for Pedro (diseno.md, «Intérprete de Menairos 3.2.1»). */
export type TocaType =
  "escalado" | "retenido" | "cierre" | "prueba" | "parada" | "director" | "otro";

/** The order of the kinds in the table of diseno.md; it breaks the ties of the list. */
export const TOCA_TYPES: readonly TocaType[] = [
  "escalado",
  "retenido",
  "cierre",
  "prueba",
  "parada",
  "director",
  "otro",
];

/** One thing that waits for Pedro. */
export interface TocaItem {
  type: TocaType;
  /** The kind as Pedro reads it: «Escalado», «PR retenido», «Cierre listo»… */
  label: string;
  /** `owner/repo`, as written in the list. */
  repo: string;
  /** What to do. */
  what: string;
  /** What it is about, with its number: «T-03 · #23», «PR #28», «siguiente.md». */
  reference: string;
  /** The short form of the reference, for the time scale: «T-03», «PR #28», «Director». */
  shortReference: string;
  /** The page of the reference on GitHub (always `https://github.com/…`). */
  url: string;
  /** Since when it waits. */
  since: string;
  /** The command to copy, from the same read as the item; `null` without real values. */
  command: string | null;
  /** The note of the table. Without a command it says why there is none. */
  note: string;
}

/** The warnings of a project. */
export type NoticeCode = "formato-no-reconocido" | "pausa-ilegible";

export interface RepoNotice {
  code: NoticeCode;
  /** «Formato de Menairos no reconocido», «No se pudo leer la pausa». */
  title: string;
  /** What failed or what it means; may be empty. */
  details: string[];
}
