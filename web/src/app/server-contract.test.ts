// T-09: lo que la página acepta frente a lo que el servidor puede devolver (hito-1.md, «Página base»; la
// lección de H-15: la página rechazaba el 0 que el servidor da con datos válidos de Menairos 3.2.1).
//
// Tres comprobaciones:
//  1. El servidor de verdad, sobre TODAS las respuestas grabadas (las inventadas y las reales), pasa por los
//     cargadores de la página (`load-summary.ts`, `load-project.ts` y `load-document.ts`): nada se rechaza.
//  2. Un repo de casos límite de Menairos 3.2.1 (el hito 0, textos con espacios dobles y caracteres que no
//     son ASCII, un documento vacío, un ADR sin metadatos, listas vacías), también por el servidor de verdad.
//  3. Por cada campo de `shared/api.ts`, su valor más pequeño (tipado: si se añade un campo, no compila hasta
//     que se dice cuál es) pasa las comprobaciones; y los rechazos que siguen existiendo están escritos, cada
//     uno con su motivo (y en el anexo de la tarea).
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../server/app.ts";
import { createGitHub } from "../server/github.ts";
import { NOW, RECORDINGS } from "../server/testing/recorded.ts";
import {
  type ClosedMilestone,
  type DocumentView,
  type ProjectDecision,
  type ProjectDetail,
  type ProjectDocument,
  type ProjectLink,
  type ProjectMilestone,
  type ProjectPull,
  type ProjectSessions,
  type ProjectSummary,
  type ProjectTask,
  type RepoNotice,
  type RepoStatus,
  type SpecificationExcerpt,
  type Summary,
  TASK_STATES,
  type TocaItem,
} from "../shared/api.ts";
import { loadDocument } from "./load-document.ts";
import { loadProject } from "./load-project.ts";
import { loadSummary, parseSummary } from "./load-summary.ts";
import { isProjectSummary, parseDocument, parseProjectDetail } from "./parse-project.ts";

const REAL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../respuestas-reales");
const HOST = "127.0.0.1:4317";

let folder: string;

beforeEach(async () => {
  folder = await mkdtemp(path.join(os.tmpdir(), "contrato-"));
});

afterEach(async () => {
  vi.unstubAllGlobals();
  await rm(folder, { recursive: true, force: true });
});

/**
 * Los repos de una carpeta de respuestas grabadas, leídos de la carpeta: `repos/DUEÑO/REPO.json` (o
 * `REPO.404.json`, un repo que GitHub no encuentra). Así un repo que otra tarea añada a las respuestas entra
 * solo en la comparación, y no se queda fuera en silencio.
 */
async function recordedRepos(recordings: string): Promise<string[]> {
  const found: string[] = [];
  const owners = await readdir(path.join(recordings, "repos"), { withFileTypes: true });
  for (const owner of owners.filter((one) => one.isDirectory())) {
    const files = await readdir(path.join(recordings, "repos", owner.name), {
      withFileTypes: true,
    });
    for (const file of files.filter((one) => one.isFile())) {
      const match = /^(.+?)(?:\.404)?\.json$/.exec(file.name);
      if (match !== null) {
        found.push(`${owner.name}/${match[1]}`);
      }
    }
  }
  return found.sort();
}

/** La página habla con el servidor de verdad: su `fetch` va a `app.request`. */
async function pageOver(recordings: string, repos: string[], now: number) {
  const listPath = path.join(folder, "repos");
  await writeFile(listPath, `${repos.join("\n")}\n`);
  const app = createApp({
    port: 4317,
    github: createGitHub({ recordings }),
    repoListPath: listPath,
    now: () => now,
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => app.request(`http://${HOST}${url}`, { headers: { host: HOST } })),
  );
}

