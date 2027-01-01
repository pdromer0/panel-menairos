// T-05: lo que añade `/api/proyectos/DUEÑO/REPO` (documentos del director, extracto de la especificación y
// ADR) y `/api/proyectos/DUEÑO/REPO/documento`, sobre las respuestas grabadas de `web/respuestas/`. Lo que
// tiene cada repo está escrito aquí a mano desde sus ficheros; nada se calcula con el código que se prueba.
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ApiError, DocumentView, ProjectDetail, RepoNotice } from "../shared/api.ts";
import { createApp } from "./app.ts";
import { createGitHub, type GitHub, type GitHubResult } from "./github.ts";
import { withFormatProblems } from "./read-docs.ts";
import { RECORDINGS } from "./testing/recorded.ts";

const PORT = 4317;
const HOST = `127.0.0.1:${PORT}`;
const NOW = Date.parse("2026-12-30T12:00:00Z");

let folder: string;
let listPath: string;

beforeEach(async () => {
  folder = await mkdtemp(path.join(os.tmpdir(), "documentos-"));
  listPath = path.join(folder, "repos");
  await writeFile(
    listPath,
    "ejemplo/tienda\nejemplo/recetas\nejemplo/agenda\nejemplo/clima\nejemplo/blog\n",
  );
});

afterEach(async () => {
  await rm(folder, { recursive: true, force: true });
});

/** The recorded responses, with some routes answered by hand, and a log of every route asked. */
function github(overrides: Record<string, GitHubResult<unknown>> = {}) {
  const asked: string[] = [];
  const real = createGitHub({ recordings: RECORDINGS });
  const client: GitHub = {
    getJson: (method, route) => {
      asked.push(route);
      return Promise.resolve(overrides[route] ?? real.getJson(method, route));
    },
    getText: async (method, route) => {
      asked.push(route);
      const forced = overrides[route];
      if (forced !== undefined) {
        return forced.ok ? { ok: true, data: String(forced.data) } : forced;
      }
      return real.getText(method, route);
    },
  };
  return { client, asked };
}

function appWith(client: GitHub) {
  return createApp({ port: PORT, github: client, repoListPath: listPath, now: () => NOW });
}

const get = (app: ReturnType<typeof createApp>, route: string) =>
  app.request(`http://${HOST}${route}`, { headers: { host: HOST } });

async function detail(app: ReturnType<typeof createApp>, repo: string) {
  const response = await get(app, `/api/proyectos/${repo}`);
  expect(response.status, repo).toBe(200);
  return (await response.json()) as ProjectDetail;
}

const documentRoute = (repo: string, route: string) =>
  `/api/proyectos/${repo}/documento?ruta=${encodeURIComponent(route)}`;

const fromDisk = (relative: string) => readFile(path.join(RECORDINGS, relative), "utf8");

const NOT_FOUND: GitHubResult<never> = { ok: false, failure: { kind: "http", status: 404 } };
const SERVER_ERROR: GitHubResult<never> = { ok: false, failure: { kind: "http", status: 500 } };

describe("/api/proyectos/DUEÑO/REPO: los documentos del director", () => {
  it("tienda: los cinco que existen, en el orden del hito, cada uno con su ruta", async () => {
    const result = await detail(appWith(github().client), "ejemplo/tienda");
    expect(result.director).toBe(true);
    expect(result.documents).toEqual([
      { kind: "acuerdo", title: "Acuerdo", path: "docs/director/acuerdo.md" },
      { kind: "niveles", title: "Niveles", path: "docs/director/niveles.md" },
      { kind: "decisiones", title: "Decisiones", path: "docs/director/decisiones.md" },
      { kind: "siguiente", title: "Siguiente paso", path: "docs/director/siguiente.md" },
      { kind: "hallazgos", title: "Hallazgos", path: "docs/director/hallazgos.md" },
    ]);
  });

  it("agenda: solo los que existen (acuerdo y siguiente), sin seguimiento.json ni otros ficheros", async () => {
    const result = await detail(appWith(github().client), "ejemplo/agenda");
    expect(result.director).toBe(true);
    expect(result.documents.map((one) => one.kind)).toEqual(["acuerdo", "siguiente"]);
  });

  it("recetas: sin rama director, `director` es false y no hay documentos", async () => {
    const result = await detail(appWith(github().client), "ejemplo/recetas");
    expect(result.director).toBe(false);
    expect(result.documents).toEqual([]);
  });

  it("una rama director sin ninguno de los documentos: director es true y la lista, vacía", async () => {
    const { client } = github({
      "repos/ejemplo/agenda/contents/docs/director?ref=director": {
        ok: true,
        // Sin `seguimiento.json` ni `siguiente.md`, que el repo leería: solo un fichero ajeno y una
        // carpeta con el nombre de un documento.
        data: [
          { name: "notas.txt", type: "file" },
          { name: "acuerdo.md", type: "dir" },
        ],
      },
    });
    const result = await detail(appWith(client), "ejemplo/agenda");
    expect(result.director).toBe(true);
    expect(result.documents).toEqual([]);
  });
});

