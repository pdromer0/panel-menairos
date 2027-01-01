// The read of one repo, with the failures of `gh` translated to the codes of the contract (hito-1.md,
// «Servidor y lectura de GitHub»). It reads only what the interpreter needs for what waits for Pedro,
// all the pages of each list, and keeps it already normalized (`repo-data.ts`).
import type { RepoError } from "../shared/api.ts";
import type { GitHub, GitHubFailure, GitHubResult } from "./github.ts";
import {
  type Author,
  DEFAULT_CONFIG,
  isTrusted,
  type MenairosConfig,
  ownerOf,
  readCommentMark,
  readConfig,
  readMilestoneTitle,
} from "./menairos-formats.ts";
import { checkRunsOf, readPages } from "./paginate.ts";
import type { Outcome } from "./read-cache.ts";
import {
  type CheckRecord,
  type DirectorRecord,
  type LabelEventRecord,
  normalize,
  type Pause,
  type RepoData,
  type RunRecord,
} from "./repo-data.ts";

export type { RepoData } from "./repo-data.ts";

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

/** A failed read, carried up to the one place that turns it into the error of the repo. */
class ReadFailure extends Error {
  override name = "ReadFailure";
  readonly failure: GitHubFailure;
  /** The failure was on `repos/OWNER/REPO`, the only route whose 404 is «the repo does not exist». */
  readonly repoRoute: boolean;

  constructor(failure: GitHubFailure, repoRoute = false) {
    super("lectura fallida");
    this.failure = failure;
    this.repoRoute = repoRoute;
  }
}

function unwrap<T>(result: GitHubResult<T>, repoRoute = false): T {
  if (!result.ok) {
    throw new ReadFailure(result.failure, repoRoute);
  }
  return result.data;
}

function isNotFound(result: GitHubResult<unknown>): boolean {
  return !result.ok && result.failure.kind === "http" && result.failure.status === 404;
}

function list<T>(items: unknown[], make: (item: unknown) => T | null): T[] {
  return items.flatMap((item) => {
    const made = make(item);
    return made === null ? [] : [made];
  });
}

function runsOf(data: unknown): unknown[] | null {
  const runs = (data as { workflow_runs?: unknown } | null)?.workflow_runs;
  return Array.isArray(runs) ? runs : null;
}

/**
 * The pause (`pause_state`): the variable `MENAIROS_PAUSA`. Empty or 404 (not set) is no pause; `1` is a
 * pause; any other value is a pause too (`invalid`: Menairos fails closed); other HTTP errors, unreadable.
 */
async function readPause(github: GitHub, base: string): Promise<Pause> {
  const result = await github.getJson("GET", `${base}/actions/variables/MENAIROS_PAUSA`);
  if (result.ok) {
    const value = normalize.text(normalize.record(result.data)?.value) ?? "";
    return value === "" ? "off" : value === "1" ? "on" : "invalid";
  }
  if (isNotFound(result)) {
    return "off";
  }
  if (result.failure.kind === "http") {
    return "unreadable";
  }
  throw new ReadFailure(result.failure);
}

/**
 * When each wanted issue got its `necesita-pedro`: pages are read until every one is found. If the
 * history is so long that the guard is reached first, what was found is enough: the issue that is still
 * missing shows «desde aproximado» instead of the whole repo failing.
 */
async function readEvents(
  github: GitHub,
  base: string,
  wanted: Set<number>,
): Promise<LabelEventRecord[]> {
  const found = (items: unknown[]) => {
    const seen = new Set(
      list(items, normalize.labelEvent)
        .filter((event) => event.label === "necesita-pedro")
        .map((event) => event.issue),
    );
    return [...wanted].every((number) => seen.has(number));
  };
  const items = unwrap(
    await readPages(github, `${base}/issues/events?per_page=100`, {
      enough: found,
      atLimit: "stop",
    }),
  );
  return list(items, normalize.labelEvent);
}

