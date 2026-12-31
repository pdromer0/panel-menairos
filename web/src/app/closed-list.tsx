import type { ClosedMilestone } from "../shared/api.ts";
import { formatDay } from "./format-time.ts";
import { closedLabel } from "./project-labels.ts";

/** The hitos closed, from the most recent to the oldest: version, hito, date and the link to its release. */
export function ClosedList({ closed }: { closed: ClosedMilestone[] }) {
  if (closed.length === 0) {
    return <p className="empty">Aún no hay hitos cerrados</p>;
  }
  return (
    <ul className="cerr">
      {closed.map((one) => (
        <li key={one.version}>
          <b className="version">{one.version}</b>
          <span>{closedLabel(one.number, one.title)}</span>
          <time dateTime={one.date} className="date">
            {formatDay(one.date)}
          </time>
          <a className="ref" href={one.url}>
            Release
          </a>
        </li>
      ))}
    </ul>
  );
}
