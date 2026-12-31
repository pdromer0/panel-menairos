// The filter by project of «Lo que le toca a Pedro» (hito-1.md, «Estados del filtro»). The address is
// the state: `?proyecto=DUEÑO/REPO` says the project, and the page works the rest out from it and from
// the last summary. That is how opening an address, going back in the browser and a new summary all
// get the same treatment, as the table says.
import type { Summary } from "../shared/api.ts";

/** The name of the parameter of the address. */
export const FILTER_PARAM = "proyecto";

export interface FilterOption {
  repo: string;
  /** How many things wait for Pedro in it. */
  count: number;
}

/** What the filter offers apart from «Todos»: the projects with something waiting, in the list's order. */
export function filterOptions(summary: Summary): FilterOption[] {
  return summary.repos.flatMap(({ repo }) => {
    const count = summary.toca.filter((item) => item.repo === repo).length;
    return count === 0 ? [] : [{ repo, count }];
  });
}

export interface ResolvedFilter {
  /** The project that is filtered, as the list writes it; `null` is «Todos». */
  project: string | null;
  /** The address names a project that cannot be filtered: it has to lose the parameter. */
  fixAddress: boolean;
}

/**
 * The filter that an address means. A project that is not offered (it is not in the list or has nothing
 * waiting) cannot be filtered: it is «Todos» and the address is fixed. GitHub does not tell upper from
 * lower case in a repo, and neither does this.
 */
export function resolveFilter(param: string | null, offered: string[]): ResolvedFilter {
  if (param === null) {
    return { project: null, fixAddress: false };
  }
  const found = offered.find((repo) => repo.toLowerCase() === param.toLowerCase());
  return found === undefined
    ? { project: null, fixAddress: true }
    : { project: found, fixAddress: false };
}

export type FilterChange =
  /** Nothing changes: not even the address. */
  | { navigate: false }
  /** A new entry in the history with this parameter (`null` takes it out). */
  | { navigate: true; param: string | null };

/** What choosing `choice` does (`null` is «Todos») when `current` is filtered. */
export function chooseFilter(
  current: string | null,
  choice: string | null,
  offered: string[],
): FilterChange {
  if (choice === current) {
    return { navigate: false };
  }
  if (choice !== null && !offered.includes(choice)) {
    return { navigate: false };
  }
  return { navigate: true, param: choice };
}
