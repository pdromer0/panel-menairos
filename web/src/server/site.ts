// Serves the page the build left in a folder (diseno.md, «Servidor local»): its files, and
// `index.html` for any other path, so React Router can resolve the route in the browser. The API
// and `/assets/` never fall back to `index.html`: a missing one is a 404.
import { readFile, stat } from "node:fs/promises";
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

async function readIfFile(file: string): Promise<Uint8Array | null> {
  try {
    if (!(await stat(file)).isFile()) {
      return null;
    }
    return await readFile(file);
  } catch {
    return null;
  }
}

export function createSite(folder: string): Site {
  const root = path.resolve(folder);
  const indexFile = path.join(root, "index.html");

  async function page(): Promise<SiteAnswer> {
    const body = await readIfFile(indexFile);
    return body === null
      ? { kind: "not-built" }
      : { kind: "file", body, contentType: CONTENT_TYPES[".html"] as string };
  }

  return {
    async answer(pathname) {
      if (pathname === "/api" || pathname.startsWith("/api/")) {
        return { kind: "not-found" };
      }
      const file = insideRoot(root, pathname);
      if (file === null) {
        return { kind: "not-found" };
      }
      if (pathname !== "/" && file !== root) {
        const body = await readIfFile(file);
        if (body !== null) {
          const contentType =
            CONTENT_TYPES[path.extname(file).toLowerCase()] ?? "application/octet-stream";
          return { kind: "file", body, contentType };
        }
      }
      if (pathname.startsWith("/assets/")) {
        return { kind: "not-found" };
      }
      return page();
    },
  };
}
