// `/api/resumen` con las respuestas grabadas de `web/respuestas/`: lo que le toca a Pedro de todos los
// repos de la lista, en una sola lista de lo que más espera a lo que menos, y los avisos de cada
// proyecto. Es la prueba de punta a punta del intérprete: lista de repos, lectura, caché y API.
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { type Summary, TOCA_TYPES } from "../shared/api.ts";
import { createApp } from "./app.ts";
import { createGitHub } from "./github.ts";
import { NOW, RECORDINGS } from "./testing/recorded.ts";

let folder: string;
let listPath: string;

beforeEach(async () => {
  folder = await mkdtemp(path.join(os.tmpdir(), "toca-"));
  listPath = path.join(folder, "repos");
});

afterEach(async () => {
  await rm(folder, { recursive: true, force: true });
});

async function summary(list: string, now = NOW): Promise<Summary> {
  await writeFile(listPath, list);
  const app = createApp({
    port: 4317,
    github: createGitHub({ recordings: RECORDINGS }),
    repoListPath: listPath,
    now: () => now,
  });
  const response = await app.request("http://127.0.0.1:4317/api/resumen", {
    headers: { host: "127.0.0.1:4317" },
  });
  expect(response.status).toBe(200);
  return (await response.json()) as Summary;
}

const ALL = [
  "ejemplo/tienda",
  "ejemplo/recetas",
  "ejemplo/agenda",
  "ejemplo/clima",
  "ejemplo/notas",
  "ejemplo/blog",
  "ejemplo/fotos",
  "ejemplo/borrado",
].join("\n");

describe("GET /api/resumen: lo que le toca a Pedro", () => {
  it("reúne los siete tipos de todos los repos, de lo que más espera a lo que menos", async () => {
    const { toca } = await summary(ALL);
    expect(toca.map((item) => [item.repo, item.type, item.reference, item.since])).toEqual([
      ["ejemplo/agenda", "prueba", "T-04 · #5", "2026-12-29T16:00:00Z"],
      ["ejemplo/tienda", "otro", "T-05 · seguimiento #20", "2026-12-30T06:00:00Z"],
      ["ejemplo/tienda", "escalado", "T-03 · #23", "2026-12-30T07:30:05Z"],
      ["ejemplo/notas", "parada", "T-02 · #3", "2026-12-30T08:10:00Z"],
      ["ejemplo/tienda", "retenido", "PR #28", "2026-12-30T08:40:00Z"],
      ["ejemplo/tienda", "parada", "T-04 · #24", "2026-12-30T09:05:00Z"],
      ["ejemplo/clima", "parada", "T-04 · #11", "2026-12-30T09:31:00Z"],
      ["ejemplo/tienda", "director", "siguiente.md", "2026-12-30T10:00:00Z"],
      ["ejemplo/recetas", "cierre", "PR #9", "2026-12-30T11:20:00Z"],
    ]);
    // Cada uno de los siete tipos de diseno.md está al menos una vez.
    expect(new Set(toca.map((item) => item.type))).toEqual(new Set(TOCA_TYPES));
  });

  it("cada elemento lleva su orden y su nota, con valores reales de su repo", async () => {
    const { toca } = await summary(ALL);
    for (const item of toca) {
      expect(item.url, item.reference).toMatch(/^https:\/\/github\.com\/ejemplo\/[a-z]+\//);
      expect(item.url.startsWith(`https://github.com/${item.repo}/`)).toBe(true);
      if (item.command !== null) {
        for (const line of item.command.split("\n")) {
          expect(
            line.includes(`-R ${item.repo} `) ||
              line.endsWith(`-R ${item.repo}`) ||
              item.type === "director",
          ).toBe(true);
        }
      }
    }
    expect(toca.find((item) => item.type === "otro")?.command).toBeNull();
  });

  it("los avisos van en su proyecto: la pausa ilegible en notas y el formato en fotos", async () => {
    const { repos } = await summary(ALL);
    const noticesOf = (repo: string) =>
      repos.find((status) => status.repo === repo)?.notices.map((notice) => notice.title);
    expect(noticesOf("ejemplo/notas")).toEqual(["No se pudo leer la pausa"]);
    expect(noticesOf("ejemplo/fotos")).toEqual(["Formato de Menairos no reconocido"]);
    for (const repo of ["tienda", "recetas", "agenda", "clima", "blog"]) {
      expect(noticesOf(`ejemplo/${repo}`), repo).toEqual([]);
    }
    expect(repos.find((status) => status.repo === "ejemplo/borrado")).toMatchObject({
      error: { error: "repo-no-encontrado" },
      notices: [],
    });
  });

  it("un repo que no se pudo leer no impide el resto de la lista", async () => {
    const { toca, repos } = await summary("ejemplo/borrado\nejemplo/recetas\n");
    expect(repos.map((status) => status.error?.error ?? null)).toEqual([
      "repo-no-encontrado",
      null,
    ]);
    expect(toca.map((item) => item.type)).toEqual(["cierre"]);
  });

  it("la carpeta del proyecto va a la orden de «El director pregunta», citada", async () => {
    const { toca } = await summary("ejemplo/tienda /home/pedro/mi tienda's $x\n");
    expect(toca.find((item) => item.type === "director")).toMatchObject({
      command: `cd '/home/pedro/mi tienda'\\''s $x' && claude --continue`,
      note: "Contesta en la sesión del director",
    });
  });

  it("con el reloj más temprano una parada que aún no llega a 10 minutos no sale", async () => {
    // La tarea T-04 de tienda para a las 09:05:00: a las 09:14:59 aún no hay parada y a las 09:15, sí.
    const early = Date.parse("2026-12-30T09:14:59Z");
    expect(
      (await summary("ejemplo/tienda\n", early)).toca.filter((item) => item.type === "parada"),
    ).toEqual([]);
    expect(
      (await summary("ejemplo/tienda\n", early + 1000)).toca.filter(
        (item) => item.type === "parada",
      ),
    ).toHaveLength(1);
  });

  it("con el mismo nombre de repo escrito de otra forma sigue siendo un solo proyecto", async () => {
    const { toca, repos } = await summary("ejemplo/recetas\nEjemplo/Recetas\n");
    expect(repos).toHaveLength(1);
    expect(toca).toHaveLength(1);
  });
});
