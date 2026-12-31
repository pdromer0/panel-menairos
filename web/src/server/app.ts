// The HTTP app of the local server (diseno.md, «Servidor local» and «Contrato de la API»): only
// requests whose `Host` is the panel itself, only GET, and the JSON API.
import { Hono } from "hono";
import type {
  ApiError,
  ErrorCode,
  RepoError,
  RepoStatus,
  Summary,
  TocaItem,
} from "../shared/api.ts";
import type { GitHub } from "./github.ts";
import { interpretRepo, sortItems } from "./interpret.ts";
import { createReadCache, type ReadCache } from "./read-cache.ts";
import { type RepoData, readRepo, repoError } from "./read-repo.ts";
import { readRepoList } from "./repo-list.ts";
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

export function createApp(options: AppOptions): Hono {
  const now = options.now ?? Date.now;
  const cache: ReadCache<RepoData, RepoError> = createReadCache({ now });
  const allowedHosts = new Set([`127.0.0.1:${options.port}`, `localhost:${options.port}`]);
  // On port 80, browsers leave the port out of `Host`.
  if (options.port === 80) {
    allowedHosts.add("127.0.0.1");
    allowedHosts.add("localhost");
  }
  const app = new Hono();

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
      const summary: Summary = { readAt: null, list: list.state, repos: [], toca: [] };
      return c.json(summary);
    }
    const reload = c.req.query("recargar") === "1";
    // In parallel: the failure of one repo does not stop the others.
    const read = await Promise.all(
      list.repos.map(
        async ({ repo, folder }): Promise<{ status: RepoStatus; items: TocaItem[] }> => {
          const failed = (detail: string) => ({
            status: {
              repo,
              readAt: new Date(now()).toISOString(),
              error: repoError({ kind: "no-response", detail }, repo, true),
              notices: [],
            },
            items: [],
          });
          try {
            const settled = await cache.get(
              repo.toLowerCase(),
              () => readRepo(options.github, repo),
              reload,
            );
            const readAt = new Date(settled.at).toISOString();
            if (!settled.outcome.ok) {
              return {
                status: { repo, readAt, error: settled.outcome.error, notices: [] },
                items: [],
              };
            }
            // The read is kept; what it means is worked out on every request, with the clock of now.
            const { items, notices } = interpretRepo({
              repo,
              folder,
              data: settled.outcome.value,
              now: now(),
            });
            return { status: { repo, readAt, error: null, notices }, items };
          } catch (error) {
            return failed(error instanceof Error ? error.message : String(error));
          }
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
    };
    return c.json(summary);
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
