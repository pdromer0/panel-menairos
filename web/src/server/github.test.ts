import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createGitHub,
  ForbiddenRequestError,
  interpretRun,
  parseRoute,
  type Runner,
  runProcess,
} from "./github.ts";

function fakeRunner(result: Awaited<ReturnType<Runner>>) {
  return vi.fn<Runner>(async () => result);
}

const ok = {
  kind: "exited",
  code: 0,
  stdout: '{"full_name":"ejemplo/tienda"}',
  stderr: "",
} as const;

describe("una sola pieza llama a GitHub", () => {
  it("ningún otro módulo de web/src ejecuta procesos ni nombra la API de GitHub", async () => {
    const source = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
    const files = (await readdir(source, { recursive: true }))
      .filter((file) => /\.(ts|tsx|js|jsx|mjs|cjs)$/.test(file) && !/\.(test|spec)\./.test(file))
      .map((file) => path.join(source, file));
    // Computed from the folder, not from a fixed list: other tasks add modules.
    expect(files).toContain(path.join(source, "server", "github.ts"));
    const offenders: string[] = [];
    for (const file of files) {
      if (file === path.join(source, "server", "github.ts")) {
        continue;
      }
      const text = await readFile(file, "utf8");
      if (/child_process|api\.github\.com|\bspawn\(|\bexecFile\(/.test(text)) {
        offenders.push(path.relative(source, file));
      }
    }
    expect(offenders).toEqual([]);
  });
});

describe("la pieza de GitHub solo lee", () => {
  const otherMethods = ["POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS", "get", "", " GET"];

  it.each(otherMethods)("pedir el método %j falla sin ejecutar nada", async (method) => {
    const run = fakeRunner(ok);
    const github = createGitHub({ run });
    await expect(github.getJson(method, "repos/ejemplo/tienda")).rejects.toThrow(
      ForbiddenRequestError,
    );
    await expect(github.getText(method, "repos/ejemplo/tienda")).rejects.toThrow(
      ForbiddenRequestError,
    );
    expect(run).not.toHaveBeenCalled();
  });

  it("con respuestas grabadas, otro método también falla aunque el fichero exista", async () => {
    const folder = await mkdtemp(path.join(os.tmpdir(), "respuestas-"));
    try {
      await mkdir(path.join(folder, "repos", "ejemplo"), { recursive: true });
      await writeFile(path.join(folder, "repos", "ejemplo", "tienda.json"), "{}");
      const run = fakeRunner(ok);
      const github = createGitHub({ recordings: folder, run });
      await expect(github.getJson("GET", "repos/ejemplo/tienda")).resolves.toEqual({
        ok: true,
        data: {},
      });
      await expect(github.getJson("DELETE", "repos/ejemplo/tienda")).rejects.toThrow(
        ForbiddenRequestError,
      );
      expect(run).not.toHaveBeenCalled();
    } finally {
      await rm(folder, { recursive: true, force: true });
    }
  });

  it("ejecuta gh api con GET fijo, sin shell de por medio y con la ruta tras --", async () => {
    const run = fakeRunner(ok);
    const github = createGitHub({ run });
    await expect(github.getJson("GET", "repos/ejemplo/tienda")).resolves.toEqual({
      ok: true,
      data: { full_name: "ejemplo/tienda" },
    });
    expect(run).toHaveBeenCalledTimes(1);
    const [command, args, options] = run.mock.calls[0] ?? [];
    expect(command).toBe("gh");
    expect(args).toEqual(["api", "--method", "GET", "--", "repos/ejemplo/tienda"]);
    expect(options?.env?.GH_PROMPT_DISABLED).toBe("1");
    expect(options?.timeoutMs).toBe(30_000);
  });

  it("el texto de un fichero se pide con la cabecera raw y no se interpreta como JSON", async () => {
    const run = fakeRunner({ kind: "exited", code: 0, stdout: "# Acuerdo\n", stderr: "" });
    const github = createGitHub({ run });
    const route = "repos/ejemplo/tienda/contents/docs/director/acuerdo.md?ref=director";
    await expect(github.getText("GET", route)).resolves.toEqual({ ok: true, data: "# Acuerdo\n" });
    expect(run.mock.calls[0]?.[1]).toEqual([
      "api",
      "--method",
      "GET",
      "-H",
      "Accept: application/vnd.github.raw+json",
      "--",
      route,
    ]);
  });
});

describe("rutas admitidas", () => {
  it.each([
    "repos/ejemplo/tienda",
    "repos/ejemplo/tienda/issues?state=all&per_page=100",
    "repos/ejemplo/tienda/contents/docs/director/siguiente.md?ref=director",
    "repos/ejemplo/tienda/commits?sha=director&path=docs%2Fdirector%2Fsiguiente.md&per_page=1",
    "repos/Ejemplo-1/mi.repo_2",
  ])("admite %s", (route) => {
    expect(() => parseRoute(route)).not.toThrow();
  });

  it.each([
    "graphql",
    "user",
    "repos/ejemplo",
    "repos/ejemplo/",
    "/repos/ejemplo/tienda",
    "-X",
    "repos/-X/tienda",
    "repos/ejemplo/tienda/../../user",
    "repos/ejemplo/..",
    "repos/ejemplo/tienda/./issues",
    "repos/ejemplo/tienda//issues",
    "repos/ejemplo/tienda/%2e%2e",
    "repos/ejemplo/tienda/issues?path=docs/director",
    "repos/ejemplo/tienda issues",
    "repos/ejemplo/tienda\nissues",
    "repos/ejemplo/tienda/issues?q=a b",
  ])("rechaza %j sin ejecutar nada", async (route) => {
    expect(() => parseRoute(route)).toThrow(ForbiddenRequestError);
    const run = fakeRunner(ok);
    await expect(createGitHub({ run }).getJson("GET", route)).rejects.toThrow(
      ForbiddenRequestError,
    );
    expect(run).not.toHaveBeenCalled();
  });
});

describe("fallos de gh", () => {
  it.each([
    [{ kind: "not-found" } as const, { kind: "not-installed" }],
    [{ kind: "timeout" } as const, { kind: "no-response", detail: "tiempo agotado" }],
    [
      { kind: "failed", detail: "maxBuffer" } as const,
      { kind: "no-response", detail: "maxBuffer" },
    ],
    [
      {
        kind: "exited",
        code: 4,
        stdout: "",
        stderr: "To get started with GitHub CLI, please run:  gh auth login",
      } as const,
      { kind: "no-session" },
    ],
    [
      { kind: "exited", code: 1, stdout: "{}", stderr: "gh: Bad credentials (HTTP 401)" } as const,
      { kind: "no-session" },
    ],
    [
      { kind: "exited", code: 1, stdout: "{}", stderr: "gh: Not Found (HTTP 404)" } as const,
      { kind: "http", status: 404 },
    ],
    [
      { kind: "exited", code: 1, stdout: "", stderr: "gh: Server Error (HTTP 502)" } as const,
      { kind: "http", status: 502 },
    ],
    [
      {
        kind: "exited",
        code: 1,
        stdout: "",
        stderr: "error connecting to api.github.com\ncheck your internet connection",
      } as const,
      { kind: "no-response", detail: "error connecting to api.github.com" },
    ],
    [
      { kind: "exited", code: 0, stdout: "<html>", stderr: "" } as const,
      { kind: "no-response", detail: "respuesta que no es JSON" },
    ],
  ])("%o se traduce a %o", (run, failure) => {
    expect(interpretRun(run, "json")).toEqual({ ok: false, failure });
  });

  it("una orden que no existe es gh-no-instalado", async () => {
    const github = createGitHub({ command: "gh-que-no-existe-en-ningun-sitio" });
    await expect(github.getJson("GET", "repos/ejemplo/tienda")).resolves.toEqual({
      ok: false,
      failure: { kind: "not-installed" },
    });
  });

  it("runProcess devuelve el código de salida y el error", async () => {
    const result = await runProcess(
      process.execPath,
      ["-e", "process.stderr.write('gh: Not Found (HTTP 404)'); process.exit(1)"],
      { timeoutMs: 10_000, env: process.env },
    );
    expect(result).toEqual({
      kind: "exited",
      code: 1,
      stdout: "",
      stderr: "gh: Not Found (HTTP 404)",
    });
  });

  it("runProcess corta lo que pasa del tiempo máximo", async () => {
    const result = await runProcess(process.execPath, ["-e", "setTimeout(() => {}, 10000)"], {
      timeoutMs: 200,
      env: process.env,
    });
    expect(result).toEqual({ kind: "timeout" });
  });

  it("runProcess no da por tiempo agotado una salida demasiado grande", async () => {
    const result = await runProcess(
      process.execPath,
      ["-e", "process.stdout.write('x'.repeat(4096))"],
      {
        timeoutMs: 10_000,
        env: process.env,
        maxOutputBytes: 100,
      },
    );
    expect(result).toEqual({ kind: "failed", detail: "respuesta demasiado grande" });
  });
});

describe("respuestas grabadas", () => {
  let folder: string;
  const run = fakeRunner(ok);

  beforeEach(async () => {
    folder = await mkdtemp(path.join(os.tmpdir(), "respuestas-"));
    const repo = path.join(folder, "repos", "ejemplo", "tienda");
    await mkdir(path.join(repo, "contents", "docs", "director"), { recursive: true });
    await writeFile(`${repo}.json`, '{"full_name":"ejemplo/tienda"}');
    await writeFile(path.join(repo, "issues@state=all&per_page=100.json"), "[]");
    await writeFile(
      path.join(repo, "contents", "docs", "director", "acuerdo.md@ref=director.raw"),
      "# A\n",
    );
    await writeFile(path.join(repo, "roto.json"), "{no es json");
    await writeFile(
      path.join(folder, "repos", "ejemplo", "borrado.404.json"),
      '{"message":"Not Found"}',
    );
    await writeFile(path.join(folder, "repos", "ejemplo", "privado.401.json"), "{}");
    await writeFile(path.join(folder, "repos", "ejemplo", "doble.json"), '{"gana":"json"}');
    await writeFile(path.join(folder, "repos", "ejemplo", "doble.404.json"), "{}");
    run.mockClear();
  });

  afterEach(async () => {
    await rm(folder, { recursive: true, force: true });
  });

  it("cada respuesta sale del fichero de su ruta, con ? escrito @, sin ejecutar gh", async () => {
    const github = createGitHub({ recordings: folder, run });
    await expect(github.getJson("GET", "repos/ejemplo/tienda")).resolves.toEqual({
      ok: true,
      data: { full_name: "ejemplo/tienda" },
    });
    await expect(
      github.getJson("GET", "repos/ejemplo/tienda/issues?state=all&per_page=100"),
    ).resolves.toEqual({ ok: true, data: [] });
    await expect(
      github.getText("GET", "repos/ejemplo/tienda/contents/docs/director/acuerdo.md?ref=director"),
    ).resolves.toEqual({ ok: true, data: "# A\n" });
    expect(run).not.toHaveBeenCalled();
  });

  it("dueño y repo se buscan en minúsculas", async () => {
    const github = createGitHub({ recordings: folder, run });
    await expect(github.getJson("GET", "repos/Ejemplo/Tienda")).resolves.toMatchObject({
      ok: true,
    });
  });

  it("sin fichero es como github-no-responde", async () => {
    const github = createGitHub({ recordings: folder, run });
    await expect(github.getJson("GET", "repos/ejemplo/tienda/releases")).resolves.toEqual({
      ok: false,
      failure: { kind: "no-response", detail: "sin respuesta grabada" },
    });
    await expect(github.getJson("GET", "repos/otro/repo")).resolves.toEqual({
      ok: false,
      failure: { kind: "no-response", detail: "sin respuesta grabada" },
    });
  });

  it("un error HTTP se graba como RUTA.NNN.json; .json gana si están los dos", async () => {
    const github = createGitHub({ recordings: folder, run });
    await expect(github.getJson("GET", "repos/ejemplo/borrado")).resolves.toEqual({
      ok: false,
      failure: { kind: "http", status: 404 },
    });
    await expect(github.getJson("GET", "repos/ejemplo/privado")).resolves.toEqual({
      ok: false,
      failure: { kind: "no-session" },
    });
    await expect(github.getJson("GET", "repos/ejemplo/doble")).resolves.toEqual({
      ok: true,
      data: { gana: "json" },
    });
  });

  it("un fichero grabado que no es JSON es github-no-responde", async () => {
    const github = createGitHub({ recordings: folder, run });
    await expect(github.getJson("GET", "repos/ejemplo/tienda/roto")).resolves.toEqual({
      ok: false,
      failure: { kind: "no-response", detail: "respuesta grabada que no es JSON" },
    });
  });
});