describe("/api/proyectos/DUEÑO/REPO: el extracto de la especificación", () => {
  it("tienda (hito 2): el objetivo, los criterios de salida y la validación, tal cual, y el enlace", async () => {
    const result = await detail(appWith(github().client), "ejemplo/tienda");
    expect(result.specification).toEqual({
      hito: 2,
      path: "docs/specs/hito-2.md",
      url: "https://github.com/ejemplo/tienda/blob/HEAD/docs/specs/hito-2.md",
      objective:
        "Cobrar los pedidos con tarjeta y **guardar el recibo**.\n\nSe **cobra una sola vez**: ver [la pasarela](https://pasarela.example.com/docs).",
      // Sin el `## Hito 3` de dentro del bloque de código, que no es un título, ni el `### Demo funcional`.
      exitCriteria:
        "- Un pedido de prueba se cobra de principio a fin.\n- Un pago rechazado deja el pedido sin cobrar.\n\n```text\n## Hito 3 — Esto es un ejemplo dentro de un bloque de código\n```",
      // Sin el `### Objetivo` de la pasarela, que es de otro nivel, ni el `## Anexo`.
      validation: "- ✅ Lint sin avisos — `npm run lint`\n- 👁 Pedro cobra un pedido de prueba.",
    });
  });

  it("agenda: lo que falta sale null, cada sección por su cuenta", async () => {
    const result = await detail(appWith(github().client), "ejemplo/agenda");
    expect(result.specification).toEqual({
      hito: 1,
      path: "docs/specs/hito-1.md",
      url: "https://github.com/ejemplo/agenda/blob/HEAD/docs/specs/hito-1.md",
      objective: "Reservar una cita en dos pasos.",
      exitCriteria: null,
      validation: null,
    });
  });

  it("recetas: sin hito-1.md ni hitos.md, las tres secciones son null y el enlace sigue", async () => {
    const result = await detail(appWith(github().client), "ejemplo/recetas");
    expect(result.specification).toEqual({
      hito: 1,
      path: "docs/specs/hito-1.md",
      url: "https://github.com/ejemplo/recetas/blob/HEAD/docs/specs/hito-1.md",
      objective: null,
      exitCriteria: null,
      validation: null,
    });
  });

  it("clima: en una corrección (Hito 1.1) es la especificación del hito 1", async () => {
    const result = await detail(appWith(github().client), "ejemplo/clima");
    expect(result.milestone).toEqual({ number: 1, title: "Corrección", correction: true });
    expect(result.specification?.hito).toBe(1);
    expect(result.specification?.path).toBe("docs/specs/hito-1.md");
  });

  it("blog: sin hito en curso no hay extracto y ni se piden la especificación ni hitos.md", async () => {
    const { client, asked } = github();
    const result = await detail(appWith(client), "ejemplo/blog");
    expect(result.milestone).toBeNull();
    expect(result.specification).toBeNull();
    expect(
      // El listado de `docs/specs` sí se pide (dice qué hitos existen); lo que hay dentro, no.
      asked.filter((route) => route.includes("/docs/specs/") || route.endsWith("hitos.md")),
    ).toEqual([]);
  });

  it("«Hito 1» no toma los criterios de «Hito 10» ni de «Hito 1.1»", async () => {
    const hitos = [
      "## Hito 10 — Otro",
      "",
      "### Criterios de salida",
      "",
      "- De otro.",
      "",
      "## Hito 1.1 — Corrección",
      "",
      "### Criterios de salida",
      "",
      "- De la corrección.",
      "",
      "## Hito 1 — Citas",
      "",
      "### Criterios de salida",
      "",
      "- Los suyos.",
    ].join("\n");
    const { client } = github({
      "repos/ejemplo/agenda/contents/docs/hitos.md": { ok: true, data: hitos },
    });
    const result = await detail(appWith(client), "ejemplo/agenda");
    expect(result.specification?.exitCriteria).toBe("- Los suyos.");
  });
});

