// The only piece that talks to GitHub (hito-1.md, «Servidor y lectura de GitHub»): it runs `gh api`
// with GET and nothing else, or, with recorded responses, reads them from a folder instead. Any
// other method, or a route outside `repos/OWNER/REPO`, fails before anything runs or is read.
import { execFile } from "node:child_process";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

/** Why a GitHub read failed. */
export type GitHubFailure =
  | { kind: "not-installed" }
  | { kind: "no-session" }
  | { kind: "http"; status: number }
  | { kind: "no-response"; detail: string };

export type GitHubResult<T> = { ok: true; data: T } | { ok: false; failure: GitHubFailure };

/** What happened when running a command. */
export type RunResult =
  | { kind: "exited"; code: number; stdout: string; stderr: string }
  | { kind: "not-found" }
  | { kind: "timeout" }
  | { kind: "failed"; detail: string };

export interface RunOptions {
  timeoutMs: number;
  env: NodeJS.ProcessEnv;
  /** Only tests lower it; 64 MiB otherwise. */
  maxOutputBytes?: number;
}

export type Runner = (command: string, args: string[], options: RunOptions) => Promise<RunResult>;

export interface GitHubOptions {
  /** Folder of recorded responses (`PANEL_RESPUESTAS`): if set, `gh` never runs. */
  recordings?: string;
  /** How a command runs; only tests replace it. */
  run?: Runner;
  /** The command; only tests replace it. */
  command?: string;
  timeoutMs?: number;
}

export interface GitHub {
  /** A JSON response. `method` has to be `"GET"`: anything else throws before running. */
  getJson(method: string, route: string): Promise<GitHubResult<unknown>>;
  /** The raw text of a file (contents API). `method` has to be `"GET"`. */
  getText(method: string, route: string): Promise<GitHubResult<string>>;
}

/** A request this piece never makes: a method other than GET, or a route it does not admit. */
export class ForbiddenRequestError extends Error {
  override name = "ForbiddenRequestError";
}

const READ_METHOD = "GET";
const RAW_ACCEPT = "Accept: application/vnd.github.raw+json";
const DEFAULT_TIMEOUT_MS = 30_000;
const MAX_OUTPUT_BYTES = 64 * 1024 * 1024;
/** Exit code of `gh` when it has no session. */
const GH_EXIT_NO_SESSION = 4;

const OWNER = /^[A-Za-z0-9-]{1,39}$/;
const NAME = /^[A-Za-z0-9._-]{1,100}$/;
const SEGMENT = /^[A-Za-z0-9._~,:+=-]+$/;
const QUERY = /^[A-Za-z0-9._~%,:+=&-]*$/;

interface ParsedRoute {
  segments: string[];
  query: string | null;
}

/**
 * Checks a route: `repos/OWNER/REPO[/…][?query]`, with a closed set of characters, no empty, `.`
 * or `..` segment, no `%` in the path and no `/` in the query. Throws `ForbiddenRequestError`.
 */
export function parseRoute(route: string): ParsedRoute {
  const mark = route.indexOf("?");
  const pathPart = mark === -1 ? route : route.slice(0, mark);
  const query = mark === -1 ? null : route.slice(mark + 1);
  const segments = pathPart.split("/");
  const [first, owner, name] = segments;
  const valid =
    first === "repos" &&
    owner !== undefined &&
    OWNER.test(owner) &&
    !owner.startsWith("-") &&
    name !== undefined &&
    NAME.test(name) &&
    segments.every((segment) => SEGMENT.test(segment) && segment !== "." && segment !== "..") &&
    (query === null || QUERY.test(query));
  if (!valid) {
    throw new ForbiddenRequestError(`Ruta de GitHub no admitida: ${JSON.stringify(route)}`);
  }
  return { segments, query };
}

function checkMethod(method: string): void {
  if (method !== READ_METHOD) {
    throw new ForbiddenRequestError(
      `Solo se lee GitHub con GET; se pidió ${JSON.stringify(method)}`,
    );
  }
}

/** Runs a command without a shell. Never rejects. */
export const runProcess: Runner = (command, args, { timeoutMs, env, maxOutputBytes }) =>
  new Promise((resolve) => {
    execFile(
      command,
      args,
      {
        timeout: timeoutMs,
        maxBuffer: maxOutputBytes ?? MAX_OUTPUT_BYTES,
        env,
        encoding: "utf8",
        windowsHide: true,
      },
      (error, stdout, stderr) => {
        if (error === null) {
          resolve({ kind: "exited", code: 0, stdout, stderr });
        } else if (error.code === "ENOENT") {
          resolve({ kind: "not-found" });
        } else if (error.code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER") {
          // Checked before `killed`: Node also kills the child when the output is too long.
          resolve({ kind: "failed", detail: "respuesta demasiado grande" });
        } else if (error.killed) {
          resolve({ kind: "timeout" });
        } else if (typeof error.code === "number") {
          resolve({ kind: "exited", code: error.code, stdout, stderr });
        } else {
          resolve({ kind: "failed", detail: error.message });
        }
      },
    );
  });

