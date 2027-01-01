import type { ProjectTask } from "../shared/api.ts";
import { stateClass } from "./project-labels.ts";

/**
 * The tasks of the hito in progress, in the order of the tracking table: title, state, step, sessions,
 * time and the links to its issue and its pull request. «esperando a Pedro» goes in the accent colour.
 * On a narrow screen each row becomes a block that names its cells (`data-l`).
 */
export function TaskTable({ tasks }: { tasks: ProjectTask[] }) {
  return (
    <table className="stack">
      <caption className="sr">Tareas del hito en curso</caption>
      <thead>
        <tr>
          <th scope="col">Tarea</th>
          <th scope="col">Estado</th>
          <th scope="col">Paso</th>
          <th scope="col">Sesiones</th>
          <th scope="col">Tiempo</th>
          <th scope="col">PR</th>
        </tr>
      </thead>
      <tbody>
        {tasks.map((task) => (
          <tr key={task.id}>
            <td data-l="Tarea">
              {task.issue === null ? (
                <span className="ref">{task.id}</span>
              ) : (
                <a className="ref" href={task.issue.url}>
                  {task.id}
                </a>
              )}{" "}
              {task.title}
            </td>
            <td data-l="Estado" className={`est ${stateClass(task.state)}`}>
              {task.state}
            </td>
            <td data-l="Paso">{task.step}</td>
            <td data-l="Sesiones">{task.sessions}</td>
            <td data-l="Tiempo">{task.time}</td>
            <td data-l="PR">
              {task.pull === null ? (
                <span className="none">—</span>
              ) : (
                <a className="ref" href={task.pull.url}>
                  PR #{task.pull.number}
                </a>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