/** Todo lo que la página pide de estos repos, y que no se rechace nada. */
async function everythingAccepted(repos: string[], options = { documents: true }) {
  const summary = await loadSummary(false);
  expect(summary.type, "/api/resumen").toBe("data");
  const asked: string[] = [];
  for (const repo of repos) {
    const event = await loadProject(repo, 1);
    if (event.type === "failed") {
      // Un repo que no se puede leer (404, 403…) es un fallo del servidor con su texto, no una forma rara.
      expect(event.reason, repo).not.toBe(
        "El servidor del panel contestó algo que la página no entiende.",
      );
      continue;
    }
    if (event.type !== "data" && event.type !== "no-milestone") {
      throw new Error(`${repo}: la carga dio «${event.type}»`);
    }
    const detail = event.detail;
    const paths = [
      ...(options.documents ? detail.documents.map((one) => one.path) : []),
      ...detail.decisions.map((one) => one.path),
      ...(detail.specification === null ? [] : [detail.specification.path]),
    ];
    for (const route of paths) {
      const document = await loadDocument(repo, route, 1);
      // La especificación del hito puede no estar (el servidor dice 404 y la página, «missing»).
      expect(["data", "missing"], `${repo} ${route}`).toContain(document.type);
      asked.push(`${repo} ${route}`);
    }
  }
  return asked;
}

describe("el servidor de verdad sobre todas las respuestas grabadas pasa por la página", () => {
  it("las inventadas de web/respuestas: todos los repos de la carpeta, también el hito 0", async () => {
    const repos = await recordedRepos(RECORDINGS);
    // Los repos salen de la carpeta; que el hito 0 esté entre ellos es de esta tarea (T-09).
    expect(repos).toContain("ejemplo/cero");
    await pageOver(RECORDINGS, repos, NOW);
    const asked = await everythingAccepted(repos);
    // Se han pedido documentos de verdad, entre ellos el ADR 0000 y la especificación del hito 0.
    expect(asked.length).toBeGreaterThan(0);
    expect(asked).toContain("ejemplo/cero docs/decisiones/0000-partir-de-cero.md");
    expect(asked).toContain("ejemplo/cero docs/specs/hito-0.md");
  });

  it("las reales de web/respuestas-reales, con el reloj de su README", async () => {
    const readme = await readFile(path.join(REAL, "README.md"), "utf8");
    const stamp = /el (\d{4}-\d{2}-\d{2}) a las (\d{2}:\d{2}:\d{2}) UTC/.exec(readme);
    expect(stamp).not.toBeNull();
    const repos = await recordedRepos(REAL);
    expect(repos.length).toBeGreaterThan(0);
    await pageOver(REAL, repos, Date.parse(`${stamp?.[1]}T${stamp?.[2]}Z`));
    // Los documentos del director (`acuerdo.md`…) no se grabaron (solo `siguiente.md` y `seguimiento.json`,
    // que pide el resumen): pedirlos daría «no hay respuesta grabada», y no es cosa de la página. Sí se piden
    // los ADR y la especificación.
    await everythingAccepted(repos, { documents: false });
  });
});