describe("/api/proyectos/DUEÑO/REPO: las decisiones", () => {
  it("tienda: los dos ADR, del más reciente al más antiguo, con lo que dicen sus metadatos", async () => {
    const result = await detail(appWith(github().client), "ejemplo/tienda");
    expect(result.decisions).toEqual([
      {
        number: 2,
        title: "Una sola pasarela de pago",
        type: "arquitectura",
        decidedBy: "director",
        date: "2026-12-28T00:00:00Z",
        path: "docs/decisiones/0002-pasarela-de-pago.md",
      },
      {
        number: 1,
        title: "Node con PostgreSQL",
        type: "stack",
        decidedBy: "pedro",
        date: "2026-12-01T00:00:00Z",
        path: "docs/decisiones/0001-node-y-postgres.md",
      },
    ]);
  });

  it("un proyecto sin carpeta docs/decisiones no tiene decisiones", async () => {
    const result = await detail(appWith(github().client), "ejemplo/recetas");
    expect(result.decisions).toEqual([]);
  });

  it("lo que no es un ADR no sale, un ADR sin metadatos sale con null y uno que ya no está se deja fuera", async () => {
    const entry = (name: string) => ({ name, type: "file" });
    const { client } = github({
      "repos/ejemplo/agenda/contents/docs/decisiones": {
        ok: true,
        data: [
          entry("README.md"),
          entry("0003-sin-metadatos.md"),
          entry("notas.md"),
          entry("0004-con espacio.md"),
          entry("0005-borrado.md"),
          entry("0006-sin-titulo.md"),
          { name: "0007-carpeta.md", type: "dir" },
          entry("0008-fecha-mala.md"),
        ],
      },
      "repos/ejemplo/agenda/contents/docs/decisiones/0003-sin-metadatos.md": {
        ok: true,
        data: "# ADR 0003 - Sin metadatos\n\nSolo texto.\n",
      },
      "repos/ejemplo/agenda/contents/docs/decisiones/0005-borrado.md": NOT_FOUND,
      "repos/ejemplo/agenda/contents/docs/decisiones/0006-sin-titulo.md": {
        ok: true,
        data: "- **Fecha:** 2026-12-30\n",
      },
      "repos/ejemplo/agenda/contents/docs/decisiones/0008-fecha-mala.md": {
        ok: true,
        data: "# ADR 0008 — Fecha mala\n\n- **Fecha:** 2026-02-31\n- **Tipo:** stack\n",
      },
    });
    const result = await detail(appWith(client), "ejemplo/agenda");
    expect(result.decisions).toEqual([
      // La más reciente: la única con fecha buena. Después, por número descendente, las que no la tienen.
      {
        number: 6,
        title: "0006-sin-titulo",
        type: null,
        decidedBy: null,
        date: "2026-12-30T00:00:00Z",
        path: "docs/decisiones/0006-sin-titulo.md",
      },
      {
        number: 8,
        title: "Fecha mala",
        type: "stack",
        decidedBy: null,
        date: null,
        path: "docs/decisiones/0008-fecha-mala.md",
      },
      {
        number: 3,
        title: "Sin metadatos",
        type: null,
        decidedBy: null,
        date: null,
        path: "docs/decisiones/0003-sin-metadatos.md",
      },
    ]);
    // Y cada uno da el aviso de formato no reconocido, con lo que falló: no se inventa nada.
    expect(result.notices).toEqual([
      {
        code: "formato-no-reconocido",
        title: "Formato de Menairos no reconocido",
        details: [
          "docs/decisiones/0003-sin-metadatos.md: le falta «- **Fecha:**», «- **Tipo:**», «- **Decidido por:**».",
          "docs/decisiones/0006-sin-titulo.md: no tiene título (un «# ADR NNNN — título»).",
          "docs/decisiones/0006-sin-titulo.md: le falta «- **Tipo:**», «- **Decidido por:**».",
          "docs/decisiones/0008-fecha-mala.md: le falta «- **Decidido por:**».",
          "docs/decisiones/0008-fecha-mala.md: su fecha «2026-02-31» no es un día (AAAA-MM-DD).",
        ],
      },
    ]);
  });

  it("los ADR con el formato de la plantilla no dan ningún aviso", async () => {
    const result = await detail(appWith(github().client), "ejemplo/tienda");
    expect(result.decisions).toHaveLength(2);
    expect(result.notices.filter((one) => one.code === "formato-no-reconocido")).toEqual([]);
  });

  it("con muchos ADR mal escritos el aviso enseña los primeros y cuenta los demás", async () => {
    const names = Array.from(
      { length: 11 },
      (_, index) => `${String(index + 1).padStart(4, "0")}-uno.md`,
    );
    const { client } = github({
      "repos/ejemplo/agenda/contents/docs/decisiones": {
        ok: true,
        data: names.map((name) => ({ name, type: "file" })),
      },
      ...Object.fromEntries(
        names.map((name) => [
          `repos/ejemplo/agenda/contents/docs/decisiones/${name}`,
          { ok: true, data: "# ADR — Uno\n" } as GitHubResult<unknown>,
        ]),
      ),
    });
    const result = await detail(appWith(client), "ejemplo/agenda");
    expect(result.decisions).toHaveLength(11);
    // Cada ADR da una línea (tiene título, le faltan sus tres líneas): 11 líneas, 8 a la vista y «Y 3 más de los ADR.».
    const notice = result.notices.find((one) => one.code === "formato-no-reconocido");
    expect(notice?.details).toHaveLength(9);
    expect(notice?.details.at(-1)).toBe("Y 3 más de los ADR.");
  });

  it.each([
    "2026-13-45",
    "2026-00-10",
    "2026-12-32",
    "2026-02-30",
    "30/12/2026",
    "2026-12-30T10:00:00Z",
  ])(
    "una fecha imposible o que no es un día (%s) sale null, sin tumbar el detalle",
    async (date) => {
      const { client } = github({
        "repos/ejemplo/agenda/contents/docs/decisiones": {
          ok: true,
          data: [{ name: "0009-fecha.md", type: "file" }],
        },
        "repos/ejemplo/agenda/contents/docs/decisiones/0009-fecha.md": {
          ok: true,
          data: `# ADR 0009 — Fecha\n\n- **Fecha:** ${date}\n`,
        },
      });
      const result = await detail(appWith(client), "ejemplo/agenda");
      expect(result.decisions).toHaveLength(1);
      expect(result.decisions[0]?.date).toBeNull();
      // Una fecha que no es un día es un formato que no se reconoce: lo dice, no sale en silencio.
      const details = result.notices.find((one) => one.code === "formato-no-reconocido")?.details;
      expect(details).toContain(
        `docs/decisiones/0009-fecha.md: su fecha «${date}» no es un día (AAAA-MM-DD).`,
      );
    },
  );

  it("un proyecto con muchos ADR no los pide todos a la vez, y los lee todos", async () => {
    const { client } = github({
      "repos/ejemplo/agenda/contents/docs/decisiones": {
        ok: true,
        data: Array.from({ length: 30 }, (_, index) => ({
          name: `${String(index + 1).padStart(4, "0")}-uno.md`,
          type: "file",
        })),
      },
    });
    let inFlight = 0;
    let most = 0;
    const slow: GitHub = {
      getJson: client.getJson,
      getText: async (method, route) => {
        if (!route.includes("/contents/docs/decisiones/")) {
          return client.getText(method, route);
        }
        inFlight += 1;
        most = Math.max(most, inFlight);
        await new Promise((resolve) => setTimeout(resolve, 1));
        inFlight -= 1;
        return { ok: true, data: "# ADR — Uno\n" };
      },
    };
    const result = await detail(appWith(slow), "ejemplo/agenda");
    expect(result.decisions).toHaveLength(30);
    expect(most).toBeGreaterThan(1);
    expect(most).toBeLessThanOrEqual(8);
  });

  it("con la misma fecha, el número mayor primero", async () => {
    const entry = (name: string) => ({ name, type: "file" });
    const adr = (number: string) => `# ADR ${number} — A\n\n- **Fecha:** 2026-12-01\n`;
    const { client } = github({
      "repos/ejemplo/agenda/contents/docs/decisiones": {
        ok: true,
        data: [entry("0001-a.md"), entry("0003-c.md"), entry("0002-b.md")],
      },
      "repos/ejemplo/agenda/contents/docs/decisiones/0001-a.md": { ok: true, data: adr("0001") },
      "repos/ejemplo/agenda/contents/docs/decisiones/0002-b.md": { ok: true, data: adr("0002") },
      "repos/ejemplo/agenda/contents/docs/decisiones/0003-c.md": { ok: true, data: adr("0003") },
    });
    const result = await detail(appWith(client), "ejemplo/agenda");
    expect(result.decisions.map((one) => one.number)).toEqual([3, 2, 1]);
  });
});

