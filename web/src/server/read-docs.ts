// The documents of a project (hito-1.md, «Documentos, especificación y decisiones»): the files of the
// `director` branch that exist, the excerpt of the specification of the hito in progress, the ADR, and
// one document by its route. It is a read apart from the one of the repo (`read-repo.ts`): what the
// summary needs does not wait for it, and it has its own cache. A failure of GitHub is the error of
// the route that asked, with the same codes as the read of a repo; a document that is not there is not
// a failure for the lists (it is left out) but it is for the route of the document itself.
import {
  type ApiError,
  DIRECTOR_DOCUMENTS,
  type DocumentView,
  type ProjectDecision,
  type ProjectDocument,
  type RepoError,
  type SpecificationExcerpt,
} from "../shared/api.ts";
import { checkDocumentPath, type DocumentRef, documentUrl } from "./document-path.ts";
import type { GitHub, GitHubFailure, GitHubResult } from "./github.ts";
import { firstTitle, metadataOf, sectionOf } from "./markdown-text.ts";
import type { Outcome } from "./read-cache.ts";
import { repoError } from "./read-repo.ts";
import { normalize } from "./repo-data.ts";

/** What the page needs of the documents of a project, besides what `/api/proyectos/REPO` already says. */
export interface DocsRead {
  director: boolean;
  documents: ProjectDocument[];
  specification: SpecificationExcerpt | null;
  decisions: ProjectDecision[];
}

/** A GitHub failure, carried up to the one place that turns it into an error. */
class DocsFailure extends Error {
  override name = "DocsFailure";
  readonly failure: GitHubFailure;

  constructor(failure: GitHubFailure) {
    super("lectura fallida");
    this.failure = failure;
  }
}

function isNotFound(result: GitHubResult<unknown>): boolean {
  return !result.ok && result.failure.kind === "http" && result.failure.status === 404;
}

/** The text of a file: `null` if it does not exist, a failure for any other error. */
async function readFile(github: GitHub, route: string): Promise<string | null> {
  const result = await github.getText("GET", route);
  if (result.ok) {
    return result.data;
  }
  if (isNotFound(result)) {
    return null;
  }
  throw new DocsFailure(result.failure);
}

/** The names of the files of a folder: `null` if the folder does not exist. */
async function listFiles(github: GitHub, route: string): Promise<string[] | null> {
  const result = await github.getJson("GET", route);
  if (isNotFound(result)) {
    return null;
  }
  if (!result.ok) {
    throw new DocsFailure(result.failure);
  }
  const entries = Array.isArray(result.data) ? result.data : [];
  return entries.flatMap((entry) => {
    const file = normalize.record(entry);
    const name = normalize.text(file?.name);
    return file?.type === "file" && name !== null ? [name] : [];
  });
}

const OBJECTIVE = (title: string) => title.toLowerCase() === "objetivo";
const VALIDATION = (title: string) => title.toLowerCase() === "validación funcional";
const EXIT_CRITERIA = (title: string) => title.toLowerCase() === "criterios de salida";

/** The excerpt of the specification of hito `hito`; a missing file or section is `null`. */
async function readSpecification(
  github: GitHub,
  repo: string,
  hito: number,
): Promise<SpecificationExcerpt> {
  const path = `docs/specs/hito-${hito}.md`;
  const [spec, hitos] = await Promise.all([
    readFile(github, `repos/${repo}/contents/${path}`),
    readFile(github, `repos/${repo}/contents/docs/hitos.md`),
  ]);
  // The hito in `docs/hitos.md` is «## Hito N — …»; «Hito 1.1» and «Hito 10» are others.
  const thisHito = new RegExp(`^Hito ${hito}(?![\\d.])`);
  const hitoSection = hitos === null ? null : sectionOf(hitos, 2, (title) => thisHito.test(title));
  return {
    hito,
    path,
    url: `https://github.com/${repo}/blob/HEAD/${path}`,
    objective: spec === null ? null : sectionOf(spec, 2, OBJECTIVE),
    exitCriteria: hitoSection === null ? null : sectionOf(hitoSection, 3, EXIT_CRITERIA),
    validation: spec === null ? null : sectionOf(spec, 2, VALIDATION),
  };
}

/** `AAAA-MM-DD` as midnight UTC; anything else is not a date. */
function dayToIso(value: string | null): string | null {
  const match = value === null ? null : /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (value === null || match === null) {
    return null;
  }
  const iso = `${value}T00:00:00Z`;
  const date = new Date(iso);
  // `2026-13-45` is no date at all, and `2026-02-31` is another day than the one written.
  return Number.isNaN(date.getTime()) || !date.toISOString().startsWith(value) ? null : iso;
}

/** The ADR of `docs/decisiones/NNNN-….md`: only what `/documento` admits, as the page asks for it by path. */
function decisionPath(name: string): string | null {
  const path = `docs/decisiones/${name}`;
  return /^\d{4}-.+\.md$/.test(name) && checkDocumentPath(path) !== null ? path : null;
}