describe("un repo de casos límite de Menairos 3.2.1, por el servidor de verdad", () => {
  const base = "repos/ejemplo/limites";
  const OWNER = { login: "ejemplo", id: 9200000, type: "User" };
  const APP = { login: "menairos-agente[bot]", id: 362780672, type: "Bot" };
  const NOT_FOUND = { message: "Not Found", status: "404" };
  // El 0 donde vale 0, espacios dobles, acentos, eñes y un emoji: lo que un título puede llevar.
  const ODD = "Año  ñandú — ¿qué tal? 🙂";

  async function record(route: string, data: unknown, extension = "json") {
    const file = path.join(folder, "respuestas", `${route.replace("?", "@")}.${extension}`);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, extension === "json" ? JSON.stringify(data) : String(data));
  }

  beforeEach(async () => {
    await record(base, {
      id: 1,
      name: "limites",
      full_name: "ejemplo/limites",
      private: false,
      owner: { login: "ejemplo", type: "Organization" },
      html_url: "https://github.com/ejemplo/limites",
      default_branch: "main",
    });
    await record(`${base}/milestones?state=all&per_page=100`, [
      {
        number: 1,
        title: `Hito 0 — ${ODD}`,
        state: "open",
        description: "",
        html_url: "https://github.com/ejemplo/limites/milestone/1",
        open_issues: 1,
        closed_issues: 0,
        created_at: "2026-12-10T09:00:00Z",
        closed_at: null,
        creator: OWNER,
      },
    ]);
    await record(`${base}/issues?state=all&per_page=100`, [
      {
        number: 2,
        title: `T-00 · ${ODD}`,
        state: "open",
        user: OWNER,
        labels: [{ name: "tipo:tarea" }, { name: "modo:manual" }],
        milestone: { number: 1, title: `Hito 0 — ${ODD}`, state: "open" },
        body: "Tarea.\n\n## Datos\n\n- **Rama:** `feat/h0-t-00`\n- **Necesita el portátil:** no\n- **La hace:** Claude\n\n<!-- menairos:tarea=T-00 hito=0 huella=0000000000000002 -->",
        html_url: "https://github.com/ejemplo/limites/issues/2",
        created_at: "2026-12-10T09:05:00Z",
        updated_at: "2026-12-10T09:05:00Z",
        closed_at: null,
      },
      {
        number: 1,
        title: "Seguimiento del hito 0",
        state: "open",
        user: APP,
        labels: [],
        milestone: { number: 1, title: `Hito 0 — ${ODD}`, state: "open" },
        body: "<!-- menairos:comentario tipo=seguimiento hito=0 tarea=cierre papel=seguimiento intento=1 ejecucion=1 huella=1111111111111111 -->\n### Seguimiento del hito 0\n\n| Tarea | Estado | Paso | Sesiones | Tiempo |\n| --- | --- | --- | ---: | ---: |\n| T-00 · #2 | pendiente | modo manual: /implementar 2 | 0 | — |\n\n### Avisos\n\n- Ninguno.\n",
        html_url: "https://github.com/ejemplo/limites/issues/1",
        created_at: "2026-12-10T09:00:00Z",
        updated_at: "2026-12-10T09:00:00Z",
        closed_at: null,
      },
    ]);
    await record(`${base}/pulls?state=all&per_page=100`, []);
    await record(`${base}/issues/comments?per_page=100`, []);
    await record(`${base}/releases?per_page=100`, [
      {
        id: 3,
        tag_name: "v0.0.1",
        name: "v0.0.1",
        body: "\n\nParche de la v0.0.0",
        draft: false,
        prerelease: false,
        author: OWNER,
        html_url: "https://github.com/ejemplo/limites/releases/tag/v0.0.1",
        created_at: "2026-12-11T18:00:00Z",
        published_at: "2026-12-11T18:00:00Z",
      },
      {
        id: 2,
        tag_name: "v0.0.0",
        name: "v0.0.0",
        body: `Cierre del hito 0: ${ODD}\n`,
        draft: false,
        prerelease: false,
        author: APP,
        html_url: "https://github.com/ejemplo/limites/releases/tag/v0.0.0",
        created_at: "2026-12-05T18:00:00Z",
        published_at: "2026-12-05T18:00:00Z",
      },
    ]);
    await record(`${base}/actions/runs?per_page=100`, { total_count: 0, workflow_runs: [] });
    await record(`${base}/actions/variables/MENAIROS_PAUSA`, NOT_FOUND, "404.json");
    await record(`${base}/contents/menairos.toml`, NOT_FOUND, "404.json");
    await record(`${base}/contents/docs/hitos.md`, NOT_FOUND, "404.json");
    await record(`${base}/contents/docs/specs`, [
      {
        name: "hito-0.md",
        path: "docs/specs/hito-0.md",
        type: "file",
        html_url: "https://github.com/ejemplo/limites/blob/main/docs/specs/hito-0.md",
      },
      {
        name: "hito-0.tareas.yaml",
        path: "docs/specs/hito-0.tareas.yaml",
        type: "file",
        html_url: "https://github.com/ejemplo/limites/blob/main/docs/specs/hito-0.tareas.yaml",
      },
    ]);
    // Un hito-0.md con las secciones vacías: el servidor da `null`, nunca «».
    await record(
      `${base}/contents/docs/specs/hito-0.md`,
      `# Hito 0 — ${ODD}\n\n## Objetivo\n\n## Validación funcional\n\n${ODD}\n`,
      "raw",
    );
    await record(`${base}/contents/docs/decisiones`, [
      {
        name: "0000-sin-metadatos.md",
        path: "docs/decisiones/0000-sin-metadatos.md",
        type: "file",
        html_url:
          "https://github.com/ejemplo/limites/blob/main/docs/decisiones/0000-sin-metadatos.md",
      },
      {
        name: "9999-fin.md",
        path: "docs/decisiones/9999-fin.md",
        type: "file",
        html_url: "https://github.com/ejemplo/limites/blob/main/docs/decisiones/9999-fin.md",
      },
    ]);
    // Un ADR sin nada de la plantilla (el servidor avisa y da `null` en sus metadatos) y otro con espacios.
    await record(
      `${base}/contents/docs/decisiones/0000-sin-metadatos.md`,
      "Sin título ni metadatos.\n",
      "raw",
    );
    await record(
      `${base}/contents/docs/decisiones/9999-fin.md`,
      `# ADR 9999 — ${ODD}\n\n- **Fecha:** 2026-12-01\n- **Tipo:** ${ODD}\n- **Decidido por:** agente\n`,
      "raw",
    );
    await record(`${base}/contents/docs/director?ref=director`, [
      {
        name: "acuerdo.md",
        path: "docs/director/acuerdo.md",
        type: "file",
        html_url: "https://github.com/ejemplo/limites/blob/director/docs/director/acuerdo.md",
      },
      {
        name: "seguimiento.json",
        path: "docs/director/seguimiento.json",
        type: "file",
        html_url: "https://github.com/ejemplo/limites/blob/director/docs/director/seguimiento.json",
      },
    ]);
    // Un documento vacío (0 bytes) y un seguimiento.json con hito 0 y sin limite_sesiones.
    await record(`${base}/contents/docs/director/acuerdo.md?ref=director`, "", "raw");
    await record(
      `${base}/contents/docs/director/seguimiento.json?ref=director`,
      '{"hito": 0}',
      "raw",
    );
  });

  it("el hito 0, los textos raros, el documento vacío y las listas vacías pasan por la página", async () => {
    await pageOver(path.join(folder, "respuestas"), ["ejemplo/limites"], NOW);

    const summary = await loadSummary(false);
    expect(summary.type).toBe("data");
    if (summary.type !== "data") {
      return;
    }
    expect(summary.summary.projects).toEqual([
      {
        repo: "ejemplo/limites",
        milestone: { number: 0, title: ODD, correction: false },
        tasksDone: 0,
        tasksTotal: 1,
        taskStates: ["pendiente"],
        sessions: { spent: 0, limit: null },
        tocaCount: 0,
      },
    ]);

    const event = await loadProject("ejemplo/limites", 1);
    expect(event.type).toBe("data");
    if (event.type !== "data") {
      return;
    }
    const detail = event.detail;
    expect(detail.tasks.map((task) => [task.id, task.title, task.sessions, task.time])).toEqual([
      ["T-00", ODD, 0, "—"],
    ]);
    expect(detail.closed.map((one) => [one.version, one.number, one.title])).toEqual([
      ["v0.0.0", 0, ODD],
    ]);
    expect(detail.specification).toMatchObject({
      hito: 0,
      objective: null,
      exitCriteria: null,
      validation: ODD,
    });
    expect(detail.decisions.map((one) => [one.number, one.type, one.decidedBy])).toEqual([
      [9999, ODD, "agente"],
      [0, null, null],
    ]);
    // El ADR sin metadatos y la release de parche: solo el ADR da aviso (formato no reconocido).
    expect(detail.notices.map((notice) => notice.code)).toEqual(["formato-no-reconocido"]);
    expect(detail.notices[0]?.details.join(" ")).not.toMatch(/v0\.0\.1/);

    // El documento vacío es un documento: el servidor da `markdown: ""` y la página lo acepta.
    const empty = await loadDocument("ejemplo/limites", "docs/director/acuerdo.md", 7);
    expect(empty).toMatchObject({ type: "data", id: 7, document: { markdown: "" } });
    for (const one of detail.decisions) {
      expect((await loadDocument("ejemplo/limites", one.path, 1)).type, one.path).toBe("data");
    }
  });
});

