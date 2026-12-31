import { execFileSync } from "node:child_process";
import { mkdir, mkdtemp, realpath, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  approvalCommand,
  closeIssueCommand,
  closingViewCommand,
  directorCommand,
  escalationCommand,
  orchestratorCommand,
  shellQuote,
} from "./commands.ts";

const SHA = "28a0c1e2d3f4a5b6c7d8e9f0a1b2c3d4e5f6a7b8";

describe("órdenes de la tabla, con valores reales", () => {
  it("Escalado quita necesita-pedro del issue o del PR", () => {
    expect(escalationCommand("ejemplo/tienda", 23)).toEqual({
      command: "gh issue edit 23 -R ejemplo/tienda --remove-label necesita-pedro",
      why: null,
    });
  });

  it("PR retenido pone aprobado-pedro", () => {
    expect(approvalCommand("ejemplo/tienda", 28, SHA, false)).toEqual({
      command: "gh pr edit 28 -R ejemplo/tienda --add-label aprobado-pedro",
      why: null,
    });
  });

  it("con aprobado-pedro ya puesta, antes va la orden que la quita, en la línea de arriba", () => {
    expect(approvalCommand("ejemplo/tienda", 28, SHA, true).command).toBe(
      [
        "gh pr edit 28 -R ejemplo/tienda --remove-label aprobado-pedro",
        "gh pr edit 28 -R ejemplo/tienda --add-label aprobado-pedro",
      ].join("\n"),
    );
  });

  it("Cierre listo, Prueba del director y Parada", () => {
    expect(closingViewCommand("ejemplo/recetas", 9).command).toBe(
      "gh pr view 9 -R ejemplo/recetas --web",
    );
    expect(closeIssueCommand("ejemplo/agenda", 5).command).toBe(
      "gh issue close 5 -R ejemplo/agenda",
    );
    expect(orchestratorCommand("ejemplo/tienda").command).toBe(
      "gh workflow run orquestador.yml -R ejemplo/tienda",
    );
  });

  it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 60])(
    "sin un número real (%s) no hay orden y dice por qué",
    (number) => {
      for (const built of [
        escalationCommand("ejemplo/tienda", number),
        approvalCommand("ejemplo/tienda", number, SHA, false),
        closingViewCommand("ejemplo/tienda", number),
        closeIssueCommand("ejemplo/tienda", number),
      ]) {
        expect(built.command).toBeNull();
        expect(built.why).toBe("no se leyó el número");
      }
    },
  );

  it.each(["", "tienda", "ejemplo/", "/tienda", "a/b/c", "ejemplo/ti enda", "ejemplo/t;x", "-o/x"])(
    "sin un repo real (%j) no hay orden",
    (repo) => {
      for (const built of [
        escalationCommand(repo, 1),
        approvalCommand(repo, 1, SHA, false),
        closingViewCommand(repo, 1),
        closeIssueCommand(repo, 1),
        orchestratorCommand(repo),
      ]) {
        expect(built.command).toBeNull();
        expect(built.why).toBe("el repo no tiene la forma dueño/repo");
      }
    },
  );

  it.each(["", "28a0c1e", SHA.toUpperCase(), `${SHA}0`, "zz".repeat(20)])(
    "el PR retenido sin el SHA real de la cabeza (%j) no tiene orden",
    (sha) => {
      expect(approvalCommand("ejemplo/tienda", 28, sha, false)).toEqual({
        command: null,
        why: "no se leyó el SHA de la cabeza",
      });
    },
  );
});

describe("shellQuote", () => {
  it("cita con comillas simples y escapa las comillas simples", () => {
    expect(shellQuote("a b")).toBe("'a b'");
    expect(shellQuote("it's")).toBe(`'it'\\''s'`);
    expect(shellQuote("")).toBe("''");
  });
});

describe("El director pregunta: la carpeta va como un único argumento literal", () => {
  let root: string;

  beforeAll(async () => {
    root = await realpath(await mkdtemp(path.join(os.tmpdir(), "director-")));
  });

  afterAll(async () => {
    await rm(root, { recursive: true, force: true });
  });

  /** Runs the command in a real shell, with `claude --continue` replaced by `pwd`. */
  function run(command: string, home: string, cwd: string): string {
    expect(command.endsWith(" && claude --continue")).toBe(true);
    const test = command.replace(/claude --continue$/, "pwd");
    return execFileSync("sh", ["-c", test], { cwd, env: { PATH: "/usr/bin:/bin", HOME: home } })
      .toString()
      .trimEnd();
  }

  const names = [
    "con espacios",
    "con 'comillas simples'",
    'con "comillas dobles"',
    "con $HOME y $(echo hola)",
    "con ; y && y | y &",
    "con `acentos graves`",
    "con * y ? y [a] y {a,b}",
    "con \\ barra",
    "con # y ! y ~ y %",
    "ñandú ✓",
    "~raro",
    "'",
  ];

  it.each(names)("la carpeta «%s» llega tal cual a cd", async (name) => {
    const folder = path.join(root, name);
    await mkdir(folder, { recursive: true });
    const { command, note } = directorCommand(folder);
    expect(note).toBe("Contesta en la sesión del director");
    expect(run(command, root, os.tmpdir())).toBe(folder);
  });

  it("una carpeta con ~ delante se expande a la del usuario, y lo demás sigue literal", async () => {
    await mkdir(path.join(root, "p q", "it's $x"), { recursive: true });
    const { command } = directorCommand("~/p q/it's $x");
    expect(command).toBe(`cd ~/'p q/it'\\''s $x' && claude --continue`);
    expect(run(command, root, os.tmpdir())).toBe(path.join(root, "p q", "it's $x"));
    expect(run(directorCommand("~").command, root, os.tmpdir())).toBe(root);
    expect(directorCommand("~/").command).toBe("cd ~ && claude --continue");
  });

  it("una carpeta que empieza por - no la lee cd como una opción", async () => {
    await mkdir(path.join(root, "-x y"), { recursive: true });
    const { command } = directorCommand("-x y");
    expect(command).toBe("cd './-x y' && claude --continue");
    expect(run(command, root, root)).toBe(path.join(root, "-x y"));
  });

  it("sin carpeta, o con caracteres de control, es claude --continue y la nota lo dice", () => {
    expect(directorCommand(null)).toEqual({
      command: "claude --continue",
      note: "En la carpeta del proyecto",
    });
    expect(directorCommand("")).toEqual({
      command: "claude --continue",
      note: "En la carpeta del proyecto",
    });
    for (const folder of ["a\tb", "a\u001bb", "a\u007fb", "a\u0000b"]) {
      const built = directorCommand(folder);
      expect(built.command).toBe("claude --continue");
      expect(built.note).toMatch(/^En la carpeta del proyecto \(.*control\)$/);
    }
  });
});
