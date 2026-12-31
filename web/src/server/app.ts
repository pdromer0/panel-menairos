// The HTTP app of the local server (diseno.md, «Servidor local» and «Contrato de la API»): only
// requests whose `Host` is the panel itself, only GET, and the JSON API.
import { type Context, Hono } from "hono";
import type {
  ApiError,
  DocumentView,
  ErrorCode,
  ProjectDetail,
  ProjectSummary,
  RepoError,
  RepoStatus,
  Summary,
  TocaItem,
} from "../shared/api.ts";
import { checkDocumentPath } from "./document-path.ts";
import type { GitHub } from "./github.ts";
import { type Interpretation, interpretRepo, sortItems } from "./interpret.ts";
import { createReadCache, type ReadCache } from "./read-cache.ts";
import { type DocsRead, type DocumentFailure, readDocs, readDocument } from "./read-docs.ts";
import { type RepoData, readRepo, repoError } from "./read-repo.ts";
import { type RepoEntry, readRepoList } from "./repo-list.ts";
import type { Site } from "./site.ts";

export interface AppOptions {
  /** The port the server listens on: the only one admitted in `Host`. */
  port: number;
  github: GitHub;
  /** The repo list file, read on every read. */
  repoListPath: string;
  /** The built page. Without it the app only answers the API. */
  site?: Site;
  /** The clock, in milliseconds; only tests replace it. */
  now?: () => number;
}

function apiError(error: ErrorCode, detalle: string): ApiError {
  return { error, detalle };
}

/** What reading and interpreting a repo gave. */
type Read =
  | { readAt: string; error: RepoError }
  | { readAt: string; error: null; interpretation: Interpretation };

