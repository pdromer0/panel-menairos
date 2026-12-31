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
  type RepoNotice,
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
  /** What the ADR do not have of the format of the template, one line each, for Pedro. */
  problems: string[];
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

/**
 * What GitHub answers for a folder asked as if it were a file: the listing of its entries, as JSON. A route
 * to a folder is no document, so it is «no está».
 */
function isFolderListing(text: string): boolean {
  if (!text.trimStart().startsWith("[")) {
    return false;
  }
  try {
    const entries: unknown = JSON.parse(text);
    return (
      Array.isArray(entries) &&
      entries.length > 0 &&
      entries.every((entry) => {
        const record = normalize.record(entry);
        // What GitHub gives for every entry of a folder; a JSON file that merely looks like one is a file.
        return (
          typeof record?.name === "string" &&
          typeof record.path === "string" &&
          typeof record.type === "string" &&
          typeof record.html_url === "string"
        );
      })
    );
  } catch {
    return false;
  }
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

/** An ADR as the list shows it, and what it does not have of the format of the template. */
interface DecisionRead {
  decision: ProjectDecision;
  /** One line for Pedro per thing wrong; nothing is made up to fill it. */
  problems: string[];
}

function decisionOf(name: string, path: string, markdown: string): DecisionRead {
  const heading = firstTitle(markdown)?.replace(/^ADR\s+\d+\s*[—–-]\s*/i, "") ?? "";
  const type = metadataOf(markdown, "Tipo");
  const decidedBy = metadataOf(markdown, "Decidido por");
  const day = metadataOf(markdown, "Fecha");
  const date = dayToIso(day);
  const problems: string[] = [];
  if (heading === "") {
    problems.push("no tiene título (un «# ADR NNNN — título»)");
  }
  const missing = [
    ...(day === null ? ["Fecha"] : []),
    ...(type === null ? ["Tipo"] : []),
    ...(decidedBy === null ? ["Decidido por"] : []),
  ];
  if (missing.length > 0) {
    problems.push(`le falta ${missing.map((line) => `«- **${line}:**»`).join(", ")}`);
  }
  if (day !== null && date === null) {
    problems.push(`su fecha «${day}» no es un día (AAAA-MM-DD)`);
  }
  return {
    decision: {
      number: Number(name.slice(0, 4)),
      // A list needs something to show: the name of the file stands in, and the notice says there was no title.
      title: heading === "" ? name.replace(/\.md$/, "") : heading,
      type,
      decidedBy,
      date,
      path,
    },
    problems: problems.map((problem) => `${path}: ${problem}.`),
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

async function readDecisions(
  github: GitHub,
  repo: string,
): Promise<{ decisions: ProjectDecision[]; problems: string[] }> {
  const names = await listFiles(github, `repos/${repo}/contents/docs/decisiones`);
  if (names === null) {
    return { decisions: [], problems: [] };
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
  const found = read.flatMap((one) => (one === null ? [] : [one]));
  // The problems keep the order of the list of GitHub, which does not depend on the dates.
  return {
    decisions: found.map((one) => one.decision).sort(byRecency),
    problems: found.flatMap((one) => one.problems),
  };
}

async function readAll(github: GitHub, repo: string, hito: number | null): Promise<DocsRead> {
  const [files, specification, adr] = await Promise.all([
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
    decisions: adr.decisions,
    problems: adr.problems,
  };
}

const MAX_PROBLEMS = 8;

/**
 * The notices of the project with the ADR that do not have the format of the template: they go under the
 * «Formato de Menairos no reconocido» that the project already has, or give it (hito-1.md, «Formatos de
 * Menairos 3.2.1»; diseno.md, «Formato que no reconoce»).
 */
export function withFormatProblems(notices: RepoNotice[], problems: string[]): RepoNotice[] {
  if (problems.length === 0) {
    return notices;
  }
  const shown = problems.slice(0, MAX_PROBLEMS);
  if (problems.length > MAX_PROBLEMS) {
    // It counts the lines of the ADR that were cut, not those the notice already had.
    shown.push(`Y ${problems.length - MAX_PROBLEMS} más de los ADR.`);
  }
  if (!notices.some((notice) => notice.code === "formato-no-reconocido")) {
    return [
      { code: "formato-no-reconocido", title: "Formato de Menairos no reconocido", details: shown },
      ...notices,
    ];
  }
  return notices.map((notice) =>
    notice.code === "formato-no-reconocido"
      ? { ...notice, details: [...notice.details, ...shown] }
      : notice,
  );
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
    if (markdown === null || isFolderListing(markdown)) {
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
