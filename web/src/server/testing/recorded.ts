// Helpers of the server tests: the recorded responses of `web/respuestas/`, read the way the server
// reads them, to build the data a test then changes. Only tests import this.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createGitHub } from "../github.ts";
import { type RepoData, readRepo } from "../read-repo.ts";

export const RECORDINGS = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../respuestas",
);

/** The moment the recorded responses are about. */
export const NOW = Date.parse("2026-12-30T12:00:00Z");

export const MINUTE = 60_000;

/** The read of a recorded repo. A copy: tests change it. */
export async function loadRecorded(repo: string): Promise<RepoData> {
  const outcome = await readRepo(createGitHub({ recordings: RECORDINGS }), repo);
  if (!outcome.ok) {
    throw new Error(`${repo} no se pudo leer: ${outcome.error.error}`);
  }
  return structuredClone(outcome.value);
}

export const iso = (milliseconds: number) => new Date(milliseconds).toISOString();
