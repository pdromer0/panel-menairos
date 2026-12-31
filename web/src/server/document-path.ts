// The routes `/api/proyectos/REPO/documento` admits (diseno.md, «Contrato de la API»): a file of
// `docs/director/` (read on the `director` branch), of `docs/decisiones/` or of `docs/specs/` (read on
// the default branch). Anything else, also with `..`, absolute or percent-encoded, is not admitted: the
// route is checked here, before it is part of any request to GitHub. Whether the route is a file or a
// folder GitHub says: `readDocument` does not take a folder for a document.

/** A route that passed the check, and the branch it is read from (`null`: the default branch). */
export interface DocumentRef {
  /** `docs/FOLDER/…/FILE`, as it was asked. */
  path: string;
  branch: "director" | null;
}

const FOLDERS = new Set(["director", "decisiones", "specs"]);
/** A segment starts with a letter, a digit or `_`, so `.` and `..` are out; `..` inside is out too. */
const SEGMENT = /^[A-Za-z0-9_][A-Za-z0-9._-]*$/;
const MAX_LENGTH = 200;

/** The route as a reference to read, or `null` if it is not admitted. */
export function checkDocumentPath(value: unknown): DocumentRef | null {
  if (typeof value !== "string" || value.length === 0 || value.length > MAX_LENGTH) {
    return null;
  }
  const segments = value.split("/");
  const [root, folder] = segments;
  const valid =
    segments.length >= 3 &&
    root === "docs" &&
    folder !== undefined &&
    FOLDERS.has(folder) &&
    segments.every((segment) => SEGMENT.test(segment) && !segment.includes(".."));
  if (!valid) {
    return null;
  }
  return { path: value, branch: folder === "director" ? "director" : null };
}

/**
 * The document on GitHub. The default branch is written `HEAD`, which GitHub sends to its real name:
 * the panel does not need to know it.
 */
export function documentUrl(repo: string, ref: DocumentRef): string {
  return `https://github.com/${repo}/blob/${ref.branch ?? "HEAD"}/${ref.path}`;
}