describe("/api/proyectos/DUEÑO/REPO: un fallo al leer los documentos", () => {
  it.each([
    ["la carpeta de los ADR", "repos/ejemplo/agenda/contents/docs/decisiones"],
    ["la lista de la rama director", "repos/ejemplo/agenda/contents/docs/director?ref=director"],
    ["la especificación del hito", "repos/ejemplo/agenda/contents/docs/specs/hito-1.md"],
    ["hitos.md", "repos/ejemplo/agenda/contents/docs/hitos.md"],
  ])(
    "un error de GitHub al leer %s es el 502 del detalle y no una lista a medias",
    async (_name, route) => {
      const { client } = github({ [route]: SERVER_ERROR });
      const response = await get(appWith(client), "/api/proyectos/ejemplo/agenda");
      expect(response.status).toBe(502);
      expect(((await response.json()) as ApiError).error).toBe("github-no-responde");
    },
  );

  it("sin sesión de gh, el código es gh-sin-sesion", async () => {
    const { client } = github({
      "repos/ejemplo/agenda/contents/docs/decisiones": {
        ok: false,
        failure: { kind: "no-session" },
      },
    });
    const response = await get(appWith(client), "/api/proyectos/ejemplo/agenda");
    expect(response.status).toBe(502);
    expect(((await response.json()) as ApiError).error).toBe("gh-sin-sesion");
  });
});

