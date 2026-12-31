// The texts and classes the page puts on a project: pure functions, each one tested on its own.
import {
  type ProjectMilestone,
  type ProjectSessions,
  TASK_STATES,
  type TaskState,
} from "../shared/api.ts";

/** «Hito 2 · Pagos», «Hito 1.1 · Corrección» or «Sin hito en curso». */
export function milestoneLabel(milestone: ProjectMilestone | null): string {
  if (milestone === null) {
    return "Sin hito en curso";
  }
  return `Hito ${milestone.number}${milestone.correction ? ".1" : ""} · ${milestone.title}`;
}

/** «Hito 2 · Pagos» of a closed hito. */
export function closedLabel(number: number, title: string): string {
  return `Hito ${number} · ${title}`;
}

/** «3 de 6 tareas hechas». */
export function doneLabel(done: number, total: number): string {
  return `${done} de ${total} tareas hechas`;
}

/** «Sesiones 6 / 20», or «Sesiones 6» without a limit; `null` without sessions. */
export function sessionsLabel(sessions: ProjectSessions | null): string | null {
  if (sessions === null) {
    return null;
  }
  return sessions.limit === null
    ? `Sesiones ${sessions.spent}`
    : `Sesiones ${sessions.spent} / ${sessions.limit}`;
}

/** What a screen reader hears of the bar: «6 tareas: 1 hecha, 2 esperando a Pedro, 1 pendiente». */
export function barLabel(states: TaskState[]): string {
  if (states.length === 0) {
    return "Sin tareas";
  }
  const counts = TASK_STATES.flatMap((state) => {
    const count = states.filter((one) => one === state).length;
    return count === 0 ? [] : [`${count} ${state}`];
  });
  return `${states.length} ${states.length === 1 ? "tarea" : "tareas"}: ${counts.join(", ")}`;
}

/** The class of a segment of the bar (and of the state of a task): what it is painted with. */
export function stateClass(state: TaskState): "hecha" | "esp" | "cur" | "pend" {
  switch (state) {
    case "hecha":
      return "hecha";
    case "esperando a Pedro":
      return "esp";
    case "pendiente":
      return "pend";
    case "en curso":
    case "en revisión":
    case "local pendiente":
      return "cur";
  }
}

/** «Para ti»: how many things wait for Pedro in a project. */
export function tocaCountLabel(count: number): string {
  return `${count} para ti`;
}
