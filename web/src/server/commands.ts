// The commands Pedro copies (diseno.md, «Intérprete de Menairos 3.2.1»), with the real values of the
// same read as their item. Without real values there is no command, and the note says why. The panel
// never runs them: it only builds the text.

/** A value that goes into a command: checked before, so the text is the same whatever it holds. */
const REPO = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9._-]{1,100}$/;
const SHA = /^[0-9a-f]{40}$/;

export interface BuiltCommand {
  /** `null` if a value is missing or is not real. */
  command: string | null;
  /** Why there is no command; `null` with one. */
  why: string | null;
}

function missing(what: string): BuiltCommand {
  return { command: null, why: what };
}

function invalid(repo: string, number: number): string | null {
  if (!REPO.test(repo)) {
    return "el repo no tiene la forma dueño/repo";
  }
  if (!Number.isSafeInteger(number) || number < 1) {
    return "no se leyó el número";
  }
  return null;
}

/** Escalado: removes `necesita-pedro`. The note says: «Antes, contesta en el issue». */
export function escalationCommand(repo: string, number: number): BuiltCommand {
  const problem = invalid(repo, number);
  return problem !== null
    ? missing(problem)
    : { command: `gh issue edit ${number} -R ${repo} --remove-label necesita-pedro`, why: null };
}

/**
 * PR retenido: adds `aprobado-pedro`; if the label is already there, the line that removes it goes
 * before. Needs the SHA of the head (it goes in the note), so a PR without it has no command.
 */
export function approvalCommand(
  repo: string,
  number: number,
  sha: string,
  alreadyApproved: boolean,
): BuiltCommand {
  const problem = invalid(repo, number);
  if (problem !== null) {
    return missing(problem);
  }
  if (!SHA.test(sha)) {
    return missing("no se leyó el SHA de la cabeza");
  }
  const add = `gh pr edit ${number} -R ${repo} --add-label aprobado-pedro`;
  const remove = `gh pr edit ${number} -R ${repo} --remove-label aprobado-pedro`;
  return { command: alreadyApproved ? `${remove}\n${add}` : add, why: null };
}

/** Cierre listo: opens the PR in the browser. */
export function closingViewCommand(repo: string, number: number): BuiltCommand {
  const problem = invalid(repo, number);
  return problem !== null
    ? missing(problem)
    : { command: `gh pr view ${number} -R ${repo} --web`, why: null };
}

/** Prueba del director: closes the issue of the task. */
export function closeIssueCommand(repo: string, number: number): BuiltCommand {
  const problem = invalid(repo, number);
  return problem !== null
    ? missing(problem)
    : { command: `gh issue close ${number} -R ${repo}`, why: null };
}

/** Parada of a task in progress: the sweep (`repaso.yml`) recovers it, not the orchestrator. */
export function sweepCommand(repo: string): BuiltCommand {
  return REPO.test(repo)
    ? { command: `gh workflow run repaso.yml -R ${repo}`, why: null }
    : missing("el repo no tiene la forma dueño/repo");
}

/** Parada of a task that is pending: wakes up the orchestrator of the repo. */
export function orchestratorCommand(repo: string): BuiltCommand {
  return REPO.test(repo)
    ? { command: `gh workflow run orquestador.yml -R ${repo}`, why: null }
    : missing("el repo no tiene la forma dueño/repo");
}

/** Wraps `text` in single quotes: one literal argument, whatever it holds (`'` is closed and escaped). */
export function shellQuote(text: string): string {
  return `'${text.replaceAll("'", `'\\''`)}'`;
}

/** Any control character: C0 (`\u0000`–`\u001f`) or DEL. */
function hasControl(text: string): boolean {
  return [...text].some((char) => {
    const code = char.charCodeAt(0);
    return code < 0x20 || code === 0x7f;
  });
}

/**
 * El director pregunta: `cd RUTA && claude --continue` if the list gives the folder of the project, with
 * RUTA as a single literal argument. A leading `~` (alone or before `/`) stays outside the quotes so the
 * shell expands it, and a path that starts with `-` gets `./` before it so `cd` does not read it as an
 * option. A folder with control characters cannot be pasted safely: it is treated as if there were none.
 */
export function directorCommand(folder: string | null): { command: string; note: string } {
  const fallback = { command: "claude --continue", note: "En la carpeta del proyecto" };
  if (folder === null || folder === "") {
    return fallback;
  }
  if (hasControl(folder)) {
    return {
      command: fallback.command,
      note: "En la carpeta del proyecto (la de la lista lleva caracteres de control)",
    };
  }
  const note = "Contesta en la sesión del director";
  if (folder === "~" || folder === "~/") {
    return { command: "cd ~ && claude --continue", note };
  }
  if (folder.startsWith("~/")) {
    return { command: `cd ~/${shellQuote(folder.slice(2))} && claude --continue`, note };
  }
  const path = folder.startsWith("-") ? `./${folder}` : folder;
  return { command: `cd ${shellQuote(path)} && claude --continue`, note };
}
