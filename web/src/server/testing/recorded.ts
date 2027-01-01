// Helpers of the server tests: the recorded responses of `web/respuestas/`, read the way the server
// reads them, to build the data a test then changes. Only tests import this.
import { readFile } from "node:fs/promises";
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

/**
 * The hitos a recorded repo has closed, from its recorded releases and not from the code that reads them:
 * `[version, hito]`, latest first, for each published release whose first line with text is «Cierre del hito
 * N: título». A test that only cares about what a patch release does (H-13) compares against this, so a closing
 * release that another task adds to the recordings does not break it.
 */
export async function recordedClosings(repo: string): Promise<Array<[string, number]>> {
  const file = path.join(RECORDINGS, "repos", ...repo.split("/"), "releases@per_page=100.json");
  const releases = JSON.parse(await readFile(file, "utf8")) as Array<{
    tag_name: string;
    body: string | null;
    draft: boolean;
    published_at: string | null;
    author: { login: string };
  }>;
  // Only what the App and the owner of the repo publish counts, as for the reader.
  const trusted = new Set(["menairos-agente[bot]", repo.split("/")[0]?.toLowerCase() ?? ""]);
  const closings: Array<{ version: string; hito: number; at: string }> = [];
  for (const release of releases) {
    const first = (release.body ?? "").split(/\r?\n/).find((line) => line.trim() !== "");
    const match = /^Cierre del hito (\d+): \S/.exec(first ?? "");
    if (
      !release.draft &&
      trusted.has(release.author.login.toLowerCase()) &&
      match !== null &&
      release.published_at !== null
    ) {
      closings.push({
        version: release.tag_name,
        hito: Number(match[1]),
        at: release.published_at,
      });
    }
  }
  // Latest date first; on a tie, the higher hito, then the higher version (as the panel orders them).
  closings.sort(
    (a, b) =>
      Date.parse(b.at) - Date.parse(a.at) || b.hito - a.hito || (a.version < b.version ? 1 : -1),
  );
  return closings.map((one) => [one.version, one.hito]);
}
