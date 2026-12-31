// Lists of more than 100 (hito-1.md, «Formatos de Menairos 3.2.1»): every list is asked with
// `per_page=100` and all its pages are read, always through the one piece that reads GitHub and always
// with GET. Page 1 is the route as it is; page N is the same route with `&page=N`. A list ends at the
// first page with fewer than 100 elements. If one page fails, the whole read fails with its code: a
// list is never shown half read.
import type { GitHub, GitHubResult } from "./github.ts";

export const PAGE_SIZE = 100;
/** A guard against a list that never ends: 10 000 elements. Reaching it is a failure, not a cut. */
export const MAX_PAGES = 100;

export interface PagesOptions {
  /** Takes the elements of a page; `null` if the answer is not a list. */
  extract?: (data: unknown) => unknown[] | null;
  /** Called with everything read so far; `true` ends the read (events: the label was found). */
  enough?: (items: unknown[]) => boolean;
  /**
   * What to do when the guard is reached: fail (the default, so a list is never shown half read) or
   * give what was read. Only for a read that looks for something and can live without it (events).
   */
  atLimit?: "fail" | "stop";
}

function wholeList(data: unknown): unknown[] | null {
  return Array.isArray(data) ? data : null;
}

/** The elements of a list route (`…?per_page=100`), page after page. */
export async function readPages(
  github: GitHub,
  route: string,
  options: PagesOptions = {},
): Promise<GitHubResult<unknown[]>> {
  const extract = options.extract ?? wholeList;
  const items: unknown[] = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const result = await github.getJson("GET", page === 1 ? route : `${route}&page=${page}`);
    if (!result.ok) {
      return result;
    }
    const elements = extract(result.data);
    if (elements === null) {
      return {
        ok: false,
        failure: { kind: "no-response", detail: "respuesta que no es una lista" },
      };
    }
    items.push(...elements);
    if (elements.length < PAGE_SIZE || options.enough?.(items) === true) {
      return { ok: true, data: items };
    }
  }
  if (options.atLimit === "stop") {
    return { ok: true, data: items };
  }
  return {
    ok: false,
    failure: { kind: "no-response", detail: `más de ${MAX_PAGES} páginas` },
  };
}

/** The `check_runs` of a check-runs answer, or `null`. */
export function checkRunsOf(data: unknown): unknown[] | null {
  const list = (data as { check_runs?: unknown } | null)?.check_runs;
  return Array.isArray(list) ? list : null;
}
