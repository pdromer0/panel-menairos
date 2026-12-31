import type { TocaItem } from "../shared/api.ts";
import { SCALE_MARKS, scalePosition, waitingMinutes } from "./waiting.ts";

/** The id of an item of the list, which its mark on the scale links to. */
export function itemId(index: number): string {
  return `toca-${index}`;
}

/**
 * The time scale: from 10 minutes to 3 days, logarithmic. Each thing is a mark with its short reference
 * that links to its place in the list; what is outside the scale goes to the edge. `items` are the ones
 * shown, each with its place `index` in the list.
 */
export function TocaScale({ items, now }: { items: TocaItem[]; now: number }) {
  return (
    <nav className="scale" aria-label="Lo que espera, por tiempo">
      <div className="ruler" aria-hidden="true" />
      {SCALE_MARKS.map(([minutes, label]) => (
        <div
          key={minutes}
          className="tick"
          style={{ left: `${scalePosition(minutes)}%` }}
          aria-hidden="true"
        >
          <span>{label}</span>
        </div>
      ))}
      {items.map((item, index) => (
        <a
          key={itemId(index)}
          className={index % 2 === 0 ? "needle" : "needle high"}
          href={`#${itemId(index)}`}
          style={{ left: `${scalePosition(waitingMinutes(item.since, now))}%` }}
        >
          <b>{item.shortReference}</b>
          <i aria-hidden="true" />
        </a>
      ))}
    </nav>
  );
}