function decisionOf(name: string, path: string, markdown: string): ProjectDecision {
  const heading = firstTitle(markdown)?.replace(/^ADR\s+\d+\s*[—–-]\s*/i, "") ?? "";
  return {
    number: Number(name.slice(0, 4)),
    title: heading === "" ? name.replace(/\.md$/, "") : heading,
    type: metadataOf(markdown, "Tipo"),
    decidedBy: metadataOf(markdown, "Decidido por"),
    date: dayToIso(metadataOf(markdown, "Fecha")),
    path,
  };
}

/** From the most recent to the oldest; an ADR without a date is the oldest, and the number breaks ties. */
function byRecency(a: ProjectDecision, b: ProjectDecision): number {
  const dates =
    (a.date === null ? 0 : Date.parse(a.date)) - (b.date === null ? 0 : Date.parse(b.date));
  return dates === 0 ? b.number - a.number : -dates;
}

/** How many ADR files are asked of GitHub at once: a project with many does not fire them all together. */
export const ADR_READS_AT_ONCE = 8;

/** `work` on every item, with at most `limit` in progress; the results are in the order of the items. */
async function mapAtMost<T, R>(
  items: T[],
  limit: number,
  work: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next;
      next += 1;
      results[index] = await work(items[index] as T);
    }
  });
  await Promise.all(workers);
  return results;
}

async function readDecisions(github: GitHub, repo: string): Promise<ProjectDecision[]> {
  const names = await listFiles(github, `repos/${repo}/contents/docs/decisiones`);
  if (names === null) {
    return [];
  }
  const read = await mapAtMost(names, ADR_READS_AT_ONCE, async (name) => {
    const path = decisionPath(name);
    if (path === null) {
      return null;
    }
    // A file that is gone by now (it was in the list) is left out, not a failure.
    const text = await readFile(github, `repos/${repo}/contents/${path}`);
    return text === null ? null : decisionOf(name, path, text);
  });
  return read.flatMap((decision) => (decision === null ? [] : [decision])).sort(byRecency);
}

async function readAll(github: GitHub, repo: string, hito: number | null): Promise<DocsRead> {
  const [files, specification, decisions] = await Promise.all([
    listFiles(github, `repos/${repo}/contents/docs/director?ref=director`),
    hito === null ? Promise.resolve(null) : readSpecification(github, repo, hito),
    readDecisions(github, repo),
  ]);
  const present = new Set(files ?? []);
  return {
    director: files !== null,
    documents: DIRECTOR_DOCUMENTS.filter(({ file }) => present.has(file)).map(
      ({ kind, file, title }) => ({ kind, title, path: `docs/director/${file}` }),
    ),
    specification,
    decisions,
  };
}

/** Reads the documents of a project. Never rejects: anything unexpected is `github-no-responde`. */
export async function readDocs(
  github: GitHub,
  repo: string,
  hito: number | null,
): Promise<Outcome<DocsRead, RepoError>> {
  try {
    return { ok: true, value: await readAll(github, repo, hito) };
  } catch (error) {
    if (error instanceof DocsFailure) {
      return { ok: false, error: repoError(error.failure, repo, false) };
    }
    const detail = error instanceof Error ? error.message : String(error);
    return { ok: false, error: repoError({ kind: "no-response", detail }, repo, false) };
  }
}

/** Why a document could not be given, with the HTTP status of the answer. */
export interface DocumentFailure {
  status: 404 | 502;
  error: ApiError;
}

/** Reads the document of a route that `checkDocumentPath` admitted. Never rejects. */
export async function readDocument(
  github: GitHub,
  repo: string,
  ref: DocumentRef,
): Promise<Outcome<DocumentView, DocumentFailure>> {
  try {
    const query = ref.branch === null ? "" : `?ref=${ref.branch}`;
    const markdown = await readFile(github, `repos/${repo}/contents/${ref.path}${query}`);
    if (markdown === null) {
      return {
        ok: false,
        error: {
          status: 404,
          error: {
            error: "documento-no-encontrado",
            detalle: `El documento ${ref.path} no está en ${repo}.`,
          },
        },
      };
    }
    const name = ref.path.slice(ref.path.lastIndexOf("/") + 1).replace(/\.md$/, "");
    return {
      ok: true,
      value: {
        path: ref.path,
        title: firstTitle(markdown) ?? name,
        markdown,
        url: documentUrl(repo, ref),
      },
    };
  } catch (error) {
    const failure: GitHubFailure =
      error instanceof DocsFailure
        ? error.failure
        : { kind: "no-response", detail: error instanceof Error ? error.message : String(error) };
    return { ok: false, error: { status: 502, error: repoError(failure, repo, false) } };
  }
}