// ---- Lo más pequeño que el servidor puede dar de cada campo de shared/api.ts -------------------------

const GITHUB = "https://github.com/ejemplo/x";
const DAY = "2026-12-30T00:00:00Z";

const LINK_MIN: ProjectLink = { number: 1, url: `${GITHUB}/issues/1` };
const PULL_MIN: ProjectPull = { number: 1, url: `${GITHUB}/pull/1`, state: "open" };
const MILESTONE_MIN: ProjectMilestone = { number: 0, title: "x", correction: false };
const SESSIONS_MIN: ProjectSessions = { spent: 0, limit: null };
const NOTICE_MIN: RepoNotice = { code: "pausa-ilegible", title: "x", details: [] };
const REPO_MIN: RepoStatus = { repo: "a/b", readAt: DAY, error: null, notices: [] };
const TOCA_MIN: TocaItem = {
  type: "otro",
  label: "",
  repo: "a/b",
  what: "",
  reference: "",
  shortReference: "",
  url: `${GITHUB}/issues/1`,
  since: DAY,
  command: null,
  note: "",
};
const PROJECT_MIN: ProjectSummary = {
  repo: "a/b",
  milestone: null,
  tasksDone: 0,
  tasksTotal: 0,
  taskStates: [],
  sessions: null,
  tocaCount: 0,
};
const TASK_MIN: ProjectTask = {
  id: "T-0",
  title: "",
  state: "pendiente",
  step: "",
  sessions: 0,
  time: "",
  issue: null,
  pull: null,
};
const CLOSED_MIN: ClosedMilestone = {
  version: "v0.0.0",
  number: 0,
  title: "",
  date: DAY,
  url: `${GITHUB}/releases/tag/v0.0.0`,
};
const DOCUMENT_MIN: ProjectDocument = { kind: "acuerdo", title: "x", path: "docs/director/a.md" };
const SPEC_MIN: SpecificationExcerpt = {
  hito: 0,
  path: "docs/specs/hito-0.md",
  url: `${GITHUB}/blob/HEAD/docs/specs/hito-0.md`,
  objective: null,
  exitCriteria: null,
  validation: null,
};
const DECISION_MIN: ProjectDecision = {
  number: 0,
  title: "x",
  type: null,
  decidedBy: null,
  date: null,
  path: "docs/decisiones/0000-x.md",
};
const DOCUMENT_VIEW_MIN: DocumentView = {
  path: "docs/director/a.md",
  title: "a",
  markdown: "",
  url: `${GITHUB}/blob/director/docs/director/a.md`,
};
const SUMMARY_MIN: Summary = { readAt: null, list: "empty", repos: [], toca: [], projects: [] };
const DETAIL_MIN: ProjectDetail = {
  repo: "a/b",
  readAt: DAY,
  milestone: null,
  tasks: [],
  sessions: null,
  closed: [],
  links: { issues: `${GITHUB}/issues`, pulls: `${GITHUB}/pulls` },
  notices: [],
  director: false,
  documents: [],
  specification: null,
  decisions: [],
};