describe("/api/proyectos/DUEÑO/REPO/documento", () => {
  it("un documento del director: título, Markdown tal cual y enlace a la rama director", async () => {
    const app = appWith(github().client);
    const response = await get(app, documentRoute("ejemplo/tienda", "docs/director/acuerdo.md"));
    expect(response.status).toBe(200);
    const result = (await response.json()) as DocumentView;
    expect(result).toEqual({
      path: "docs/director/acuerdo.md",
      title: "Acuerdo",
      markdown: await fromDisk(
        "repos/ejemplo/tienda/contents/docs/director/acuerdo.md@ref=director.raw",
      ),
      url: "https://github.com/ejemplo/tienda/blob/director/docs/director/acuerdo.md",
    });
  });

  it("un ADR: el título es el de su encabezado, entero, y el enlace va a la rama por defecto", async () => {
    const app = appWith(github().client);
    const response = await get(
      app,
      documentRoute("ejemplo/tienda", "docs/decisiones/0001-node-y-postgres.md"),
    );
    expect(response.status).toBe(200);
    const result = (await response.json()) as DocumentView;
    expect(result.title).toBe("ADR 0001 — Node con PostgreSQL");
    expect(result.markdown).toBe(
      await fromDisk("repos/ejemplo/tienda/contents/docs/decisiones/0001-node-y-postgres.md.raw"),
    );
    expect(result.url).toBe(
      "https://github.com/ejemplo/tienda/blob/HEAD/docs/decisiones/0001-node-y-postgres.md",
    );
  });

  it("la especificación del hito, la misma ruta que da el detalle", async () => {
    const app = appWith(github().client);
    const specification = (await detail(app, "ejemplo/tienda")).specification;
    expect(specification).not.toBeNull();
    const response = await get(app, documentRoute("ejemplo/tienda", specification?.path ?? ""));
    expect(response.status).toBe(200);
    const result = (await response.json()) as DocumentView;
    expect(result.title).toBe("Hito 2 — Pagos");
    expect(result.url).toBe(specification?.url);
  });

  it("cada ruta del detalle (documentos y ADR) es una que el documento admite y existe", async () => {
    const app = appWith(github().client);
    const result = await detail(app, "ejemplo/tienda");
    const paths = [
      ...result.documents.map((one) => one.path),
      ...result.decisions.map((one) => one.path),
    ];
    // Cuántos hay lo dicen los ficheros grabados, no el servidor: los cinco documentos del director que
    // conoce la tabla de hito-1.md y los NNNN-*.md de docs/decisiones.
    const listed = async (file: string) =>
      (JSON.parse(await fromDisk(file)) as { name: string }[]).map((one) => one.name);
    const director = (
      await listed("repos/ejemplo/tienda/contents/docs/director@ref=director.json")
    ).filter((name) =>
      ["acuerdo.md", "niveles.md", "decisiones.md", "siguiente.md", "hallazgos.md"].includes(name),
    );
    const adr = (await listed("repos/ejemplo/tienda/contents/docs/decisiones.json")).filter(
      (name) => /^\d{4}-.+\.md$/.test(name),
    );
    expect(director.length).toBeGreaterThan(0);
    expect(adr.length).toBeGreaterThan(0);
    expect(paths).toHaveLength(director.length + adr.length);
    for (const route of paths) {
      const response = await get(app, documentRoute("ejemplo/tienda", route));
      expect(response.status, route).toBe(200);
    }
  });

  it("un documento sin encabezado se titula con el nombre del fichero", async () => {
    const { client } = github({
      "repos/ejemplo/agenda/contents/docs/director/acuerdo.md?ref=director": {
        ok: true,
        data: "Solo texto.\n",
      },
    });
    const response = await get(
      appWith(client),
      documentRoute("ejemplo/agenda", "docs/director/acuerdo.md"),
    );
    expect(((await response.json()) as DocumentView).title).toBe("acuerdo");
  });

  it("el dueño y el repo no distinguen mayúsculas", async () => {
    const response = await get(
      appWith(github().client),
      documentRoute("Ejemplo/TIENDA", "docs/director/acuerdo.md"),
    );
    expect(response.status).toBe(200);
    expect(((await response.json()) as DocumentView).url).toBe(
      "https://github.com/ejemplo/tienda/blob/director/docs/director/acuerdo.md",
    );
  });
});

