// Asks the server for `/api/proyectos/DUEÑO/REPO` and turns what comes back into an event of the detail.
// What arrives is checked before it is used, and it has to be the detail of the project that was asked.
import { BAD_ANSWER, failureOf, NO_SERVER } from "./load-summary.ts";
import { parseProjectDetail } from "./parse-project.ts";
import type { DetailEvent } from "./project-state.ts";

/** The address of the detail of `repo` (`owner/repo`). */
export function projectApiPath(repo: string): string {
  return `/api/proyectos/${repo.split("/").map(encodeURIComponent).join("/")}`;
}

/** Never rejects: a failure is a `failed` event. `id` is the request this answers. */
export async function loadProject(
  repo: string,
  id: number,
  signal?: AbortSignal,
): Promise<DetailEvent> {
  let response: Response;
  try {
    response = await fetch(projectApiPath(repo), {
      headers: { Accept: "application/json" },
      signal,
    });
  } catch {
    return { type: "failed", id, reason: NO_SERVER };
  }
  if (!response.ok) {
    return { type: "failed", id, reason: await failureOf(response) };
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return { type: "failed", id, reason: BAD_ANSWER };
  }
  const detail = parseProjectDetail(body);
  if (detail === null || detail.repo.toLowerCase() !== repo.toLowerCase()) {
    return { type: "failed", id, reason: BAD_ANSWER };
  }
  return { type: detail.milestone === null ? "no-milestone" : "data", id, detail };
}
