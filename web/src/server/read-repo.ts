// The read of one repo, with the failures of `gh` translated to the codes of the contract
// (hito-1.md, «Servidor y lectura de GitHub»). T-03 and T-04 add what else they read.
import type { RepoError } from "../shared/api.ts";
import type { GitHub, GitHubFailure } from "./github.ts";
import type { Outcome } from "./read-cache.ts";

/** What is kept of a repo read. */
export interface RepoData {
  /** The `repos/OWNER/REPO` response, as GitHub gives it. */
  repo: unknown;
}

/** The error of a repo read. `repoRoute` says whether the failure was on `repos/OWNER/REPO`. */
export function repoError(failure: GitHubFailure, repo: string, repoRoute: boolean): RepoError {
  switch (failure.kind) {
    case "not-installed":
      return {
        error: "gh-no-instalado",
        detalle: "No se encuentra la orden gh. Instálala y abre sesión con «gh auth login».",
      };
    case "no-session":
      return {
        error: "gh-sin-sesion",
        detalle: "gh no tiene una sesión válida. Ábrela con «gh auth login».",
      };
    case "http":
      if (failure.status === 404 && repoRoute) {
        return {
          error: "repo-no-encontrado",
          detalle: `GitHub no encuentra ${repo}, o tu sesión de gh no puede verlo.`,
        };
      }
      return {
        error: "github-no-responde",
        detalle: `GitHub respondió con un error (HTTP ${failure.status}) al leer ${repo}.`,
      };
    case "no-response":
      return {
        error: "github-no-responde",
        detalle: `GitHub no respondió al leer ${repo} (${failure.detail}).`,
      };
  }
}

/** Reads a repo. Never rejects: anything unexpected is `github-no-responde`. */
export async function readRepo(
  github: GitHub,
  repo: string,
): Promise<Outcome<RepoData, RepoError>> {
  try {
    const result = await github.getJson("GET", `repos/${repo}`);
    if (!result.ok) {
      return { ok: false, error: repoError(result.failure, repo, true) };
    }
    return { ok: true, value: { repo: result.data } };
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    return { ok: false, error: repoError({ kind: "no-response", detail }, repo, true) };
  }
}
