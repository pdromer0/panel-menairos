// The time something has waited for Pedro and where it goes on the scale (hito-1.md, «Lo que le toca a
// Pedro»): «40 min», «5 h», «2 d», and a logarithmic scale from 10 minutes to 3 days.

const MINUTE = 60_000;
const HOUR = 60;
const DAY = 24 * HOUR;

/** The ends of the scale, in minutes. What is outside goes to the edge. */
export const SCALE_MIN = 10;
export const SCALE_MAX = 3 * DAY;

/** The marks of the scale, in minutes, with their label. */
export const SCALE_MARKS: readonly (readonly [number, string])[] = [
  [10, "10 min"],
  [60, "1 h"],
  [360, "6 h"],
  [DAY, "1 d"],
  [SCALE_MAX, "3 d"],
];

/** The margins of the scale, in percent of its width, so the labels stay inside the screen. */
const EDGE = 4;
const SPAN = 92;

/** Minutes since `since`, until `now`. Something that starts in the future has waited nothing. */
export function waitingMinutes(since: string, now: number): number {
  return Math.max(0, (now - Date.parse(since)) / MINUTE);
}

/** «40 min» below an hour, «5 h» below a day and «2 d» from there; each one counts whole units. */
export function formatWaiting(minutes: number): string {
  const whole = Math.floor(minutes);
  if (whole < HOUR) {
    return `${whole} min`;
  }
  if (whole < DAY) {
    return `${Math.floor(whole / HOUR)} h`;
  }
  return `${Math.floor(whole / DAY)} d`;
}

/**
 * Where `minutes` goes on the scale, from 4 % (10 minutes) to 96 % (3 days), logarithmic. Less than 10
 * minutes goes to the first edge and more than 3 days to the last.
 */
export function scalePosition(minutes: number): number {
  const clamped = Math.min(Math.max(minutes, SCALE_MIN), SCALE_MAX);
  return (Math.log(clamped / SCALE_MIN) / Math.log(SCALE_MAX / SCALE_MIN)) * SPAN + EDGE;
}
