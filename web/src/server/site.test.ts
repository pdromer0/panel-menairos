import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createSite } from "./site.ts";

let folder: string;
let outside: string;

beforeEach(async () => {
  const base = await mkdtemp(path.join(os.tmpdir(), "site-"));
  folder = path.join(base, "client");
  outside = path.join(base, "secreto.txt");
  await mkdir(path.join(folder, "assets"), { recursive: true });
  await writeFile(path.join(folder, "index.html"), "<!doctype html><title>pagina</title>");
  await writeFile(path.join(folder, "assets", "app-1.js"), "console.log(1)");
  await writeFile(path.join(folder, "assets", "geist.woff2"), "fuente");
  await writeFile(path.join(folder, "favicon.ico"), "icono");
  await writeFile(outside, "no se sirve");
});

afterEach(async () => {
  await rm(path.dirname(folder), { recursive: true, force: true });
});

const text = (body: Uint8Array) => new TextDecoder().decode(body);

describe("la página construida", () => {
  it.each([
    "/",
    "/proyecto/ejemplo/tienda/tareas",
    "/proyecto/ejemplo/mi.repo/cerrados",
    "/cualquier-cosa",
    "/proyecto",
  ])("%s da index.html", async (pathname) => {
    const answer = await createSite(folder).answer(pathname);
    expect(answer.kind).toBe("file");
    if (answer.kind === "file") {
      expect(text(answer.body)).toBe("<!doctype html><title>pagina</title>");
      expect(answer.contentType).toBe("text/html; charset=utf-8");
    }
  });

  it("sirve los ficheros que existen con su tipo", async () => {
    const site = createSite(folder);
    const script = await site.answer("/assets/app-1.js");
    const font = await site.answer("/assets/geist.woff2");
    const icon = await site.answer("/favicon.ico");
    expect(script).toMatchObject({ kind: "file", contentType: "text/javascript; charset=utf-8" });
    expect(font).toMatchObject({ kind: "file", contentType: "font/woff2" });
    expect(icon).toMatchObject({ kind: "file", contentType: "image/x-icon" });
    if (script.kind === "file") {
      expect(text(script.body)).toBe("console.log(1)");
    }
  });

  it("un fichero que se llama index.html es la página", async () => {
    const answer = await createSite(folder).answer("/index.html");
    expect(answer).toMatchObject({ kind: "file", contentType: "text/html; charset=utf-8" });
  });
});

describe("lo que nunca es la página", () => {
  it.each(["/api", "/api/", "/api/otra", "/api/proyectos/ejemplo/tienda"])(
    "%s es 404, no index.html",
    async (pathname) => {
      expect(await createSite(folder).answer(pathname)).toEqual({ kind: "not-found" });
    },
  );

  it.each(["/%61pi", "/%61pi/otra", "/ruta/../api/otra", "/%2e/api/otra", "//api/otra"])(
    "%s, escrita de otra forma, también es la API: 404, no index.html",
    async (pathname) => {
      expect(await createSite(folder).answer(pathname)).toEqual({ kind: "not-found" });
    },
  );

  it.each([
    "/assets",
    "/%61ssets/falta.js",
    "/ruta/../assets/falta.js",
    "/assets/falta.js",
    "/assets/",
    "/assets/falta/otro.css",
  ])("%s es 404, no index.html", async (pathname) => {
    expect(await createSite(folder).answer(pathname)).toEqual({ kind: "not-found" });
  });

  it.each([
    "/../secreto.txt",
    "/%2e%2e/secreto.txt",
    "/assets/..%2f..%2fsecreto.txt",
    "/assets/%2e%2e%2f%2e%2e%2fsecreto.txt",
    "/assets/..%5c..%5csecreto.txt",
    "/%00",
    "/%E0%A4%A",
  ])("%s no sale de la carpeta", async (pathname) => {
    const answer = await createSite(folder).answer(pathname);
    if (answer.kind === "file") {
      expect(text(answer.body)).not.toContain("no se sirve");
    }
    expect(answer.kind).not.toBe("not-built");
  });

  it("..%2f fuera de /assets/ tampoco se lee", async () => {
    const answer = await createSite(folder).answer("/..%2fsecreto.txt");
    expect(answer).toEqual({ kind: "not-found" });
  });
});

describe("lo que no se sirve aunque esté en la carpeta", () => {
  it.each(["/.env", "/.git/config", "/assets/.env", "/%2eenv"])(
    "%s no se lee: cae en la página",
    async (pathname) => {
      await writeFile(path.join(folder, ".env"), "no se sirve");
      await mkdir(path.join(folder, ".git"), { recursive: true });
      await writeFile(path.join(folder, ".git", "config"), "no se sirve");
      await writeFile(path.join(folder, "assets", ".env"), "no se sirve");
      const answer = await createSite(folder).answer(pathname);
      if (pathname.startsWith("/assets/")) {
        expect(answer).toEqual({ kind: "not-found" });
      } else {
        expect(answer).toMatchObject({ kind: "file", contentType: "text/html; charset=utf-8" });
        expect(answer.kind === "file" && text(answer.body)).not.toContain("no se sirve");
      }
    },
  );

  it("un repo que empieza por punto (.github) sigue siendo una dirección de la página", async () => {
    const answer = await createSite(folder).answer("/proyecto/ejemplo/.github/tareas");
    expect(answer.kind === "file" && text(answer.body)).toBe(
      "<!doctype html><title>pagina</title>",
    );
  });

  it("un enlace simbólico que sale de la carpeta no se sigue", async () => {
    await symlink(outside, path.join(folder, "assets", "fuera.txt"));
    await symlink(path.dirname(outside), path.join(folder, "carpeta-fuera"));
    const site = createSite(folder);
    expect(await site.answer("/assets/fuera.txt")).toEqual({ kind: "not-found" });
    // Fuera de /assets/ cae en la página, pero nunca en el fichero de fuera.
    const through = await site.answer("/carpeta-fuera/secreto.txt");
    expect(through.kind === "file" && text(through.body)).not.toContain("no se sirve");
  });

  it("un enlace simbólico que queda dentro sí se sirve", async () => {
    await symlink(path.join(folder, "assets", "app-1.js"), path.join(folder, "assets", "otro.js"));
    const answer = await createSite(folder).answer("/assets/otro.js");
    expect(answer.kind === "file" && text(answer.body)).toBe("console.log(1)");
  });
});

describe("sin construir", () => {
  it("dice que la página no está construida", async () => {
    const empty = path.join(path.dirname(folder), "vacia");
    expect(await createSite(empty).answer("/")).toEqual({ kind: "not-built" });
    expect(await createSite(empty).answer("/proyecto/a/b/tareas")).toEqual({ kind: "not-built" });
  });

  it("una carpeta con el nombre del fichero no vale", async () => {
    await rm(path.join(folder, "index.html"));
    await mkdir(path.join(folder, "index.html"));
    expect(await createSite(folder).answer("/")).toEqual({ kind: "not-built" });
  });
});