describe("/api/proyectos/DUEÑO/REPO/documento: las rutas que no admite", () => {
  const FORBIDDEN = [
    "docs/diseno.md",
    "README.md",
    "docs/director/../../README.md",
    "docs/director/../diseno.md",
    "docs/specs/../../.github/workflows/ci.md",
    "/docs/director/acuerdo.md",
    "/etc/passwd",
    "docs/director/",
    "docs/director",
    "docs/director/%2e%2e/acuerdo.md",
    "docs\\director\\acuerdo.md",
    "docs/director/acuerdo.md\u0000",
    "",
  ];

  it.each(FORBIDDEN)("%j da 400 ruta-no-permitida y no pregunta nada a GitHub", async (route) => {
    const { client, asked } = github();
    const response = await get(appWith(client), documentRoute("ejemplo/tienda", route));
    expect(response.status).toBe(400);
    expect(((await response.json()) as ApiError).error).toBe("ruta-no-permitida");
    expect(asked).toEqual([]);
  });

  it("sin el parámetro ruta, también 400", async () => {
    const response = await get(appWith(github().client), "/api/proyectos/ejemplo/tienda/documento");
    expect(response.status).toBe(400);
    expect(((await response.json()) as ApiError).error).toBe("ruta-no-permitida");
  });

  it("con `..` sin codificar en la dirección, también 400", async () => {
    const response = await get(
      appWith(github().client),
      "/api/proyectos/ejemplo/tienda/documento?ruta=docs/director/../../README.md",
    );
    expect(response.status).toBe(400);
    expect(((await response.json()) as ApiError).error).toBe("ruta-no-permitida");
  });

  it("con la ruta codificada dos veces, también 400", async () => {
    const response = await get(
      appWith(github().client),
      "/api/proyectos/ejemplo/tienda/documento?ruta=docs%252fdirector%252facuerdo.md",
    );
    expect(response.status).toBe(400);
  });

  it("un repo fuera de la lista da 404 repo-fuera-de-la-lista, antes de mirar la ruta", async () => {
    const response = await get(
      appWith(github().client),
      documentRoute("ejemplo/otro", "docs/director/acuerdo.md"),
    );
    expect(response.status).toBe(404);
    expect(((await response.json()) as ApiError).error).toBe("repo-fuera-de-la-lista");
    const outside = await get(appWith(github().client), documentRoute("ejemplo/otro", "../x"));
    expect(outside.status).toBe(404);
  });
});