describe("lo más pequeño que el servidor da de cada campo de shared/api.ts lo acepta la página", () => {
  it("Summary: sin repos, con un repo sin avisos, un elemento de lo que toca de textos vacíos y un proyecto vacío", () => {
    expect(parseSummary(SUMMARY_MIN)).toEqual(SUMMARY_MIN);
    const full = {
      ...SUMMARY_MIN,
      list: "ok",
      repos: [REPO_MIN],
      toca: [TOCA_MIN],
      projects: [PROJECT_MIN],
    };
    expect(parseSummary(full)).toEqual(full);
  });

  it("ProjectSummary: el hito 0, 0 tareas, ningún tramo, sesiones 0 sin límite", () => {
    expect(isProjectSummary(PROJECT_MIN)).toBe(true);
    expect(
      isProjectSummary({ ...PROJECT_MIN, milestone: MILESTONE_MIN, sessions: SESSIONS_MIN }),
    ).toBe(true);
    expect(isProjectSummary({ ...PROJECT_MIN, sessions: { spent: 0, limit: 1 } })).toBe(true);
  });

  it("ProjectDetail: lo mínimo, y con cada lista con su valor más pequeño", () => {
    expect(parseProjectDetail(DETAIL_MIN)).toEqual(DETAIL_MIN);
    const small = {
      ...DETAIL_MIN,
      milestone: MILESTONE_MIN,
      sessions: SESSIONS_MIN,
      tasks: TASK_STATES.map((state, index) => ({ ...TASK_MIN, state, id: `T-${index}` })),
      closed: [CLOSED_MIN],
      notices: [NOTICE_MIN],
      director: true,
      documents: [DOCUMENT_MIN],
      specification: SPEC_MIN,
      decisions: [DECISION_MIN],
    };
    expect(parseProjectDetail(small)).toEqual(small);
    // Una tarea con su issue y su PR (los números empiezan en 1).
    const linked = { ...DETAIL_MIN, tasks: [{ ...TASK_MIN, issue: LINK_MIN, pull: PULL_MIN }] };
    expect(parseProjectDetail(linked)).toEqual(linked);
  });

  it("DocumentView: un documento vacío es un documento", () => {
    expect(parseDocument(DOCUMENT_VIEW_MIN)).toEqual(DOCUMENT_VIEW_MIN);
  });
});

