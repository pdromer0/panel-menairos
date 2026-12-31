import type { TocaItem } from "../shared/api.ts";
import { CopyButton } from "./copy-button.tsx";
import { itemId } from "./toca-scale.tsx";
import { formatWaiting, waitingMinutes } from "./waiting.ts";

/** What waits for Pedro, from what has waited most to what has waited least (the server sorts it). */
export function TocaList({ items, now }: { items: TocaItem[]; now: number }) {
  return (
    <ol className="toca-list" aria-label="Lo que te toca">
      {items.map((item, index) => (
        <li key={`${item.type}|${item.url}|${item.reference}`} id={itemId(index)}>
          <span className={`kind ${item.type}`}>{item.label}</span>
          <div>
            <div className="what">{item.what}</div>
            <div className="meta">
              {item.repo} ·{" "}
              <a className="ref" href={item.url} target="_blank" rel="noopener noreferrer">
                {item.reference}
              </a>
            </div>
          </div>
          <span className="waited">{formatWaiting(waitingMinutes(item.since, now))}</span>
          {item.command !== null && (
            <div className="order">
              <code>{item.command}</code>
              <CopyButton command={item.command} />
            </div>
          )}
          <div className="note">{item.note}</div>
        </li>
      ))}
    </ol>
  );
}