describe("/api/proyectos/DUEÑO/REPO/documento: lo que falla", () => {
  it("un documento que no existe da 404 documento-no-encontrado", async () => {
    const response = await get(
      appWith(github().client),
      documentRoute("ejemplo/agenda", "docs/director/hallazgos.md"),
    );
    expect(response.status).toBe(404);
    const body = (await response.json()) as ApiError;
    expect(body.error).toBe("documento-no-encontrado");
    expect(body.detalle).toContain("docs/director/hallazgos.md");
  });

  it("un documento admitido de un repo sin rama director también es un 404", async () => {
    const response = await get(
      appWith(github().client),
      documentRoute("ejemplo/recetas", "docs/director/acuerdo.md"),
    );
    expect(response.status).toBe(404);
    expect(((await response.json()) as ApiError).error).toBe("documento-no-encontrado");
  });

  it.each([
    [
      "un error de GitHub",
      { ok: false, failure: { kind: "http", status: 500 } },
      "github-no-responde",
    ],
    ["sin sesión", { ok: false, failure: { kind: "no-session" } }, "gh-sin-sesion"],
    ["sin gh", { ok: false, failure: { kind: "not-installed" } }, "gh-no-instalado"],
  ] as const)("%s da 502 con su código", async (_name, failure, code) => {
    const { client } = github({
      "repos/ejemplo/tienda/contents/docs/director/acuerdo.md?ref=director": failure,
    });
    const response = await get(
      appWith(client),
      documentRoute("ejemplo/tienda", "docs/director/acuerdo.md"),
    );
    expect(response.status).toBe(502);
    expect(((await response.json()) as ApiError).error).toBe(code);
  });

  it("un fichero de docs/specs que no es Markdown (el contrato no lo excluye) se lee como cualquier otro", async () => {
    const { client } = github({
      "repos/ejemplo/tienda/contents/docs/specs/hito-1.tareas.yaml": {
        ok: true,
        data: "tareas:\n  - id: T-01\n",
      },
    });
    const response = await get(
      appWith(client),
      documentRoute("ejemplo/tienda", "docs/specs/hito-1.tareas.yaml"),
    );
    expect(response.status).toBe(200);
    expect((await response.json()) as DocumentView).toEqual({
      path: "docs/specs/hito-1.tareas.yaml",
      title: "hito-1.tareas.yaml",
      markdown: "tareas:\n  - id: T-01\n",
      url: "https://github.com/ejemplo/tienda/blob/HEAD/docs/specs/hito-1.tareas.yaml",
    });
  });

  it("una carpeta (GitHub da su listado) no es un documento: 404 documento-no-encontrado", async () => {
    const listing = JSON.stringify([
      {
        name: "T-01.md",
        path: "docs/specs/hito-1/anexo/T-01.md",
        type: "file",
        html_url: "https://github.com/ejemplo/tienda/blob/main/docs/specs/hito-1/anexo/T-01.md",
      },
    ]);
    const { client } = github({
      "repos/ejemplo/tienda/contents/docs/specs/hito-1": { ok: true, data: listing },
    });
    const response = await get(
      appWith(client),
      documentRoute("ejemplo/tienda", "docs/specs/hito-1"),
    );
    expect(response.status).toBe(404);
    expect(((await response.json()) as ApiError).error).toBe("documento-no-encontrado");
  });

  it.each([
    ["una lista que no tiene la forma de un listado", '[{"limite": 3}]'],
    [
      "una lista con name, path y type pero sin html_url",
      '[{"name":"a","path":"b","type":"file"}]',
    ],
  ])("un fichero JSON que no es un listado de carpeta sí se lee: %s", async (_name, data) => {
    const { client } = github({
      "repos/ejemplo/tienda/contents/docs/director/seguimiento.json?ref=director": {
        ok: true,
        data,
      },
    });
    const response = await get(
      appWith(client),
      documentRoute("ejemplo/tienda", "docs/director/seguimiento.json"),
    );
    expect(response.status).toBe(200);
  });

  it("nunca pide a GitHub nada que no sea un GET de contents del repo pedido", async () => {
    const { client, asked } = github();
    const app = appWith(client);
    await get(app, documentRoute("ejemplo/tienda", "docs/specs/hito-2.md"));
    await get(app, documentRoute("ejemplo/tienda", "docs/director/siguiente.md"));
    expect(asked).toEqual([
      "repos/ejemplo/tienda/contents/docs/specs/hito-2.md",
      "repos/ejemplo/tienda/contents/docs/director/siguiente.md?ref=director",
    ]);
  });
});

