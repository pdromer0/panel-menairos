import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { defaultRepoListPath, parseRepoList, readRepoList } from "./repo-list.ts";

describe("formato de la lista de repos", () => {
  it("ignora comentarios y líneas vacías, cuenta una vez cada repo y guarda la carpeta", () => {
    const text = [
      "# comentario",
      "",
      "Ejemplo/Tienda   /home/x/mi carpeta ",
      "ejemplo/tienda /otra",
      "  ejemplo/blog",
      "   # comentario con espacios delante",
      "\t",
    ].join("\n");
    expect(parseRepoList(text)).toEqual({
      state: "ok",
      repos: [
        { repo: "Ejemplo/Tienda", folder: "/home/x/mi carpeta" },
        { repo: "ejemplo/blog", folder: null },
      ],
    });
  });

  it("la carpeta es el resto de la línea, con comillas, # y metacaracteres", () => {
    const text = "ejemplo/fotos\t/home/x/«a» 'b' \"c\" $d `e` # f\n";
    expect(parseRepoList(text)).toEqual({
      state: "ok",
      repos: [{ repo: "ejemplo/fotos", folder: "/home/x/«a» 'b' \"c\" $d `e` # f" }],
    });
  });

  it("acepta CRLF y BOM", () => {
    expect(parseRepoList("\uFEFFejemplo/a\r\nejemplo/b C:\\x y\r\n")).toEqual({
      state: "ok",
      repos: [
        { repo: "ejemplo/a", folder: null },
        { repo: "ejemplo/b", folder: "C:\\x y" },
      ],
    });
  });

  it("repetido: cuenta la primera aparición, también si la primera no tiene carpeta", () => {
    expect(parseRepoList("ejemplo/a\nEJEMPLO/A /carpeta\n")).toEqual({
      state: "ok",
      repos: [{ repo: "ejemplo/a", folder: null }],
    });
  });

  it.each(["", "\n\n", "# solo\n\n# comentarios\n"])("%j es una lista vacía", (text) => {
    expect(parseRepoList(text)).toEqual({ state: "empty" });
  });

  it.each([
    ["ejemplo", 1],
    ["ejemplo/a\nejemplo/a/b", 2],
    ["# x\n/a", 2],
    ["ejemplo/", 1],
    ["-ejemplo/a", 1],
    ["ejemplo/..", 1],
    ["ejemplo/a b/c", null],
    ["ejem plo/a", 1],
    ["https://github.com/ejemplo/a", 1],
  ])("%j no se entiende (línea %s)", (text, line) => {
    const result = parseRepoList(text);
    if (line === null) {
      // The folder may hold anything: only the first word has to be owner/repo.
      expect(result).toEqual({ state: "ok", repos: [{ repo: "ejemplo/a", folder: "b/c" }] });
      return;
    }
    expect(result).toMatchObject({ state: "unreadable" });
    expect(result.state === "unreadable" && result.detail).toMatch(new RegExp(`^Línea ${line}:`));
  });
});

describe("lectura del fichero de la lista", () => {
  let folder: string;
  let file: string;

  beforeEach(async () => {
    folder = await mkdtemp(path.join(os.tmpdir(), "lista-"));
    file = path.join(folder, "repos");
  });

  afterEach(async () => {
    await rm(folder, { recursive: true, force: true });
  });

  it("está en ~/.config/panel-menairos/repos", () => {
    expect(defaultRepoListPath("/home/alguien")).toBe("/home/alguien/.config/panel-menairos/repos");
  });

  it("sin fichero", async () => {
    await expect(readRepoList(file)).resolves.toEqual({ state: "missing" });
  });

  it("se lee de nuevo en cada lectura", async () => {
    await writeFile(file, "ejemplo/a\n");
    await expect(readRepoList(file)).resolves.toEqual({
      state: "ok",
      repos: [{ repo: "ejemplo/a", folder: null }],
    });
    await writeFile(file, "");
    await expect(readRepoList(file)).resolves.toEqual({ state: "empty" });
  });

  it("una carpeta en su sitio no se puede leer", async () => {
    await mkdir(file);
    await expect(readRepoList(file)).resolves.toEqual({
      state: "unreadable",
      detail: "No se puede leer el fichero de la lista (EISDIR).",
    });
  });

  it("un fichero sin permiso de lectura no se puede leer", async () => {
    await writeFile(file, "ejemplo/a\n");
    await chmod(file, 0o000);
    const result = await readRepoList(file);
    // As root the permission does not stop the read.
    if (process.getuid?.() !== 0) {
      expect(result).toMatchObject({ state: "unreadable" });
    }
  });

  it("UTF-8 inválido no se entiende", async () => {
    await writeFile(file, Buffer.from([0x65, 0x2f, 0x61, 0x20, 0xff, 0x0a]));
    await expect(readRepoList(file)).resolves.toEqual({
      state: "unreadable",
      detail: "El fichero de la lista no es texto UTF-8.",
    });
  });
});
