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
}

/** `GET /api/resumen`. */
export interface Summary {
  /** The oldest read among the repos: nothing shown is older. `null` without repos. */
  readAt: string | null;
  list: ListState;
  /** In the order of the list. */
  repos: RepoStatus[];
}

/** Where the repo list lives, as it is shown to Pedro. */
export const REPO_LIST_PATH = "~/.config/panel-menairos/repos";
