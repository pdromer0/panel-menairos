// Asks the server for `/api/proyectos/DUEÑO/REPO/documento?ruta=RUTA` and turns what comes back into an
// event of the document. What arrives is checked before it is used, and it has to be the document asked.

import type { DocumentEvent } from "./document-state.ts";
import { isRecord } from "./guards.ts";
import { BAD_ANSWER, failureOf, NO_SERVER } from "./load-summary.ts";
import { parseDocument } from "./parse-project.ts";

/** The address of a document of `repo` (`owner/repo`). */
export function documentApiPath(repo: string, path: string): string {
  const project = repo.split("/").map(encodeURIComponent).join("/");
  return `/api/proyectos/${project}/documento?ruta=${encodeURIComponent(path)}`;
}

/** The server says the document is not there: a 404 with the code of the contract. */
async function isMissing(response: Response): Promise<boolean> {
  if (response.status !== 404) {
    return false;
  }
  try {
    const body: unknown = await response.clone().json();
    return isRecord(body) && body.error === "documento-no-encontrado";
  } catch {
    return false;
  }
}

/** Never rejects: a failure is a `failed` event. `id` is the request this answers. */
export async function loadDocument(
  repo: string,
  path: string,
  id: number,
  signal?: AbortSignal,
): Promise<DocumentEvent> {
  let response: Response;
  try {
    response = await fetch(documentApiPath(repo, path), {
      headers: { Accept: "application/json" },
      signal,
    });
  } catch {
    return { type: "failed", id, reason: NO_SERVER };
  }
  if (!response.ok) {
    if (await isMissing(response)) {
      return { type: "missing", id };
    }
    return { type: "failed", id, reason: await failureOf(response) };
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return { type: "failed", id, reason: BAD_ANSWER };
  }
  const document = parseDocument(body);
  if (document === null || document.path !== path) {
    return { type: "failed", id, reason: BAD_ANSWER };
  }
  return { type: "data", id, document };
}
