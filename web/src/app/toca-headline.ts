// The headline of «Lo que le toca a Pedro» and the line under it (hito-1.md, «Lo que le toca a Pedro»).
import type { TocaItem } from "../shared/api.ts";
import { formatWaiting, waitingMinutes } from "./waiting.ts";

/**
 * «Te tocan N cosas», and with a project filtered «Te tocan N en PROYECTO»; with one, in the singular
 * («Te toca 1 cosa», «Te toca 1 en PROYECTO»); with none, «Nada te espera».
 */
export function tocaHeadline(count: number, project: string | null): string {
  if (count === 0) {
    return "Nada te espera";
  }
  const verb = count === 1 ? "Te toca" : "Te tocan";
  if (project !== null) {
    return `${verb} ${count} en ${project}`;
  }
  return count === 1 ? `${verb} 1 cosa` : `${verb} ${count} cosas`;
}

/** The line under the headline: what has waited longest. `items` go from what waits most to what waits least. */
export function oldestLine(items: TocaItem[], now: number): string | null {
  const first = items[0];
  if (first === undefined) {
    return null;
  }
  const waited = formatWaiting(waitingMinutes(first.since, now));
  return `La que más lleva esperando: ${first.label.toLowerCase()} en ${first.repo}, ${waited}.`;
}