// Un texto con espacios dobles, al principio y al final, acentos, eñes, un guion largo y un emoji: lo que un título,
// un paso o una nota de Menairos 3.2.1 puede llevar. Cada campo de texto de shared/api.ts lo pasa tal cual.
const ODD_TEXT = "  Año  ñandú — ¿qué  tal? 🙂  ";

describe("cada campo de texto de shared/api.ts acepta espacios y caracteres que no son ASCII", () => {
  it("Summary: el detalle de un error, un aviso, cada texto de «lo que toca» y el repo", () => {
    const failed: RepoStatus = {
      ...REPO_MIN,
      repo: `${ODD_TEXT}/x`,
      error: { error: "github-no-responde", detalle: ODD_TEXT },
      notices: [{ code: "formato-no-reconocido", title: ODD_TEXT, details: [ODD_TEXT, ""] }],
    };
    const item: TocaItem = {
      ...TOCA_MIN,
      label: ODD_TEXT,
      repo: ODD_TEXT,
      what: ODD_TEXT,
      reference: ODD_TEXT,
      shortReference: ODD_TEXT,
      command: ODD_TEXT,
      note: ODD_TEXT,
    };
    const summary = {
      ...SUMMARY_MIN,
      list: "ok",
      repos: [failed, { ...REPO_MIN, repo: ODD_TEXT }],
      toca: [item],
      projects: [{ ...PROJECT_MIN, repo: ODD_TEXT }],
    };
    expect(parseSummary(summary)).toEqual(summary);
  });

  it("ProjectDetail: cada texto de la tarea, del hito, de lo cerrado, de los documentos y de los ADR", () => {
    const detail: ProjectDetail = {
      ...DETAIL_MIN,
      repo: ODD_TEXT,
      milestone: { number: 0, title: ODD_TEXT, correction: true },
      tasks: [
        {
          ...TASK_MIN,
          id: ODD_TEXT,
          title: ODD_TEXT,
          step: ODD_TEXT,
          time: ODD_TEXT,
        },
      ],
      closed: [{ ...CLOSED_MIN, version: ODD_TEXT, title: ODD_TEXT }],
      notices: [{ code: "pausa-ilegible", title: ODD_TEXT, details: [ODD_TEXT] }],
      documents: [{ ...DOCUMENT_MIN, title: ODD_TEXT }],
      specification: {
        ...SPEC_MIN,
        objective: ODD_TEXT,
        exitCriteria: ODD_TEXT,
        validation: ODD_TEXT,
      },
      decisions: [{ ...DECISION_MIN, title: ODD_TEXT, type: ODD_TEXT, decidedBy: ODD_TEXT }],
    };
    expect(parseProjectDetail(detail)).toEqual(detail);
    expect(
      isProjectSummary({
        ...PROJECT_MIN,
        repo: ODD_TEXT,
        milestone: { ...MILESTONE_MIN, title: ODD_TEXT },
      }),
    ).toBe(true);
  });

  it("DocumentView: el título y el Markdown", () => {
    const view = { ...DOCUMENT_VIEW_MIN, title: ODD_TEXT, markdown: `${ODD_TEXT}\n\n${ODD_TEXT}` };
    expect(parseDocument(view)).toEqual(view);
  });
});