async function readChecks(github: GitHub, base: string, sha: string): Promise<CheckRecord[]> {
  const items = unwrap(
    await readPages(github, `${base}/commits/${sha}/check-runs?per_page=100`, {
      extract: checkRunsOf,
    }),
  );
  return list(items, normalize.check);
}

/**
 * The hitos that exist: those with a `hito-N.tareas.yaml` in `docs/specs` of the default branch (`GET
 * contents/docs/specs` without `ref`). A repo without the folder has none.
 */
async function readSpecs(github: GitHub, base: string): Promise<number[]> {
  const result = await github.getJson("GET", `${base}/contents/docs/specs`);
  if (isNotFound(result)) {
    return [];
  }
  const entries = unwrap(result);
  return (Array.isArray(entries) ? entries : []).flatMap((entry) => {
    const file = normalize.record(entry);
    const name = normalize.text(file?.name) ?? "";
    const match = /^hito-(\d+)\.tareas\.yaml$/.exec(name);
    return file?.type === "file" && match !== null ? [Number(match[1])] : [];
  });
}

/** `menairos.toml` of the default branch; without it, the default values. */
async function readMenairosConfig(
  github: GitHub,
  base: string,
): Promise<{ config: MenairosConfig; problems: string[] }> {
  const result = await github.getText("GET", `${base}/contents/menairos.toml`);
  if (isNotFound(result)) {
    return { config: { ...DEFAULT_CONFIG }, problems: [] };
  }
  return readConfig(unwrap(result));
}

/** `siguiente.md` of the `director` branch with the date of its last commit, and `seguimiento.json`. */
async function readDirector(github: GitHub, base: string): Promise<DirectorRecord> {
  const files = await github.getJson("GET", `${base}/contents/docs/director?ref=director`);
  if (isNotFound(files)) {
    return { present: false, next: null, tracking: null };
  }
  const entries = unwrap(files);
  const has = (name: string) =>
    Array.isArray(entries) &&
    entries.some((entry) => {
      const file = normalize.record(entry);
      return file?.name === name && file.type === "file";
    });
  const readNext = async (): Promise<DirectorRecord["next"]> => {
    if (!has("siguiente.md")) {
      return null;
    }
    const [textResult, commitsResult] = await Promise.all([
      github.getText("GET", `${base}/contents/docs/director/siguiente.md?ref=director`),
      github.getJson(
        "GET",
        `${base}/commits?sha=director&path=docs%2Fdirector%2Fsiguiente.md&per_page=1`,
      ),
    ]);
    const text = unwrap(textResult);
    const commits = unwrap(commitsResult);
    const commit = normalize.record(
      normalize.record(Array.isArray(commits) ? commits[0] : null)?.commit,
    );
    const changedAt =
      normalize.date(normalize.record(commit?.committer)?.date) ??
      normalize.date(normalize.record(commit?.author)?.date);
    return { text, changedAt };
  };
  const readTracking = async (): Promise<string | null> =>
    has("seguimiento.json")
      ? unwrap(
          await github.getText(
            "GET",
            `${base}/contents/docs/director/seguimiento.json?ref=director`,
          ),
        )
      : null;
  const [next, tracking] = await Promise.all([readNext(), readTracking()]);
  return { present: true, next, tracking };
}

