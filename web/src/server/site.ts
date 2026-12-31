// Serves the page the build left in a folder (diseno.md, «Servidor local»): its files, and
// `index.html` for any other path, so React Router can resolve the route in the browser. The API
// and `/assets/` never fall back to `index.html`: a missing one is a 404.
import { readFile, realpath, stat } from "node:fs/promises";
import path from "node:path";

const CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
};

/** What the site answers: a file, the page itself, or a path that does not exist. */
export type SiteAnswer =
  | { kind: "file"; body: Uint8Array; contentType: string }
  | { kind: "not-found" }
  | { kind: "not-built" };

export interface Site {
  /** `pathname` is the one of the request URL, still percent-encoded. */
  answer(pathname: string): Promise<SiteAnswer>;
}

/** `pathname` decoded and as an absolute path inside `root`, or `null` if it leaves `root`. */
function insideRoot(root: string, pathname: string): string | null {
  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  if (decoded.includes("\0") || decoded.includes("\\")) {
    return null;
  }
  const resolved = path.resolve(root, `.${decoded}`);
  return resolved === root || resolved.startsWith(root + path.sep) ? resolved : null;
}

/** The file, if it is a regular one whose real path (symbolic links followed) is inside `root`. */
async function readIfFile(root: string, file: string): Promise<Uint8Array | null> {
  try {
    const real = await realpath(file);
    const realRoot = await realpath(root);
    if (!real.startsWith(realRoot + path.sep) || !(await stat(real)).isFile()) {
      return null;
    }
    return await readFile(real);
  } catch {
    return null;
  }
}

/** A dotfile (`.env`, `.git/…`) is never served, though its address still falls to the page. */
function isHidden(root: string, file: string): boolean {
  return path
    .relative(root, file)
    .split(path.sep)
    .some((segment) => segment.startsWith("."));
}

export function createSite(folder: string): Site {
  const root = path.resolve(folder);
  const indexFile = path.join(root, "index.html");

  async function page(): Promise<SiteAnswer> {
    const body = await readIfFile(root, indexFile);
    return body === null
      ? { kind: "not-built" }
      : { kind: "file", body, contentType: CONTENT_TYPES[".html"] as string };
  }

  return {
    async answer(pathname) {
      const file = insideRoot(root, pathname);
      if (file === null) {
        return { kind: "not-found" };
      }
      // The first folder of the decoded, normalised path: `/%61pi/x` and `/a/../api/x` are `api` too.
      const first = path.relative(root, file).split(path.sep)[0];
      if (first === "api") {
        return { kind: "not-found" };
      }
      if (pathname !== "/" && file !== root && !isHidden(root, file)) {
        const body = await readIfFile(root, file);
        if (body !== null) {
          const contentType =
            CONTENT_TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream";
          return { kind: "file", body, contentType };
        }
      }
      if (first === "assets") {
        return { kind: "not-found" };
      }
      return page();
    },
  };
}