describe("la caché de los documentos", () => {
  it("el mismo documento dentro de los 5 minutos no se vuelve a leer, y el detalle tampoco", async () => {
    const { client, asked } = github();
    const app = appWith(client);
    const route = documentRoute("ejemplo/tienda", "docs/director/acuerdo.md");
    await get(app, route);
    await get(app, route);
    await detail(app, "ejemplo/tienda");
    const before = asked.length;
    await get(app, route);
    await detail(app, "ejemplo/tienda");
    expect(asked.length).toBe(before);
    expect(asked.filter((one) => one.endsWith("acuerdo.md?ref=director"))).toHaveLength(1);
    expect(asked.filter((one) => one.endsWith("docs/decisiones"))).toHaveLength(1);
  });

  it("«Recargar» (/api/resumen?recargar=1) los descarta y se leen de nuevo", async () => {
    const { client, asked } = github();
    const app = appWith(client);
    const route = documentRoute("ejemplo/tienda", "docs/director/acuerdo.md");
    await get(app, route);
    await detail(app, "ejemplo/tienda");
    expect((await get(app, "/api/resumen")).status).toBe(200);
    await get(app, route);
    // Un resumen sin recargar deja la caché como estaba.
    expect(asked.filter((one) => one.endsWith("acuerdo.md?ref=director"))).toHaveLength(1);
    expect(asked.filter((one) => one.endsWith("docs/decisiones"))).toHaveLength(1);

    expect((await get(app, "/api/resumen?recargar=1")).status).toBe(200);
    await get(app, route);
    await detail(app, "ejemplo/tienda");
    expect(asked.filter((one) => one.endsWith("acuerdo.md?ref=director"))).toHaveLength(2);
    expect(asked.filter((one) => one.endsWith("docs/decisiones"))).toHaveLength(2);
  });

  it("un fallo de GitHub se guarda como cualquier lectura («Con error»): se responde con él hasta recargar", async () => {
    const decisions = "repos/ejemplo/agenda/contents/docs/decisiones";
    const acuerdo = "repos/ejemplo/agenda/contents/docs/director/acuerdo.md?ref=director";
    const overrides: Record<string, GitHubResult<unknown>> = {
      [decisions]: SERVER_ERROR,
      [acuerdo]: SERVER_ERROR,
    };
    const { client, asked } = github(overrides);
    const app = appWith(client);
    const route = documentRoute("ejemplo/agenda", "docs/director/acuerdo.md");
    expect((await get(app, "/api/proyectos/ejemplo/agenda")).status).toBe(502);
    expect((await get(app, route)).status).toBe(502);
    // GitHub ya responde bien, pero la caché guarda el error: «Reintentar» sin recargar sigue dando 502.
    delete overrides[decisions];
    delete overrides[acuerdo];
    expect((await get(app, "/api/proyectos/ejemplo/agenda")).status).toBe(502);
    expect((await get(app, route)).status).toBe(502);
    expect(asked.filter((one) => one === decisions)).toHaveLength(1);
    expect(asked.filter((one) => one === acuerdo)).toHaveLength(1);
    // «Recargar» descarta el error y se lee de nuevo.
    expect((await get(app, "/api/resumen?recargar=1")).status).toBe(200);
    expect((await get(app, "/api/proyectos/ejemplo/agenda")).status).toBe(200);
    expect((await get(app, route)).status).toBe(200);
    expect(asked.filter((one) => one === decisions)).toHaveLength(2);
    expect(asked.filter((one) => one === acuerdo)).toHaveLength(2);
  });

  it("un fallo guardado se descarta a los 5 minutos y se lee de nuevo", async () => {
    const acuerdo = "repos/ejemplo/agenda/contents/docs/director/acuerdo.md?ref=director";
    const overrides: Record<string, GitHubResult<unknown>> = { [acuerdo]: SERVER_ERROR };
    const { client, asked } = github(overrides);
    let now = NOW;
    const app = createApp({ port: PORT, github: client, repoListPath: listPath, now: () => now });
    const route = documentRoute("ejemplo/agenda", "docs/director/acuerdo.md");
    expect((await get(app, route)).status).toBe(502);
    delete overrides[acuerdo];
    now += 5 * 60 * 1000 - 1;
    expect((await get(app, route)).status).toBe(502);
    now += 1;
    expect((await get(app, route)).status).toBe(200);
    expect(asked.filter((one) => one === acuerdo)).toHaveLength(2);
  });

  it("un documento que no existía, y se crea, se ve tras recargar", async () => {
    const overrides: Record<string, GitHubResult<unknown>> = {
      "repos/ejemplo/agenda/contents/docs/director/hallazgos.md?ref=director": NOT_FOUND,
    };
    const { client } = github(overrides);
    const app = appWith(client);
    const route = documentRoute("ejemplo/agenda", "docs/director/hallazgos.md");
    expect((await get(app, route)).status).toBe(404);
    overrides["repos/ejemplo/agenda/contents/docs/director/hallazgos.md?ref=director"] = {
      ok: true,
      data: "# Hallazgos\n",
    };
    expect((await get(app, route)).status).toBe(404);
    await get(app, "/api/resumen?recargar=1");
    expect((await get(app, route)).status).toBe(200);
  });
});

describe("withFormatProblems: dónde van los avisos de los ADR", () => {
  const FORMAT = {
    code: "formato-no-reconocido",
    title: "Formato de Menairos no reconocido",
  } as const;
  const PAUSE: RepoNotice = {
    code: "pausa-ilegible",
    title: "No se pudo leer la pausa",
    details: [],
  };

  it("sin problemas, los avisos del proyecto quedan como estaban", () => {
    const notices = [{ ...FORMAT, details: ["la tabla"] }];
    expect(withFormatProblems(notices, [])).toBe(notices);
  });

  it("si el proyecto ya tiene el aviso, sus líneas van debajo de las que ya tiene", () => {
    expect(withFormatProblems([PAUSE, { ...FORMAT, details: ["la tabla"] }], ["el ADR"])).toEqual([
      PAUSE,
      { ...FORMAT, details: ["la tabla", "el ADR"] },
    ]);
  });

  it("si no lo tiene, se crea, el primero", () => {
    expect(withFormatProblems([PAUSE], ["el ADR"])).toEqual([
      { ...FORMAT, details: ["el ADR"] },
      PAUSE,
    ]);
  });
});