describe("los rechazos que siguen existiendo, cada uno con su motivo", () => {
  const detail = (change: Partial<ProjectDetail>) =>
    parseProjectDetail({ ...DETAIL_MIN, ...change });

  it.each([
    // Los números de issue y de PR empiezan en 1 en GitHub: el 0 es una respuesta que el servidor no da.
    [
      "el número de un issue en 0",
      () => detail({ tasks: [{ ...TASK_MIN, issue: { ...LINK_MIN, number: 0 } }] }),
    ],
    [
      "el número de un PR en 0",
      () => detail({ tasks: [{ ...TASK_MIN, pull: { ...PULL_MIN, number: 0 } }] }),
    ],
    // `limite_sesiones` vale desde 1 (el vigilante); sin él, el servidor da `null`, no 0.
    ["un límite de sesiones en 0", () => detail({ sessions: { spent: 0, limit: 0 } })],
    // Un contador es un entero desde 0: el servidor nunca da -1 ni un decimal.
    ["unas sesiones negativas", () => detail({ sessions: { spent: -1, limit: null } })],
    ["un número de hito negativo", () => detail({ milestone: { ...MILESTONE_MIN, number: -1 } })],
    ["un número de hito decimal", () => detail({ milestone: { ...MILESTONE_MIN, number: 0.5 } })],
    // Un repo se escribe «dueño/repo»: el servidor nunca da uno vacío.
    ["un repo vacío", () => detail({ repo: "" })],
    // La tarea siempre es `T-NN` y la versión, `vX.Y.Z`: el servidor nunca da un texto vacío ahí.
    ["una tarea sin id", () => detail({ tasks: [{ ...TASK_MIN, id: "" }] })],
    ["un hito cerrado sin versión", () => detail({ closed: [{ ...CLOSED_MIN, version: "" }] })],
    // Un aviso siempre lleva su título; un documento y un ADR, el suyo (el del fichero, si no hay otro).
    ["un aviso sin título", () => detail({ notices: [{ ...NOTICE_MIN, title: "" }] })],
    ["un documento sin título", () => detail({ documents: [{ ...DOCUMENT_MIN, title: "" }] })],
    ["un ADR sin título", () => detail({ decisions: [{ ...DECISION_MIN, title: "" }] })],
    // Lo que el servidor no encuentra en un documento es `null`, nunca un texto vacío.
    [
      "una sección de la especificación vacía",
      () => detail({ specification: { ...SPEC_MIN, objective: "" } }),
    ],
    ["el «Tipo» de un ADR vacío", () => detail({ decisions: [{ ...DECISION_MIN, type: "" }] })],
    [
      "el «Decidido por» de un ADR vacío",
      () => detail({ decisions: [{ ...DECISION_MIN, decidedBy: "" }] }),
    ],
    // La página solo hace un enlace que va a GitHub, y solo pide documentos `docs/….md` que el servidor admite.
    [
      "un enlace fuera de GitHub",
      () => detail({ links: { issues: "/issues", pulls: DETAIL_MIN.links.pulls } }),
    ],
    [
      "un documento fuera de docs/",
      () => detail({ documents: [{ ...DOCUMENT_MIN, path: "README.md" }] }),
    ],
    [
      "un documento que no es Markdown",
      () => detail({ documents: [{ ...DOCUMENT_MIN, path: "docs/director/a.json" }] }),
    ],
    // Los estados son los de Menairos 3.2.1 (en 3.2.1 no hay otros).
    [
      "un estado de tarea que no existe",
      () => detail({ tasks: [{ ...TASK_MIN, state: "atascada" as never }] }),
    ],
    [
      "un estado de PR que no existe",
      () =>
        detail({
          tasks: [{ ...TASK_MIN, pull: { ...PULL_MIN, state: "borrador" as never } }],
        }),
    ],
    // Una fecha es lo que GitHub da (ISO 8601): el servidor la pasa tal cual y nunca da un texto que `Date.parse` no lea.
    ["una fecha de lectura que no se lee", () => detail({ readAt: "ayer" })],
    [
      "la fecha de un hito cerrado que no se lee",
      () => detail({ closed: [{ ...CLOSED_MIN, date: "" }] }),
    ],
    [
      "la fecha de un ADR que no se lee",
      () => detail({ decisions: [{ ...DECISION_MIN, date: "1 de enero" }] }),
    ],
    // Los códigos de aviso son los dos que el servidor conoce (`NoticeCode`).
    [
      "un aviso con un código que el servidor no da",
      () => detail({ notices: [{ ...NOTICE_MIN, code: "otro" as never }] }),
    ],
    // Un documento es de uno de los cinco del director (`DIRECTOR_DOCUMENTS`): el servidor no da otra clase.
    [
      "un documento de una clase que no es del director",
      () => detail({ documents: [{ ...DOCUMENT_MIN, kind: "memoria" as never }] }),
    ],
  ])("%s", (_name, parse) => {
    expect(parse()).toBeNull();
  });

  it.each<[string, () => unknown]>([
    // El servidor pone `list` según el fichero de repos: falta, vacío o con repos; no hay otro valor.
    ["una lista de repos que no es missing, empty ni ok", () => ({ ...SUMMARY_MIN, list: "rota" })],
    ["una fecha de lectura que no se lee", () => ({ ...SUMMARY_MIN, readAt: "ayer" })],
    // Un repo se escribe «dueño/repo» y se lee en una fecha; su error es uno de los cuatro del servidor.
    [
      "un repo leído sin fecha que se lea",
      () => ({ ...SUMMARY_MIN, list: "ok", repos: [{ ...REPO_MIN, readAt: "ayer" }] }),
    ],
    [
      "un repo leído sin nombre",
      () => ({ ...SUMMARY_MIN, list: "ok", repos: [{ ...REPO_MIN, repo: "" }] }),
    ],
    [
      "un error de lectura que el servidor no da",
      () => ({
        ...SUMMARY_MIN,
        list: "ok",
        repos: [{ ...REPO_MIN, error: { error: "otro", detalle: "x" } }],
      }),
    ],
    [
      "un aviso de repo con un código que el servidor no da",
      () => ({
        ...SUMMARY_MIN,
        list: "ok",
        repos: [{ ...REPO_MIN, notices: [{ ...NOTICE_MIN, code: "otro" }] }],
      }),
    ],
    // Lo que le toca a Pedro: uno de los tipos de `TOCA_TYPES`, de un repo con nombre y desde una fecha que se lee.
    [
      "algo que toca de un tipo que el servidor no da",
      () => ({
        ...SUMMARY_MIN,
        list: "ok",
        repos: [REPO_MIN],
        toca: [{ ...TOCA_MIN, type: "otro-tipo" }],
      }),
    ],
    [
      "algo que toca de un repo sin nombre",
      () => ({ ...SUMMARY_MIN, list: "ok", repos: [REPO_MIN], toca: [{ ...TOCA_MIN, repo: "" }] }),
    ],
    [
      "algo que toca desde una fecha que no se lee",
      () => ({
        ...SUMMARY_MIN,
        list: "ok",
        repos: [REPO_MIN],
        toca: [{ ...TOCA_MIN, since: "ayer" }],
      }),
    ],
  ])("Summary: %s", (_name, make) => {
    expect(parseSummary(make())).toBeNull();
  });

  it.each([
    ["la cuenta de tareas no es la de sus estados", { ...PROJECT_MIN, tasksTotal: 1 }],
    ["más tareas hechas que tareas", { ...PROJECT_MIN, tasksDone: 1 }],
    ["un comando de «lo que toca» vacío", null],
  ])("Summary: %s", (_name, project) => {
    // El servidor cuenta `taskStates`, `tasksTotal` y `tasksDone` de la misma tabla: no pueden discrepar.
    if (project === null) {
      const item = { ...TOCA_MIN, command: "" };
      expect(
        parseSummary({ ...SUMMARY_MIN, list: "ok", repos: [REPO_MIN], toca: [item] }),
      ).toBeNull();
      return;
    }
    expect(
      parseSummary({ ...SUMMARY_MIN, list: "ok", repos: [REPO_MIN], projects: [project] }),
    ).toBeNull();
  });

  it("Summary: un proyecto de un repo que no se pudo leer no existe", () => {
    const failed: RepoStatus = {
      ...REPO_MIN,
      error: { error: "repo-no-encontrado", detalle: "x" },
    };
    expect(
      parseSummary({ ...SUMMARY_MIN, list: "ok", repos: [failed], projects: [PROJECT_MIN] }),
    ).toBeNull();
  });
});