async function readAll(github: GitHub, repo: string): Promise<RepoData> {
  const base = `repos/${repo}`;
  const repoData = unwrap(await github.getJson("GET", base), true);
  const settle = <T>(promise: Promise<T>) =>
    promise.then(
      (value) => ({ ok: true as const, value }),
      (error: unknown) => ({ ok: false as const, error }),
    );
  const [milestones, issues, pulls, comments, releases, director, specs, configRead] =
    await Promise.all([
      readPages(github, `${base}/milestones?state=all&per_page=100`),
      readPages(github, `${base}/issues?state=all&per_page=100`),
      readPages(github, `${base}/pulls?state=all&per_page=100`),
      readPages(github, `${base}/issues/comments?per_page=100`),
      readPages(github, `${base}/releases?per_page=100`),
      settle(readDirector(github, base)),
      settle(readSpecs(github, base)),
      settle(readMenairosConfig(github, base)),
    ]);
  const data: RepoData = {
    repo: repoData,
    milestones: list(unwrap(milestones), normalize.milestone),
    issues: list(unwrap(issues), normalize.issue),
    pulls: list(unwrap(pulls), normalize.pull),
    comments: list(unwrap(comments), normalize.comment),
    releases: list(unwrap(releases), normalize.release),
    specs: [],
    config: { ...DEFAULT_CONFIG },
    configProblems: [],
    runs: null,
    pause: null,
    events: [],
    checks: {},
    director: { present: false, next: null, tracking: null },
  };
  if (!director.ok) {
    throw director.error;
  }
  data.director = director.value;
  if (!specs.ok) {
    throw specs.error;
  }
  data.specs = specs.value;
  if (!configRead.ok) {
    throw configRead.error;
  }
  data.config = configRead.value.config;
  data.configProblems = configRead.value.problems;

  // The runs and the pause only matter with a hito in progress, or with a task in progress. There can be
  // a hito in progress when an open milestone of the owner is titled like one (the milestone of a hito
  // carries no mark: its title is what says it is one).
  const owner = ownerOf(repo);
  const trusted = (item: { author: Author }) => isTrusted(item.author, owner);
  // An open tracking issue of the owner or the App says it too: a hito can be active with its milestone
  // closed.
  const hasCurrent =
    data.milestones.some(
      (item) =>
        item.open && isTrusted(item.creator, owner) && readMilestoneTitle(item.title) !== null,
    ) ||
    data.issues.some((item) => {
      if (!item.open || item.isPull || !isTrusted(item.author, owner)) {
        return false;
      }
      const head = readCommentMark(item.body);
      return head.kind === "ok" && head.value.kind === "seguimiento";
    });
  const hasTaskInProgress = data.issues.some(
    (item) => item.open && !item.isPull && trusted(item) && item.labels.includes("en-curso"),
  );
  const waiting = new Set(
    data.issues
      .filter((item) => item.open && trusted(item) && item.labels.includes("necesita-pedro"))
      .map((item) => item.number),
  );
  const appPulls = data.pulls.filter((item) => item.open && trusted(item) && item.headSha !== "");
  const [runs, pause, events, checks] = await Promise.all([
    hasCurrent || hasTaskInProgress
      ? github.getJson("GET", `${base}/actions/runs?per_page=100`)
      : Promise.resolve(null),
    hasCurrent || hasTaskInProgress ? readPause(github, base) : Promise.resolve(null),
    waiting.size > 0 ? readEvents(github, base, waiting) : Promise.resolve([]),
    Promise.all(
      appPulls.map(
        async (item) => [item.number, await readChecks(github, base, item.headSha)] as const,
      ),
    ),
  ]);
  if (runs !== null) {
    const items = runsOf(unwrap(runs));
    if (items === null) {
      throw new ReadFailure({
        kind: "no-response",
        detail: "respuesta de ejecuciones que no se entiende",
      });
    }
    data.runs = list<RunRecord>(items, normalize.run);
  }
  data.pause = pause;
  data.events = events;
  data.checks = Object.fromEntries(checks);
  return data;
}

/** Reads a repo. Never rejects: anything unexpected is `github-no-responde`. */
export async function readRepo(
  github: GitHub,
  repo: string,
): Promise<Outcome<RepoData, RepoError>> {
  try {
    return { ok: true, value: await readAll(github, repo) };
  } catch (error) {
    if (error instanceof ReadFailure) {
      return { ok: false, error: repoError(error.failure, repo, error.repoRoute) };
    }
    const detail = error instanceof Error ? error.message : String(error);
    return { ok: false, error: repoError({ kind: "no-response", detail }, repo, true) };
  }
}