function firstLine(text: string): string {
  return text.trim().split("\n")[0]?.slice(0, 300) ?? "";
}

/** Translates what `gh` did into a result. */
export function interpretRun(run: RunResult, format: "json" | "raw"): GitHubResult<unknown> {
  switch (run.kind) {
    case "not-found":
      return { ok: false, failure: { kind: "not-installed" } };
    case "timeout":
      return { ok: false, failure: { kind: "no-response", detail: "tiempo agotado" } };
    case "failed":
      return { ok: false, failure: { kind: "no-response", detail: run.detail } };
    case "exited":
      break;
  }
  if (run.code === 0) {
    if (format === "raw") {
      return { ok: true, data: run.stdout };
    }
    try {
      return { ok: true, data: JSON.parse(run.stdout) as unknown };
    } catch {
      return { ok: false, failure: { kind: "no-response", detail: "respuesta que no es JSON" } };
    }
  }
  if (run.code === GH_EXIT_NO_SESSION) {
    return { ok: false, failure: { kind: "no-session" } };
  }
  const status = /\(HTTP (\d{3})\)/.exec(run.stderr)?.[1];
  if (status === "401") {
    return { ok: false, failure: { kind: "no-session" } };
  }
  if (status !== undefined) {
    return { ok: false, failure: { kind: "http", status: Number(status) } };
  }
  return { ok: false, failure: { kind: "no-response", detail: firstLine(run.stderr) } };
}

/** Reads the recorded response of a route (see web/respuestas/README.md). */
async function readRecording(
  folder: string,
  { segments, query }: ParsedRoute,
  format: "json" | "raw",
): Promise<GitHubResult<unknown>> {
  // GitHub does not tell upper from lower case in owner and repo; the files are in lower case.
  const parts = segments.map((segment, index) =>
    index === 1 || index === 2 ? segment.toLowerCase() : segment,
  );
  const root = path.resolve(folder);
  const base = path.join(root, ...parts) + (query === null ? "" : `@${query}`);
  if (!base.startsWith(root + path.sep)) {
    throw new ForbiddenRequestError("Ruta fuera de la carpeta de respuestas");
  }
  let text: string;
  try {
    text = await readFile(`${base}.${format === "raw" ? "raw" : "json"}`, "utf8");
  } catch {
    return readRecordedError(base);
  }
  if (format === "raw") {
    return { ok: true, data: text };
  }
  try {
    return { ok: true, data: JSON.parse(text) as unknown };
  } catch {
    return {
      ok: false,
      failure: { kind: "no-response", detail: "respuesta grabada que no es JSON" },
    };
  }
}

async function readRecordedError(base: string): Promise<GitHubResult<unknown>> {
  const directory = path.dirname(base);
  const name = path.basename(base);
  let entries: string[];
  try {
    entries = await readdir(directory);
  } catch {
    entries = [];
  }
  for (const entry of entries.sort()) {
    if (entry.startsWith(`${name}.`)) {
      const status = /^\.(\d{3})\.json$/.exec(entry.slice(name.length))?.[1];
      if (status !== undefined) {
        const code = Number(status);
        if (code === 401) {
          return { ok: false, failure: { kind: "no-session" } };
        }
        return { ok: false, failure: { kind: "http", status: code } };
      }
    }
  }
  return { ok: false, failure: { kind: "no-response", detail: "sin respuesta grabada" } };
}

export function createGitHub(options: GitHubOptions = {}): GitHub {
  const run = options.run ?? runProcess;
  const command = options.command ?? "gh";
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    GH_PROMPT_DISABLED: "1",
    GH_NO_UPDATE_NOTIFIER: "1",
    GH_PAGER: "",
    NO_COLOR: "1",
  };

  async function request(
    method: string,
    route: string,
    format: "json" | "raw",
  ): Promise<GitHubResult<unknown>> {
    checkMethod(method);
    const parsed = parseRoute(route);
    if (options.recordings !== undefined) {
      return readRecording(options.recordings, parsed, format);
    }
    // The method is fixed here, never taken from the caller; `--` keeps the route from being read
    // as an option.
    const args = ["api", "--method", READ_METHOD];
    if (format === "raw") {
      args.push("-H", RAW_ACCEPT);
    }
    args.push("--", route);
    return interpretRun(await run(command, args, { timeoutMs, env }), format);
  }

  return {
    getJson: (method, route) => request(method, route, "json"),
    getText: async (method, route) => {
      const result = await request(method, route, "raw");
      return result.ok ? { ok: true, data: String(result.data) } : result;
    },
  };
}
