import { useEffect } from "react";
import { useSearchParams } from "react-router";
import type { Summary } from "../shared/api.ts";
import {
  chooseFilter,
  FILTER_PARAM,
  type FilterOption,
  filterOptions,
  resolveFilter,
} from "./toca-filter.ts";
import { oldestLine, tocaHeadline } from "./toca-headline.ts";
import { TocaList } from "./toca-list.tsx";
import { TocaScale } from "./toca-scale.tsx";
import { useNow } from "./use-now.ts";

/** Changing the filter does not move the page (hito-1.md «Página base»). */
const KEEP_PLACE = { preventScrollReset: true } as const;

/** The buttons «Todos» and one per project with something waiting, each with its count. */
function Filter({
  options,
  total,
  project,
  onChoose,
}: {
  options: FilterOption[];
  total: number;
  project: string | null;
  onChoose: (choice: string | null) => void;
}) {
  return (
    <fieldset className="filter" aria-label="Filtrar por proyecto">
      <button type="button" aria-pressed={project === null} onClick={() => onChoose(null)}>
        Todos <em>{total}</em>
      </button>
      {options.map(({ repo, count }) => (
        <button
          type="button"
          key={repo.toLowerCase()}
          aria-pressed={project === repo}
          onClick={() => onChoose(repo)}
        >
          {repo} <em>{count}</em>
        </button>
      ))}
    </fieldset>
  );
}

/**
 * «Lo que le toca a Pedro»: the headline, the filter, the time scale and the list. The filter lives in
 * the address (`?proyecto=DUEÑO/REPO`) and everything else is worked out from it and from the summary
 * (hito-1.md, «Estados del filtro»).
 */
export function TocaSection({ summary }: { summary: Summary }) {
  const [params, setParams] = useSearchParams();
  const now = useNow(summary.readAt);
  const options = filterOptions(summary);
  const offered = options.map(({ repo }) => repo);
  const param = params.get(FILTER_PARAM);
  const { project, fixAddress } = resolveFilter(param, offered);

  // An address that names what cannot be filtered loses the parameter, in place of that address: going
  // back does not return to it.
  useEffect(() => {
    if (fixAddress) {
      setParams(
        (current) => {
          const next = new URLSearchParams(current);
          next.delete(FILTER_PARAM);
          return next;
        },
        { replace: true, ...KEEP_PLACE },
      );
    }
  }, [fixAddress, setParams]);

  const shown = project === null ? summary.toca : summary.toca.filter((i) => i.repo === project);
  const oldest = oldestLine(shown, now);

  function choose(choice: string | null) {
    const change = chooseFilter(project, choice, offered);
    if (!change.navigate) {
      return;
    }
    setParams((current) => {
      const next = new URLSearchParams(current);
      if (change.param === null) {
        next.delete(FILTER_PARAM);
      } else {
        next.set(FILTER_PARAM, change.param);
      }
      return next;
    }, KEEP_PLACE);
  }

  return (
    <section className="wrap reading toca" aria-labelledby="headline-title">
      <h2 id="headline-title">{tocaHeadline(shown.length, project)}</h2>
      {oldest !== null && <p>{oldest}</p>}
      {options.length > 0 && (
        <Filter options={options} total={summary.toca.length} project={project} onChoose={choose} />
      )}
      {shown.length > 0 && (
        <>
          <TocaScale items={shown} now={now} />
          <TocaList items={shown} now={now} />
        </>
      )}
    </section>
  );
}