export function createApp(options: AppOptions): Hono {
  const now = options.now ?? Date.now;
  const cache: ReadCache<RepoData, RepoError> = createReadCache({ now });
  // The documents are read apart from the repo and last the same 5 minutes; «Recargar» drops them too.
  const docsCache: ReadCache<DocsRead, RepoError> = createReadCache({ now });
  const documentCache: ReadCache<DocumentView, DocumentFailure> = createReadCache({ now });
  const allowedHosts = new Set([`127.0.0.1:${options.port}`, `localhost:${options.port}`]);
  // On port 80, browsers leave the port out of `Host`.
  if (options.port === 80) {
    allowedHosts.add("127.0.0.1");
    allowedHosts.add("localhost");
  }
  const app = new Hono();

  /** Reads one repo (from the cache if it is there) and works out what it means, with the clock of now. */
  async function readEntry({ repo, folder }: RepoEntry, reload: boolean): Promise<Read> {
    try {
      const settled = await cache.get(
        repo.toLowerCase(),
        () => readRepo(options.github, repo),
        reload,
      );
      const readAt = new Date(settled.at).toISOString();
      if (!settled.outcome.ok) {
        return { readAt, error: settled.outcome.error };
      }
      // The read is kept; what it means is worked out on every request, with the clock of now.
      const interpretation = interpretRepo({
        repo,
        folder,
        data: settled.outcome.value,
        now: now(),
      });
      return { readAt, error: null, interpretation };
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      return {
        readAt: new Date(now()).toISOString(),
        error: repoError({ kind: "no-response", detail }, repo, true),
      };
    }
  }

  // `Host` as the browser sent it: the URL the adapter builds from it may drop the port.
  app.use("*", async (c, next) => {
    const host = c.req.header("host")?.toLowerCase();
    if (host === undefined || !allowedHosts.has(host)) {
      return c.json(
        apiError("host-no-permitido", "El panel solo responde en 127.0.0.1 y localhost."),
        403,
      );
    }
    if (c.req.method !== "GET") {
      c.header("Allow", "GET");
      return c.json(apiError("metodo-no-permitido", "El panel solo admite GET."), 405);
    }
    await next();
  });

  app.get("/api/resumen", async (c) => {
    const list = await readRepoList(options.repoListPath);
    if (list.state === "unreadable") {
      return c.json(apiError("lista-no-legible", list.detail), 500);
    }
    if (list.state !== "ok") {
      const summary: Summary = {
        readAt: null,
        list: list.state,
        repos: [],
        toca: [],
        projects: [],
      };
      return c.json(summary);
    }
    const reload = c.req.query("recargar") === "1";
    if (reload) {
      docsCache.clear();
      documentCache.clear();
    }
    // In parallel: the failure of one repo does not stop the others.
    const read = await Promise.all(
      list.repos.map(
        async (
          entry,
        ): Promise<{ status: RepoStatus; items: TocaItem[]; project: ProjectSummary | null }> => {
          const result = await readEntry(entry, reload);
          if (result.error !== null) {
            return {
              status: { repo: entry.repo, readAt: result.readAt, error: result.error, notices: [] },
              items: [],
              project: null,
            };
          }
          const { items, notices, project } = result.interpretation;
          const states = project.tasks.map((task) => task.state);
          return {
            status: { repo: entry.repo, readAt: result.readAt, error: null, notices },
            items,
            project: {
              repo: entry.repo,
              milestone: project.milestone,
              tasksDone: states.filter((state) => state === "hecha").length,
              tasksTotal: states.length,
              taskStates: states,
              sessions: project.sessions,
              // The count comes from the list of what waits for Pedro: nothing is interpreted twice.
              tocaCount: items.length,
            },
          };
        },
      ),
    );
    const repos = read.map((entry) => entry.status);
    const oldest = repos.map((status) => status.readAt).sort()[0] ?? null;
    const order = new Map(repos.map((status, index) => [status.repo, index]));
    const summary: Summary = {
      readAt: oldest,
      list: "ok",
      repos,
      toca: sortItems(
        read.flatMap((entry) => entry.items),
        order,
      ),
      projects: read.flatMap((entry) => (entry.project === null ? [] : [entry.project])),
    };
    return c.json(summary);
  });

  /** The repo of a `/api/proyectos/:owner/:repo…` route, or the answer that says it is not in the list. */
  async function projectOf(
    c: Context,
  ): Promise<{ entry: RepoEntry; response: null } | { entry: null; response: Response }> {
    const list = await readRepoList(options.repoListPath);
    if (list.state === "unreadable") {
      return { entry: null, response: c.json(apiError("lista-no-legible", list.detail), 500) };
    }
    const asked = `${c.req.param("owner")}/${c.req.param("repo")}`.toLowerCase();
    const entry =
      list.state === "ok"
        ? list.repos.find((candidate) => candidate.repo.toLowerCase() === asked)
        : undefined;
    if (entry === undefined) {
      return {
        entry: null,
        response: c.json(
          apiError("repo-fuera-de-la-lista", "Ese repo no está en la lista de repos del panel."),
          404,
        ),
      };
    }
    return { entry, response: null };
  }

  app.get("/api/proyectos/:owner/:repo", async (c) => {
    const { entry, response } = await projectOf(c);
    if (entry === null) {
      return response;
    }
    const result = await readEntry(entry, false);
    if (result.error !== null) {
      return c.json(result.error, 502);
    }
    const { project, notices } = result.interpretation;
    const hito = project.milestone?.number ?? null;
    const docsKey = `${entry.repo.toLowerCase()}|${hito ?? "-"}`;
    const docs = await docsCache.get(docsKey, () => readDocs(options.github, entry.repo, hito));
    if (!docs.outcome.ok) {
      // A failure of GitHub is not kept: «Reintentar» asks again (only a reload is needed for what was read).
      docsCache.dropFailure(docsKey);
      return c.json(docs.outcome.error, 502);
    }
    const base = `https://github.com/${entry.repo}`;
    const detail: ProjectDetail = {
      repo: entry.repo,
      readAt: result.readAt,
      milestone: project.milestone,
      tasks: project.tasks,
      sessions: project.sessions,
      closed: project.closed,
      links: { issues: `${base}/issues`, pulls: `${base}/pulls` },
      notices,
      ...docs.outcome.value,
    };
    return c.json(detail);
  });

  app.get("/api/proyectos/:owner/:repo/documento", async (c) => {
    const { entry, response } = await projectOf(c);
    if (entry === null) {
      return response;
    }
    const ref = checkDocumentPath(c.req.query("ruta"));
    if (ref === null) {
      return c.json(
        apiError(
          "ruta-no-permitida",
          "Solo se pueden leer los documentos de docs/director/ (rama director), docs/decisiones/ y docs/specs/.",
        ),
        400,
      );
    }
    const documentKey = `${entry.repo.toLowerCase()}|${ref.path}`;
    const document = await documentCache.get(documentKey, () =>
      readDocument(options.github, entry.repo, ref),
    );
    if (!document.outcome.ok) {
      // «No está» is an answer and is kept until a reload; a failure of GitHub is not kept, so «Reintentar»
      // asks again.
      if (document.outcome.error.status === 502) {
        documentCache.dropFailure(documentKey);
      }
      return c.json(document.outcome.error.error, document.outcome.error.status);
    }
    return c.json(document.outcome.value);
  });

  const site = options.site;
  if (site !== undefined) {
    // Everything that is not the API: the built page and its files. `pathname` stays percent-encoded.
    app.get("*", async (c) => {
      const answer = await site.answer(new URL(c.req.url).pathname);
      if (answer.kind === "not-built") {
        return c.json(
          apiError("error-interno", "La página no está construida: ejecuta «npm start»."),
          500,
        );
      }
      if (answer.kind === "not-found") {
        return c.json(apiError("ruta-no-encontrada", "Esa ruta no existe."), 404);
      }
      return c.body(answer.body as Uint8Array<ArrayBuffer>, 200, {
        "Content-Type": answer.contentType,
        "X-Content-Type-Options": "nosniff",
        // The page changes with every build: the browser asks again.
        "Cache-Control": "no-cache",
      });
    });
  }

  app.notFound((c) => c.json(apiError("ruta-no-encontrada", "Esa ruta no existe."), 404));

  app.onError((error, c) => {
    console.error("Error del panel:", error);
    return c.json(apiError("error-interno", "El panel ha fallado al responder."), 500);
  });

  return app;
}
