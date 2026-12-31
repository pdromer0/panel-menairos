// «Leído de GitHub hace …» and its exact time.

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** «hace unos segundos», «hace 5 min», «hace 2 h», «hace 3 d». A moment in the future counts as now. */
export function formatAgo(readAt: string, now: number): string {
  const elapsed = now - Date.parse(readAt);
  if (!(elapsed >= MINUTE)) {
    return "hace unos segundos";
  }
  if (elapsed < HOUR) {
    return `hace ${Math.floor(elapsed / MINUTE)} min`;
  }
  if (elapsed < DAY) {
    return `hace ${Math.floor(elapsed / HOUR)} h`;
  }
  return `hace ${Math.floor(elapsed / DAY)} d`;
}

const two = (value: number) => String(value).padStart(2, "0");

/** The day in the local zone: `DD/MM/AAAA`. */
export function formatDay(moment: string): string {
  const date = new Date(moment);
  return `${two(date.getDate())}/${two(date.getMonth() + 1)}/${date.getFullYear()}`;
}

/** The exact time in the local zone: `DD/MM/AAAA HH:MM:SS`. */
export function formatExact(readAt: string): string {
  const date = new Date(readAt);
  const day = `${two(date.getDate())}/${two(date.getMonth() + 1)}/${date.getFullYear()}`;
  const time = `${two(date.getHours())}:${two(date.getMinutes())}:${two(date.getSeconds())}`;
  return `${day} ${time}`;
}
