// Asks the server for `/api/resumen` and turns what comes back into an event of the screen. What
// arrives is checked before it is used: the page does not trust a response because of its address.
import type { RepoError, RepoErrorCode, RepoStatus, Summary } from "../shared/api.ts";
import type { PanelEvent } from "./panel-state.ts";

const REPO_ERROR_CODES: readonly RepoErrorCode[] = [
  "gh-no-instalado",
  "gh-sin-sesion",
  "repo-no-encontrado",
  "github-no-responde",
];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isDate = (value: unknown): value is string =>
  typeof value === "string" && Number.isFinite(Date.parse(value));

function isRepoError(value: unknown): value is RepoError {
  return (
    isRecord(value) &&
    typeof value.error === "string" &&
    (REPO_ERROR_CODES as readonly string[]).includes(value.error) &&
    typeof value.detalle === "string"
  );
}

function isRepoStatus(value: unknown): value is RepoStatus {
  return (
    isRecord(value) &&
    typeof value.repo === "string" &&
    value.repo !== "" &&
    isDate(value.readAt) &&
    (value.error === null || isRepoError(value.error))
  );
}

/** The `Summary` in `value`, or `null` if it does not have its shape. */
export function parseSummary(value: unknown): Summary | null {
  if (
    !isRecord(value) ||
    (value.readAt !== null && !isDate(value.readAt)) ||
    (value.list !== "missing" && value.list !== "empty" && value.list !== "ok") ||
    !Array.isArray(value.repos) ||
    !value.repos.every(isRepoStatus)
  ) {
    return null;
  }
  return { readAt: value.readAt, list: value.list, repos: value.repos };
}

export const NO_SERVER = "No se pudo hablar con el servidor del panel. ¿Sigue en marcha?";
export const BAD_ANSWER = "El servidor del panel contestó algo que la página no entiende.";

/** The text for Pedro of a response that is not a 2xx. */
async function failureOf(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json();
    if (isRecord(body) && typeof body.detalle === "string" && body.detalle !== "") {
      return body.detalle;
    }
  } catch {
    // Not JSON: the status says what happened.
  }
  return `El servidor del panel respondió ${response.status}.`;
}

/** Never rejects: a failure is a `failed` event. */
export async function loadSummary(reload: boolean, signal?: AbortSignal): Promise<PanelEvent> {
  let response: Response;
  try {
    response = await fetch(reload ? "/api/resumen?recargar=1" : "/api/resumen", {
      headers: { Accept: "application/json" },
      signal,
    });
  } catch {
    return { type: "failed", detail: NO_SERVER };
  }
  if (!response.ok) {
    return { type: "failed", detail: await failureOf(response) };
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return { type: "failed", detail: BAD_ANSWER };
  }
  const summary = parseSummary(body);
  if (summary === null) {
    return { type: "failed", detail: BAD_ANSWER };
  }
  return summary.list === "ok"
    ? { type: "data", summary }
    : { type: "no-repos", list: summary.list };
}
