// The interpreter of Menairos 3.2.1 on the recorded responses of `web/respuestas/`: one test per kind
// of «lo que le toca», each with the case in which it must not appear. The dates are written out here
// (they are the ones of the recordings), not computed with the code that is tested.
import { describe, expect, it } from "vitest";
import type { TocaItem } from "../shared/api.ts";
import { type InterpretInput, interpretRepo } from "./interpret.ts";
import type { CheckRecord, RepoData } from "./repo-data.ts";
import { iso, loadRecorded, MINUTE, NOW } from "./testing/recorded.ts";

function must<T>(value: T | undefined | null): T {
  if (value === undefined || value === null) {
    throw new Error("el test esperaba que existiera");
  }
  return value;
}

async function read(
  repo: string,
  change: (data: RepoData) => void = () => {},
  options: Partial<InterpretInput> = {},
) {
  const data = await loadRecorded(repo);
  change(data);
  return interpretRepo({ repo, folder: null, data, now: NOW, ...options });
}

const ofType = (items: TocaItem[], type: TocaItem["type"]) =>
  items.filter((item) => item.type === type);

/** The owner of the recorded repos (`ejemplo/…`): who publishes the tasks and the milestones. */
const OWNER: { login: string; type: string } = { login: "ejemplo", type: "User" };

/** The issue of a task, as `menairos spec publicar` leaves it: the owner's, the mark at the end. */
function taskIssue(
  number: number,
  title: string,
  hito: number,
  login = "ejemplo",
  milestone: number | null = null,
  open = true,
) {
  const task = /^(T-\d+)/.exec(title)?.[1] ?? "T-01";
  return {
    number,
    title,
    open,
    author: { login, type: "User" },
    labels: ["tipo:tarea"],
    milestone: milestone === null ? null : { number: milestone, title: "" },
    body: `Tarea.\n\n<!-- menairos:tarea=${task} hito=${hito} huella=${String(number).padStart(16, "0")} -->`,
    createdAt: "2026-12-30T08:00:00Z",
    updatedAt: "2026-12-30T08:00:00Z",
    isPull: false,
  };
}

/** A tracking issue of the App for `hito`, with the given rows `[task, issue, state, step]`. */
function trackingIssue(
  number: number,
  hito: number,
  rows: [string, number, string, string][],
  open = true,
  milestone: number | null = null,
) {
  const table = rows.map(
    ([task, issue, state, step]) => `| ${task} · #${issue} | ${state} | ${step} | 1 | 0:05:00 |`,
  );
  return {
    number,
    title: `Seguimiento del hito ${hito}`,
    open,
    author: { login: "menairos-agente[bot]", type: "Bot" },
    labels: [],
    milestone: milestone === null ? null : { number: milestone, title: "" },
    body: [
      `<!-- menairos:comentario tipo=seguimiento hito=${hito} tarea=cierre papel=seguimiento intento=1 ejecucion=1 huella=${String(number).padStart(16, "0")} -->`,
      `### Seguimiento del hito ${hito}`,
      "",
      "| Tarea | Estado | Paso | Sesiones | Tiempo |",
      "| --- | --- | --- | ---: | ---: |",
      ...table,
      "",
      "### Avisos",
      "",
      "- Ninguno.",
      "",
    ].join("\n"),
    createdAt: "2026-12-30T08:00:00Z",
    updatedAt: "2026-12-30T09:30:00Z",
    isPull: false,
  };
}

describe("ejemplo/tienda: lo que le toca, con cada tipo", () => {
  it("devuelve los cinco tipos del repo, de lo que más espera a lo que menos", async () => {
    const { items, notices } = await read("ejemplo/tienda");
    expect(items.map((item) => [item.type, item.reference, item.since])).toEqual([
      ["otro", "T-05 · seguimiento #20", "2026-12-30T06:00:00Z"],
      ["escalado", "T-03 · #23", "2026-12-30T07:30:05Z"],
      ["retenido", "PR #28", "2026-12-30T08:40:00Z"],
      ["parada", "T-04 · #24", "2026-12-30T09:05:00Z"],
      ["director", "siguiente.md", "2026-12-30T10:00:00Z"],
    ]);
    expect(notices).toEqual([]);
  });

  it("Escalado: issue abierto de la App con necesita-pedro, desde que se puso la etiqueta", async () => {
    const { items } = await read("ejemplo/tienda");
    expect(ofType(items, "escalado")).toEqual([
      {
        type: "escalado",
        label: "Escalado",
        repo: "ejemplo/tienda",
        what: "Responde al escalado: T-03 · Elegir la pasarela",
        reference: "T-03 · #23",
        shortReference: "T-03",
        url: "https://github.com/ejemplo/tienda/issues/23",
        since: "2026-12-30T07:30:05Z",
        command: "gh issue edit 23 -R ejemplo/tienda --remove-label necesita-pedro",
        note: "Antes, contesta en el issue",
      },
    ]);
  });

  it("Escalado: el issue de un User con necesita-pedro (#29) no cuenta", async () => {
    const { items } = await read("ejemplo/tienda");
    expect(items.some((item) => item.reference.includes("#29") || item.url.endsWith("/29"))).toBe(
      false,
    );
  });

  it("Escalado: un issue cerrado, o sin la etiqueta, no aparece", async () => {
    const closed = await read("ejemplo/tienda", (data) => {
      must(data.issues.find((item) => item.number === 23)).open = false;
    });
    expect(ofType(closed.items, "escalado")).toEqual([]);
    const unlabeled = await read("ejemplo/tienda", (data) => {
      must(data.issues.find((item) => item.number === 23)).labels = ["tipo:tarea"];
    });
    expect(ofType(unlabeled.items, "escalado")).toEqual([]);
  });

  it("Escalado: también un PR abierto con la etiqueta, y cuenta la última vez que se puso", async () => {
    const { items } = await read("ejemplo/tienda", (data) => {
      must(data.issues.find((item) => item.number === 28)).labels = ["necesita-pedro"];
      data.events.push(
        { issue: 28, label: "necesita-pedro", at: "2026-12-30T08:50:00Z" },
        { issue: 28, label: "necesita-pedro", at: "2026-12-30T08:45:00Z" },
        { issue: 28, label: "otra", at: "2026-12-30T11:00:00Z" },
      );
    });
    const pr = must(ofType(items, "escalado").find((item) => item.reference === "PR #28"));
    expect(pr).toMatchObject({
      url: "https://github.com/ejemplo/tienda/pull/28",
      since: "2026-12-30T08:50:00Z",
      command: "gh issue edit 28 -R ejemplo/tienda --remove-label necesita-pedro",
    });
  });

  it("Escalado: sin el evento de la etiqueta, desde la última actualización y lo dice la nota", async () => {
    const { items } = await read("ejemplo/tienda", (data) => {
      data.events = [];
    });
    expect(ofType(items, "escalado")[0]).toMatchObject({
      since: "2026-12-30T07:30:05Z",
      note: "Antes, contesta en el issue · desde aproximado",
    });
  });

  it("PR retenido: politica en failure con «Retenido», y ci y revision en verde", async () => {
    const { items } = await read("ejemplo/tienda");
    expect(ofType(items, "retenido")).toEqual([
      {
        type: "retenido",
        label: "PR retenido",
        repo: "ejemplo/tienda",
        what: "Aprueba o rechaza el PR «feat: pasarela de pago»: añade una dependencia",
        reference: "PR #28",
        shortReference: "PR #28",
        url: "https://github.com/ejemplo/tienda/pull/28",
        since: "2026-12-30T08:40:00Z",
        command: "gh pr edit 28 -R ejemplo/tienda --add-label aprobado-pedro",
        note: "Cabeza 28a0c1e2d3f4a5b6c7d8e9f0a1b2c3d4e5f6a7b8, checks en verde",
      },
    ]);
  });

  it("PR retenido: con aprobado-pedro ya puesta, antes va la orden que la quita", async () => {
    const { items } = await read("ejemplo/tienda", (data) => {
      must(data.pulls.find((item) => item.number === 28)).labels = ["aprobado-pedro"];
    });
    expect(ofType(items, "retenido")[0]?.command).toBe(
      [
        "gh pr edit 28 -R ejemplo/tienda --remove-label aprobado-pedro",
        "gh pr edit 28 -R ejemplo/tienda --add-label aprobado-pedro",
      ].join("\n"),
    );
  });

  const retained = (change: (checks: CheckRecord[], data: RepoData) => void) =>
    read("ejemplo/tienda", (data) => {
      change(must(data.checks[28]), data);
    });
  const named = (checks: CheckRecord[], name: string) => must(checks.find((c) => c.name === name));

  it.each([
    [
      "ci sin terminar",
      (checks: CheckRecord[]) => {
        const ci = named(checks, "ci");
        ci.status = "in_progress";
        ci.conclusion = null;
      },
    ],
    [
      "ci en rojo",
      (checks: CheckRecord[]) => {
        named(checks, "ci").conclusion = "failure";
      },
    ],
    [
      "sin check ci",
      (checks: CheckRecord[]) => {
        checks.splice(checks.indexOf(named(checks, "ci")), 1);
      },
    ],
    [
      "revision en rojo",
      (checks: CheckRecord[]) => {
        named(checks, "revision").conclusion = "failure";
      },
    ],
    [
      "sin check revision",
      (checks: CheckRecord[]) => {
        checks.splice(checks.indexOf(named(checks, "revision")), 1);
      },
    ],
    [
      "revision que no es de la App",
      (checks: CheckRecord[]) => {
        named(checks, "revision").appSlug = "otra-app";
      },
    ],
    [
      "politica que no es de la App",
      (checks: CheckRecord[]) => {
        named(checks, "politica").appSlug = "otra-app";
      },
    ],
    [
      "politica en verde (no retiene)",
      (checks: CheckRecord[]) => {
        named(checks, "politica").conclusion = "success";
      },
    ],
    [
      "politica sin terminar",
      (checks: CheckRecord[]) => {
        const policy = named(checks, "politica");
        policy.status = "in_progress";
        policy.conclusion = null;
      },
    ],
    [
      "politica en failure pero sin «Retenido»",
      (checks: CheckRecord[]) => {
        named(checks, "politica").title = "Falla: algo distinto";
      },
    ],
    [
      "CodeQL en rojo",
      (checks: CheckRecord[]) => {
        checks.push({
          id: 60009,
          name: "CodeQL",
          status: "completed",
          conclusion: "failure",
          title: null,
          startedAt: "2026-12-30T08:31:00Z",
          completedAt: "2026-12-30T08:36:00Z",
          appSlug: "github-advanced-security",
        });
      },
    ],
    [
      "CodeQL sin terminar",
      (checks: CheckRecord[]) => {
        checks.push({
          id: 60009,
          name: "Analyze (javascript-typescript)",
          status: "queued",
          conclusion: null,
          title: null,
          startedAt: null,
          completedAt: null,
          appSlug: "github-advanced-security",
        });
      },
    ],
    [
      "un politica más reciente en verde (cuenta el último)",
      (checks: CheckRecord[]) => {
        checks.push({
          ...named(checks, "politica"),
          id: 60010,
          conclusion: "success",
          startedAt: "2026-12-30T08:50:00Z",
          completedAt: "2026-12-30T08:55:00Z",
        });
      },
    ],
  ])("PR retenido: %s, no aparece", async (_name, change) => {
    const { items } = await retained(change);
    expect(ofType(items, "retenido")).toEqual([]);
  });

  it("PR retenido: con CodeQL en verde sí, y el último politica en failure aunque antes fuera verde", async () => {
    const { items } = await retained((checks) => {
      checks.push(
        {
          id: 60009,
          name: "CodeQL",
          status: "completed",
          conclusion: "success",
          title: null,
          startedAt: "2026-12-30T08:31:00Z",
          completedAt: "2026-12-30T08:36:00Z",
          appSlug: "github-advanced-security",
        },
        {
          ...named(checks, "politica"),
          id: 60000,
          conclusion: "success",
          startedAt: "2026-12-30T08:00:00Z",
          completedAt: "2026-12-30T08:01:00Z",
        },
      );
    });
    expect(ofType(items, "retenido")).toHaveLength(1);
  });

  it("PR retenido: un PR de un User, de la rama de cierre o cerrado no cuenta", async () => {
    const user = await read("ejemplo/tienda", (data) => {
      must(data.pulls.find((item) => item.number === 28)).author = {
        login: "alguien",
        type: "User",
      };
    });
    expect(ofType(user.items, "retenido")).toEqual([]);
    const closing = await read("ejemplo/tienda", (data) => {
      must(data.pulls.find((item) => item.number === 28)).headRef = "chore/h2-cierre";
    });
    expect(ofType(closing.items, "retenido")).toEqual([]);
    const closed = await read("ejemplo/tienda", (data) => {
      must(data.pulls.find((item) => item.number === 28)).open = false;
    });
    expect(ofType(closed.items, "retenido")).toEqual([]);
  });

  it("Parada: una tarea en curso sin PR ni ejecución viva desde hace más de 10 minutos", async () => {
    const { items } = await read("ejemplo/tienda");
    expect(ofType(items, "parada")).toEqual([
      {
        type: "parada",
        label: "Parada",
        repo: "ejemplo/tienda",
        what: "T-04 está en curso, sin PR ni ejecución viva",
        reference: "T-04 · #24",
        shortReference: "T-04",
        url: "https://github.com/ejemplo/tienda/issues/24",
        // El fin de la última ejecución (09:05:00) es posterior al último comentario de la App
        // (09:00:00); el comentario de un User a las 11:55:00 no cuenta.
        since: "2026-12-30T09:05:00Z",
        command: "gh workflow run orquestador.yml -R ejemplo/tienda",
        note: "Relanza el orquestador",
      },
    ]);
  });

  it("Parada: con una ejecución viva, o con un PR abierto de la tarea, no aparece", async () => {
    for (const status of ["queued", "in_progress", "waiting"]) {
      const { items } = await read("ejemplo/tienda", (data) => {
        must(data.runs).push({ status, updatedAt: "2026-12-30T11:59:00Z" });
      });
      expect(ofType(items, "parada"), status).toEqual([]);
    }
    const withPull = await read("ejemplo/tienda", (data) => {
      must(data.pulls.find((item) => item.number === 28)).body = "Closes #24";
    });
    expect(ofType(withPull.items, "parada")).toEqual([]);
    const named = await read("ejemplo/tienda", (data) => {
      // La fila del seguimiento nombra el PR de la tarea: «PR #28» en el Paso de T-04.
      must(data.issues.find((item) => item.number === 20)).body = must(
        data.issues.find((item) => item.number === 20),
      ).body.replace("implementar · intento 1", "PR #28 abierto");
    });
    expect(ofType(named.items, "parada")).toEqual([]);
  });

  it("Parada: un PR cerrado de la tarea no la libera", async () => {
    const { items } = await read("ejemplo/tienda", (data) => {
      const closed = must(data.pulls.find((item) => item.number === 27));
      closed.body = "Closes #24";
    });
    expect(ofType(items, "parada")).toHaveLength(1);
  });

  describe("los 10 minutos", () => {
    // Desde = lo más reciente entre el fin de la última ejecución y el último comentario de la App.
    const both = "2026-12-30T09:05:00Z";
    const justBefore = Date.parse(both) + 10 * MINUTE - 1;
    const exactly = Date.parse(both) + 10 * MINUTE;

    it("a 9 min 59,999 s no sale y a 10 min exactos sí", async () => {
      expect(
        ofType((await read("ejemplo/tienda", () => {}, { now: justBefore })).items, "parada"),
      ).toEqual([]);
      expect(
        ofType((await read("ejemplo/tienda", () => {}, { now: exactly })).items, "parada"),
      ).toHaveLength(1);
    });

    it("con solo el fin de la ejecución, cuenta desde ahí", async () => {
      const change = (data: RepoData) => {
        data.comments = data.comments.filter((item) => item.issue !== 24);
      };
      const before = await read("ejemplo/tienda", change, { now: Date.parse(both) + 9 * MINUTE });
      expect(ofType(before.items, "parada")).toEqual([]);
      const after = await read("ejemplo/tienda", change, { now: Date.parse(both) + 11 * MINUTE });
      expect(ofType(after.items, "parada")[0]).toMatchObject({
        since: both,
        note: "Relanza el orquestador",
      });
    });

    it("con solo el comentario de la App, cuenta desde ahí", async () => {
      const change = (data: RepoData) => {
        data.runs = [];
      };
      // El comentario de la App en #24 es de las 09:00:00.
      const comment = Date.parse("2026-12-30T09:00:00Z");
      const before = await read("ejemplo/tienda", change, { now: comment + 9 * MINUTE });
      expect(ofType(before.items, "parada")).toEqual([]);
      const after = await read("ejemplo/tienda", change, { now: comment + 11 * MINUTE });
      expect(ofType(after.items, "parada")[0]).toMatchObject({
        since: "2026-12-30T09:00:00Z",
        note: "Relanza el orquestador",
      });
    });

    it("sin ninguna de las dos, cuenta desde la creación del issue y la nota dice «desde aproximado»", async () => {
      const change = (data: RepoData) => {
        data.runs = [];
        data.comments = data.comments.filter((item) => item.issue !== 24);
      };
      const created = Date.parse("2026-12-20T09:05:00Z");
      const before = await read("ejemplo/tienda", change, { now: created + 9 * MINUTE });
      expect(ofType(before.items, "parada")).toEqual([]);
      const after = await read("ejemplo/tienda", change, { now: created + 11 * MINUTE });
      expect(ofType(after.items, "parada")[0]).toMatchObject({
        since: "2026-12-20T09:05:00Z",
        note: "Relanza el orquestador · desde aproximado",
      });
    });

    it("lo que ocurre en el futuro (un reloj atrasado) no cuenta como espera", async () => {
      const { items } = await read("ejemplo/tienda", () => {}, { now: Date.parse(both) - MINUTE });
      expect(ofType(items, "parada")).toEqual([]);
    });
  });

  it("El director pregunta: el último commit de siguiente.md y la orden", async () => {
    const { items } = await read("ejemplo/tienda");
    expect(ofType(items, "director")).toEqual([
      {
        type: "director",
        label: "El director pregunta",
        repo: "ejemplo/tienda",
        what: "¿Cobramos también por transferencia en este hito?",
        reference: "siguiente.md",
        shortReference: "Director",
        url: "https://github.com/ejemplo/tienda/blob/director/docs/director/siguiente.md",
        since: "2026-12-30T10:00:00Z",
        command: "claude --continue",
        note: "En la carpeta del proyecto",
      },
    ]);
  });

  it("El director pregunta: con la carpeta de la lista, cd con la ruta como un único argumento", async () => {
    const { items } = await read("ejemplo/tienda", () => {}, {
      folder: "/home/p/mi proyecto's $x",
    });
    expect(ofType(items, "director")[0]).toMatchObject({
      command: `cd '/home/p/mi proyecto'\\''s $x' && claude --continue`,
      note: "Contesta en la sesión del director",
    });
  });

  it("El director pregunta: sin la línea, sin siguiente.md o sin rama director, no aparece", async () => {
    expect(ofType((await read("ejemplo/agenda")).items, "director")).toEqual([]);
    expect(ofType((await read("ejemplo/recetas")).items, "director")).toEqual([]);
    const without = await read("ejemplo/tienda", (data) => {
      data.director = { present: true, next: null, tracking: null };
    });
    expect(ofType(without.items, "director")).toEqual([]);
  });

  it("El director pregunta: una línea sin pregunta, o sin fecha de commit, se avisa y no genera nada", async () => {
    const empty = await read("ejemplo/tienda", (data) => {
      must(data.director.next).text = "# Siguiente\n\n- **Esperando a Pedro:**\n";
    });
    expect(ofType(empty.items, "director")).toEqual([]);
    expect(empty.notices[0]).toMatchObject({ code: "formato-no-reconocido" });
    const undated = await read("ejemplo/tienda", (data) => {
      must(data.director.next).changedAt = null;
    });
    expect(ofType(undated.items, "director")).toEqual([]);
    expect(undated.notices[0]?.details.join(" ")).toMatch(/cuándo cambió/);
  });

  it("Otro: la fila «esperando a Pedro» que no es ninguna de las de arriba", async () => {
    const { items } = await read("ejemplo/tienda");
    expect(ofType(items, "otro")).toEqual([
      {
        type: "otro",
        label: "Otro",
        repo: "ejemplo/tienda",
        what: "Te espera T-05 · Devoluciones",
        reference: "T-05 · seguimiento #20",
        shortReference: "T-05",
        url: "https://github.com/ejemplo/tienda/issues/20",
        // El último comentario de la App con la marca de T-05.
        since: "2026-12-30T06:00:00Z",
        command: null,
        note: "pruébala en tu PC y comenta",
      },
    ]);
  });

  it("Otro: la fila de T-03 es el Escalado y no sale dos veces; sin el escalado, sí sale", async () => {
    const { items } = await read("ejemplo/tienda");
    expect(items.filter((item) => item.reference.startsWith("T-03"))).toHaveLength(1);
    const without = await read("ejemplo/tienda", (data) => {
      must(data.issues.find((item) => item.number === 23)).labels = ["tipo:tarea"];
    });
    // De más a menos tiempo: T-05 (06:00:00) y T-03 (07:30:00, el último comentario de la App suyo).
    expect(ofType(without.items, "otro").map((item) => [item.shortReference, item.since])).toEqual([
      ["T-05", "2026-12-30T06:00:00Z"],
      ["T-03", "2026-12-30T07:30:00Z"],
    ]);
  });

  it("Otro: sin comentario de la App de esa tarea, desde la actualización del seguimiento", async () => {
    const { items } = await read("ejemplo/tienda", (data) => {
      data.comments = data.comments.filter((item) => item.issue !== 25);
    });
    expect(ofType(items, "otro")[0]).toMatchObject({
      since: "2026-12-30T09:00:00Z",
      note: "pruébala en tu PC y comenta · desde aproximado",
    });
  });
});

describe("ejemplo/recetas: Cierre listo", () => {
  it("el PR de chore/hN-cierre con todos sus checks terminados, desde que terminó el último", async () => {
    const { items } = await read("ejemplo/recetas");
    expect(items).toEqual([
      {
        type: "cierre",
        label: "Cierre listo",
        repo: "ejemplo/recetas",
        what: "Revisa el informe del hito 1 y apruébalo",
        reference: "PR #9",
        shortReference: "PR #9",
        url: "https://github.com/ejemplo/recetas/pull/9",
        since: "2026-12-30T11:20:00Z",
        command: "gh pr view 9 -R ejemplo/recetas --web",
        note: "Marca el informe; después, `/menairos:cerrar-hito 1 --aprobar`",
      },
    ]);
  });

  it("un check sin terminar, sin checks, o un PR de un User, no aparece", async () => {
    const running = await read("ejemplo/recetas", (data) => {
      must(data.checks[9]?.[0]).status = "in_progress";
    });
    expect(running.items).toEqual([]);
    const none = await read("ejemplo/recetas", (data) => {
      data.checks[9] = [];
    });
    expect(none.items).toEqual([]);
    const user = await read("ejemplo/recetas", (data) => {
      must(data.pulls.find((item) => item.number === 9)).author = { login: "x", type: "User" };
    });
    expect(user.items).toEqual([]);
  });

  it("un check terminado en rojo también está terminado", async () => {
    const { items } = await read("ejemplo/recetas", (data) => {
      must(data.checks[9]?.[2]).conclusion = "failure";
    });
    expect(items).toHaveLength(1);
  });
});

describe("ejemplo/agenda: Prueba del director", () => {
  it("la tarea abierta con todas las demás hechas, desde la última fusión de sus PR", async () => {
    const { items } = await read("ejemplo/agenda");
    expect(items).toEqual([
      {
        type: "prueba",
        label: "Prueba del director",
        repo: "ejemplo/agenda",
        what: "Prueba el hito 1 y cierra la tarea si está bien",
        reference: "T-04 · #5",
        shortReference: "T-04",
        url: "https://github.com/ejemplo/agenda/issues/5",
        // Los PR #6, #7 y #8 se fusionaron el 25, el 27 y el 29 de diciembre.
        since: "2026-12-29T16:00:00Z",
        command: "gh issue close 5 -R ejemplo/agenda",
        note: "Cuando la hayas probado",
      },
    ]);
  });

  it("sin ningún PR fusionado, desde la actualización del seguimiento y lo dice la nota", async () => {
    const { items } = await read("ejemplo/agenda", (data) => {
      data.pulls = [];
    });
    expect(items[0]).toMatchObject({
      type: "prueba",
      since: "2026-12-29T16:05:00Z",
      note: "Cuando la hayas probado · desde aproximado",
    });
  });

  it("los PR de un User, aunque cierren la tarea, no cuentan", async () => {
    const { items } = await read("ejemplo/agenda", (data) => {
      for (const item of data.pulls) {
        item.author = { login: "x", type: "User" };
      }
    });
    expect(items[0]).toMatchObject({ since: "2026-12-29T16:05:00Z" });
  });

  it("con otra tarea sin hacer, con el issue cerrado o en otro milestone, no aparece", async () => {
    const pending = await read("ejemplo/agenda", (data) => {
      must(data.issues.find((item) => item.number === 1)).body = must(
        data.issues.find((item) => item.number === 1),
      ).body.replace("| T-03 · #4 | hecha |", "| T-03 · #4 | en revisión |");
    });
    expect(pending.items).toEqual([]);
    const closed = await read("ejemplo/agenda", (data) => {
      must(data.issues.find((item) => item.number === 5)).open = false;
    });
    expect(closed.items).toEqual([]);
    const elsewhere = await read("ejemplo/agenda", (data) => {
      must(data.issues.find((item) => item.number === 5)).milestone = { number: 9, title: "Otro" };
    });
    expect(elsewhere.items).toEqual([]);
  });
});

describe("Parada de una tarea pendiente", () => {
  it("clima: la corrección con T-04 lista, sin pausa, nada en curso y sin ejecución viva", async () => {
    const { items, notices } = await read("ejemplo/clima");
    expect(items).toEqual([
      {
        type: "parada",
        label: "Parada",
        repo: "ejemplo/clima",
        what: "T-04 puede empezar y nada la ha arrancado",
        reference: "T-04 · #11",
        shortReference: "T-04",
        url: "https://github.com/ejemplo/clima/issues/11",
        // El fin de la última ejecución (09:31:00) es posterior al comentario de la App en el
        // seguimiento (09:30:00).
        since: "2026-12-30T09:31:00Z",
        command: "gh workflow run orquestador.yml -R ejemplo/clima",
        note: "Relanza el orquestador",
      },
    ]);
    expect(notices).toEqual([]);
  });

  it("solo cuentan las filas de la corrección: las del hito 1, ya hecho, no son del hito en curso", async () => {
    const { items } = await read("ejemplo/clima");
    expect(items.map((item) => item.shortReference)).toEqual(["T-04"]);
  });

  it("con la pausa en 1 no sale, y sin aviso", async () => {
    const { items, notices } = await read("ejemplo/clima", (data) => {
      data.pause = "on";
    });
    expect(items).toEqual([]);
    expect(notices).toEqual([]);
  });

  it("con la pausa ilegible no sale la de una tarea pendiente y el proyecto lleva el aviso", async () => {
    const { items, notices } = await read("ejemplo/clima", (data) => {
      data.pause = "unreadable";
    });
    expect(items).toEqual([]);
    expect(notices).toEqual([
      {
        code: "pausa-ilegible",
        title: "No se pudo leer la pausa",
        details: ["No se muestran las paradas de tareas pendientes de este proyecto."],
      },
    ]);
  });

  it("notas (pausa ilegible de verdad): sale la de la tarea en curso y no la pendiente", async () => {
    const { items, notices } = await read("ejemplo/notas");
    expect(notices.map((notice) => notice.title)).toEqual(["No se pudo leer la pausa"]);
    expect(items.map((item) => [item.type, item.reference])).toEqual([["parada", "T-02 · #3"]]);
    // El fin de la ejecución cancelada (08:10:00) es posterior al comentario de la App (08:00:00).
    expect(items[0]?.since).toBe("2026-12-30T08:10:00Z");
  });

  it("con algo en curso, en revisión o con una ejecución viva, tampoco", async () => {
    for (const row of ["en curso", "en revisión"]) {
      const { items } = await read("ejemplo/clima", (data) => {
        const tracking = must(data.issues.find((item) => item.number === 1));
        tracking.body = tracking.body.replace(
          "| T-05 · #12 | pendiente |",
          `| T-05 · #12 | ${row} |`,
        );
      });
      expect(items, row).toEqual([]);
    }
    const live = await read("ejemplo/clima", (data) => {
      must(data.runs).push({ status: "in_progress", updatedAt: "2026-12-30T11:00:00Z" });
    });
    expect(live.items).toEqual([]);
    const inProgress = await read("ejemplo/clima", (data) => {
      must(data.issues.find((item) => item.number === 12)).labels = ["en-curso"];
    });
    expect(ofType(inProgress.items, "parada").map((item) => item.shortReference)).toEqual(["T-05"]);
  });

  it("una tarea pendiente cuyo paso no es «lista» (sin sus dependencias) no sale", async () => {
    const { items } = await read("ejemplo/clima", (data) => {
      const tracking = must(data.issues.find((item) => item.number === 1));
      tracking.body = tracking.body.replace(
        "| T-04 · #11 | pendiente | lista |",
        "| T-04 · #11 | pendiente | espera a T-01 |",
      );
    });
    expect(items).toEqual([]);
  });

  it("con varias listas es una sola parada del proyecto, con las que faltan en el texto", async () => {
    const { items } = await read("ejemplo/clima", (data) => {
      const tracking = must(data.issues.find((item) => item.number === 1));
      tracking.body = tracking.body.replace("espera a T-04", "lista");
    });
    expect(items).toHaveLength(1);
    expect(items[0]?.what).toBe("T-04 puede empezar y nada la ha arrancado (y 1 más)");
  });

  it("10 minutos: a 9 min 59,999 s no sale y a 10 min exactos sí", async () => {
    const since = Date.parse("2026-12-30T09:31:00Z");
    expect((await read("ejemplo/clima", () => {}, { now: since + 10 * MINUTE - 1 })).items).toEqual(
      [],
    );
    expect(
      (await read("ejemplo/clima", () => {}, { now: since + 10 * MINUTE })).items,
    ).toHaveLength(1);
  });

  it("con solo una de las dos fechas o ninguna, igual que la tarea en curso", async () => {
    const onlyRun = (data: RepoData) => {
      data.comments = [];
    };
    const run = Date.parse("2026-12-30T09:31:00Z");
    expect((await read("ejemplo/clima", onlyRun, { now: run + 9 * MINUTE })).items).toEqual([]);
    expect((await read("ejemplo/clima", onlyRun, { now: run + 11 * MINUTE })).items[0]?.since).toBe(
      "2026-12-30T09:31:00Z",
    );
    const onlyComment = (data: RepoData) => {
      data.runs = [];
    };
    const comment = Date.parse("2026-12-30T09:30:00Z");
    expect((await read("ejemplo/clima", onlyComment, { now: comment + 9 * MINUTE })).items).toEqual(
      [],
    );
    expect(
      (await read("ejemplo/clima", onlyComment, { now: comment + 11 * MINUTE })).items[0]?.since,
    ).toBe("2026-12-30T09:30:00Z");
    const none = (data: RepoData) => {
      data.runs = [];
      data.comments = [];
    };
    const created = Date.parse("2026-12-10T09:00:00Z");
    expect((await read("ejemplo/clima", none, { now: created + 9 * MINUTE })).items).toEqual([]);
    expect(
      (await read("ejemplo/clima", none, { now: created + 11 * MINUTE })).items[0],
    ).toMatchObject({
      since: "2026-12-10T09:00:00Z",
      note: "Relanza el orquestador · desde aproximado",
    });
  });
});

describe("lo que no es de la App no cuenta", () => {
  it("un comentario de un User con la marca de la App no mueve ninguna fecha", async () => {
    // El comentario de las 11:55 en #24 es de un User; si contara, la parada tendría 5 minutos.
    const { items } = await read("ejemplo/tienda");
    expect(ofType(items, "parada")).toHaveLength(1);
    const counted = await read("ejemplo/tienda", (data) => {
      const decoy = must(data.comments.find((item) => item.createdAt === "2026-12-30T11:55:00Z"));
      decoy.author = { login: "menairos-agente[bot]", type: "Bot" };
    });
    expect(ofType(counted.items, "parada")).toEqual([]);
  });

  it("un issue de la App que se hace pasar por User, o al revés, se distingue por login y tipo", async () => {
    const { items } = await read("ejemplo/tienda", (data) => {
      must(data.issues.find((item) => item.number === 23)).author = {
        login: "menairos-agente[bot]",
        type: "User",
      };
    });
    expect(ofType(items, "escalado")).toEqual([]);
  });
});

describe("lo que no es de la App ni del dueño no cuenta, aunque lleve las marcas de Menairos", () => {
  const stranger = { login: "ejemplo-persona", type: "User" };

  it("el dueño cuenta con cualquier capitalización de su login; con otro tipo, no", async () => {
    const upper = await read("ejemplo/tienda", (data) => {
      must(data.issues.find((item) => item.number === 23)).author = {
        login: "EJEMPLO",
        type: "User",
      };
    });
    expect(ofType(upper.items, "escalado")).toHaveLength(1);
    const bot = await read("ejemplo/tienda", (data) => {
      must(data.issues.find((item) => item.number === 23)).author = {
        login: "ejemplo",
        type: "Bot",
      };
    });
    expect(ofType(bot.items, "escalado")).toEqual([]);
  });

  it("el dueño de otro repo no es el dueño de este", async () => {
    // El «dueño» de un repo es lo que va antes de la barra: `otro/tienda` no cree a `ejemplo`.
    const data = await loadRecorded("ejemplo/tienda");
    const { items, project } = interpretRepo({
      repo: "otro/tienda",
      folder: null,
      data,
      now: NOW,
    });
    expect(ofType(items, "escalado")).toEqual([]);
    // Sin el milestone del dueño, el hito 2 (activo por su seguimiento) no tiene hito en curso.
    expect(project.milestone).toBeNull();
  });

  it("un milestone de otro usuario, con título y marca buenos, no publica un hito ni una corrección", async () => {
    const { project, notices } = await read("ejemplo/clima", (data) => {
      for (const milestone of data.milestones) {
        milestone.creator = { ...stranger };
      }
    });
    expect(project.milestone).toBeNull();
    expect(notices.map((notice) => notice.code)).toEqual(["formato-no-reconocido"]);
  });

  it("una tarea de otro usuario, abierta y con su marca, no activa ningún hito", async () => {
    const { project } = await read("ejemplo/blog", (data) => {
      must(data.milestones.find((item) => item.number === 2)).open = true;
      data.issues.push(taskIssue(95, "T-09 · Ajena", 2, "ejemplo-persona", 2));
    });
    expect(project.milestone).toBeNull();
  });

  it("el issue de seguimiento, un PR y una release de otro usuario no cuentan", async () => {
    const tracking = await read("ejemplo/tienda", (data) => {
      must(data.issues.find((item) => item.number === 20)).author = { ...stranger };
    });
    expect(tracking.project.tasks).toEqual([]);
    const pull = await read("ejemplo/tienda", (data) => {
      must(data.pulls.find((item) => item.number === 28)).author = { ...stranger };
    });
    expect(ofType(pull.items, "retenido")).toEqual([]);
    const release = await read("ejemplo/tienda", (data) => {
      for (const item of data.releases) {
        item.author = { ...stranger };
      }
    });
    expect(release.project.closed).toEqual([]);
  });
});

describe("formato de Menairos que no se reconoce", () => {
  it("fotos: el aviso con lo que falló, y ningún elemento", async () => {
    const { items, notices } = await read("ejemplo/fotos");
    expect(items).toEqual([]);
    expect(notices).toHaveLength(1);
    expect(notices[0]).toMatchObject({
      code: "formato-no-reconocido",
      title: "Formato de Menairos no reconocido",
    });
    const details = notices[0]?.details.join("\n") ?? "";
    expect(details).toMatch(/#2.*<!-- menairos:tarea=T-01 hito=1 -->/);
    expect(details).toMatch(/T-02 tiene el estado «atascada»/);
    expect(details).toMatch(/T-NN · #N|no tiene 5 columnas/);
  });

  it("una tabla con una fila mala no genera ni Otro, ni Prueba, ni Parada de pendientes", async () => {
    const { items } = await read("ejemplo/tienda", (data) => {
      const tracking = must(data.issues.find((item) => item.number === 20));
      tracking.body = tracking.body.replace("| hecha |", "| terminada |");
      for (const comment of data.comments) {
        comment.author = { login: "x", type: "User" };
      }
    });
    expect(ofType(items, "otro")).toEqual([]);
  });

  it("un issue de la App cuyo cuerpo es solo la marca de tarea se lee: no es una marca de comentario mala", async () => {
    const { items, notices } = await read("ejemplo/tienda", (data) => {
      const issue = must(data.issues.find((item) => item.number === 23));
      issue.body = must(issue.body.trimEnd().split("\n").at(-1));
    });
    expect(notices).toEqual([]);
    expect(ofType(items, "escalado").map((item) => item.reference)).toEqual(["T-03 · #23"]);
  });

  it("un issue de la App con la marca mal puesta no genera elementos, aunque lleve necesita-pedro", async () => {
    const { items, notices } = await read("ejemplo/tienda", (data) => {
      const issue = must(data.issues.find((item) => item.number === 23));
      issue.body = issue.body.replace(" huella=3c3c3c3c3c3c3c3c", "");
    });
    expect(ofType(items, "escalado")).toEqual([]);
    expect(notices[0]?.details.join(" ")).toMatch(/#23/);
  });

  it("un comentario de la App con la marca mal puesta se avisa; el de un User, no", async () => {
    const app = await read("ejemplo/tienda", (data) => {
      const comment = must(data.comments.find((item) => item.issue === 25));
      comment.body = comment.body.replace("tipo=sesion", "tipo=rara");
    });
    expect(app.notices[0]?.details.join(" ")).toMatch(/Comentario de #25/);
    const user = await read("ejemplo/tienda", (data) => {
      const comment = must(data.comments.find((item) => item.issue === 25));
      comment.body = comment.body.replace("tipo=sesion", "tipo=rara");
      comment.author = { login: "x", type: "User" };
    });
    expect(user.notices).toEqual([]);
  });

  it("un milestone con la marca de Menairos y un título que no es de 3.2.1 se avisa", async () => {
    const { notices } = await read("ejemplo/tienda", (data) => {
      const milestone = must(data.milestones.find((item) => item.number === 2));
      milestone.title = "Sprint 2";
      milestone.description = "x\n<!-- menairos:publicado hito=2 huella=2b3c4d5e6f708192 -->";
    });
    expect(notices[0]?.details.join(" ")).toMatch(/Milestone «Sprint 2»/);
  });

  it("un hito activo sin su milestone del dueño se avisa y no hay hito en curso", async () => {
    const { notices, project } = await read("ejemplo/tienda", (data) => {
      must(data.milestones.find((item) => item.number === 2)).title = "Sprint 2";
    });
    expect(notices[0]?.details.join(" ")).toMatch(/Hito 2: no se encuentra su milestone/);
    expect(project.milestone).toBeNull();
    expect(project.tasks).toEqual([]);
  });

  it("una corrección con la marca de otro hito, o con la marca mal puesta, se avisa y no se publica", async () => {
    const otherHito = await read("ejemplo/clima", (data) => {
      must(data.milestones.find((item) => item.number === 2)).description =
        "x\n<!-- menairos:publicado hito=3 huella=6f708192a3b4c5d6 -->";
    });
    expect(otherHito.notices[0]?.details.join(" ")).toMatch(/Hito 1\.1 — Corrección.*\(3\)/);
    expect(otherHito.project.milestone).toEqual({
      number: 1,
      title: "Pronóstico",
      correction: false,
    });
    const badMark = await read("ejemplo/clima", (data) => {
      must(data.milestones.find((item) => item.number === 2)).description =
        "x\n<!-- menairos:publicado hito=1 -->";
    });
    expect(badMark.notices[0]?.details.join(" ")).toMatch(/la marca «<!-- menairos:publicado/);
    expect(badMark.project.milestone).toEqual({
      number: 1,
      title: "Pronóstico",
      correction: false,
    });
  });

  it("muestra hasta ocho cosas y dice cuántas más hay", async () => {
    const { notices } = await read("ejemplo/tienda", (data) => {
      for (let n = 100; n < 112; n += 1) {
        data.issues.push({
          number: n,
          title: `T-${n} · rota`,
          open: true,
          author: { login: "menairos-agente[bot]", type: "Bot" },
          labels: [],
          milestone: null,
          body: "<!-- menairos:tarea=T-1 -->",
          createdAt: "2026-12-30T08:00:00Z",
          updatedAt: "2026-12-30T08:00:00Z",
          isPull: false,
        });
      }
    });
    const details = notices[0]?.details ?? [];
    expect(details).toHaveLength(9);
    expect(details.at(-1)).toBe("Y 4 más.");
  });

  it("los repos sin nada raro no llevan aviso", async () => {
    for (const repo of [
      "ejemplo/tienda",
      "ejemplo/recetas",
      "ejemplo/agenda",
      "ejemplo/clima",
      "ejemplo/blog",
    ]) {
      expect((await read(repo)).notices, repo).toEqual([]);
    }
  });
});

describe("sin hito en curso", () => {
  it("blog: ni elementos ni avisos, y no se leyeron ejecuciones ni pausa", async () => {
    const data = await loadRecorded("ejemplo/blog");
    expect(data.runs).toBeNull();
    expect(data.pause).toBeNull();
    const { items, notices } = interpretRepo({
      repo: "ejemplo/blog",
      folder: null,
      data,
      now: NOW,
    });
    expect({ items, notices }).toEqual({ items: [], notices: [] });
  });

  it("una corrección va después de su hito: con el hito 1 abierto, manda el 1 y no sus filas pendientes", async () => {
    const { items } = await read("ejemplo/clima", (data) => {
      must(data.milestones.find((item) => item.number === 1)).open = true;
    });
    // Las tareas de la corrección (T-04, T-05) no son del hito 1: no hay nada parado en él.
    expect(items).toEqual([]);
  });

  it("un milestone abierto de otro usuario, aunque sea «Hito 0», no es un hito en curso", async () => {
    const { items, project } = await read("ejemplo/clima", (data) => {
      data.milestones.push({
        number: 3,
        title: "Hito 0 — Ajeno",
        open: true,
        description: "Sin marca",
        creator: { login: "ejemplo-persona", type: "User" },
      });
      data.issues.push(taskIssue(40, "T-01 · Ajena", 0, "ejemplo-persona", 3));
    });
    expect(items.map((item) => item.shortReference)).toEqual(["T-04"]);
    expect(project.milestone).toEqual({ number: 1, title: "Corrección", correction: true });
  });
});

describe("H-03: lo que publica el dueño, con la forma real de Menairos 3.2.1", () => {
  it("tienda: el hito 2 en curso con sus tareas y sus cuentas, y el escalado de un issue de tarea del dueño", async () => {
    const { items, project } = await read("ejemplo/tienda");
    expect(project.milestone).toEqual({ number: 2, title: "Pagos", correction: false });
    expect(project.tasks.map((task) => [task.id, task.state])).toEqual([
      ["T-01", "hecha"],
      ["T-02", "en revisión"],
      ["T-03", "esperando a Pedro"],
      ["T-04", "en curso"],
      ["T-05", "esperando a Pedro"],
      ["T-06", "pendiente"],
    ]);
    expect(project.sessions).toEqual({ spent: 6, limit: 20 });
    expect(ofType(items, "escalado").map((item) => item.reference)).toEqual(["T-03 · #23"]);
  });

  it("agenda: la «Prueba del director», de un issue de tarea del dueño", async () => {
    const { items } = await read("ejemplo/agenda");
    expect(items.map((item) => [item.type, item.reference])).toEqual([["prueba", "T-04 · #5"]]);
  });

  it("un escalado con necesita-pedro en un issue de tarea del dueño, y la misma marca de otra persona, no", async () => {
    const owner = await read("ejemplo/tienda", (data) => {
      must(data.issues.find((item) => item.number === 23)).author = { ...OWNER };
    });
    expect(ofType(owner.items, "escalado").map((item) => item.reference)).toEqual(["T-03 · #23"]);
    const other = await read("ejemplo/tienda", (data) => {
      must(data.issues.find((item) => item.number === 23)).author = {
        login: "ejemplo-persona",
        type: "User",
      };
    });
    expect(ofType(other.items, "escalado")).toEqual([]);
  });

  it("una fila «esperando a Pedro» de un hito activo que no es el hito en curso sale como Otro", async () => {
    // Hito 1 cerrado y sin tareas abiertas en tienda; se reabre con una tarea y su seguimiento.
    const { items, project } = await read("ejemplo/tienda", (data) => {
      must(data.milestones.find((item) => item.number === 1)).open = true;
      data.issues.push(
        taskIssue(60, "T-09 · Una tarea antigua", 1, "ejemplo", 1),
        trackingIssue(
          61,
          1,
          [["T-09", 60, "esperando a Pedro", "te toca elegir el color"]],
          true,
          1,
        ),
      );
    });
    // El hito en curso sigue siendo el activo de menor número: ahora, el 1.
    expect(project.milestone).toEqual({ number: 1, title: "Catálogo", correction: false });
    const others = ofType(items, "otro").map((item) => [item.reference, item.note]);
    expect(others).toContainEqual([
      "T-09 · seguimiento #61",
      "te toca elegir el color · desde aproximado",
    ]);
    // Y lo del hito 2, que ya no es el en curso, sigue saliendo: la tabla del 2 es de un hito activo.
    expect(others).toContainEqual(["T-05 · seguimiento #20", expect.any(String)]);
  });
});

describe("el hito en curso y los hitos activos", () => {
  const state = (view: { milestone: unknown }) => view.milestone;

  it("es el activo de menor número, aunque haya otros hitos activos", async () => {
    const { project } = await read("ejemplo/tienda", (data) => {
      data.milestones.push({
        number: 7,
        title: "Hito 5 — Más tarde",
        open: true,
        description: "",
        creator: { ...OWNER },
      });
      data.issues.push(taskIssue(70, "T-01 · Más tarde", 5, "ejemplo", 7));
    });
    expect(state(project)).toEqual({ number: 2, title: "Pagos", correction: false });
  });

  it("si el de menor número no es activo, manda el siguiente", async () => {
    // Tienda, con el hito 2 terminado: sus tareas cerradas y su tabla entera hecha, y el hito 5 abierto.
    const { project } = await read("ejemplo/tienda", (data) => {
      for (const item of data.issues) {
        if (item.milestone?.number === 2 && !item.isPull) {
          item.open = false;
          item.body = item.body.replace(
            /\| (pendiente|en curso|en revisión|esperando a Pedro|local pendiente) \|/g,
            "| hecha |",
          );
        }
      }
      data.milestones.push({
        number: 7,
        title: "Hito 5 — Más tarde",
        open: true,
        description: "",
        creator: { ...OWNER },
      });
      data.issues.push(taskIssue(70, "T-01 · Más tarde", 5, "ejemplo", 7));
    });
    expect(state(project)).toEqual({ number: 5, title: "Más tarde", correction: false });
  });

  it("con el hito N cerrado y su corrección publicada, la corrección; sin publicar, el propio hito N", async () => {
    const published = await read("ejemplo/clima");
    expect(state(published.project)).toEqual({ number: 1, title: "Corrección", correction: true });
    const unpublished = await read("ejemplo/clima", (data) => {
      must(data.milestones.find((item) => item.number === 2)).description = "Sin marca";
    });
    expect(state(unpublished.project)).toEqual({
      number: 1,
      title: "Pronóstico",
      correction: false,
    });
    expect(unpublished.project.tasks.map((task) => task.id)).toEqual(["T-01", "T-02", "T-03"]);
  });

  it("con el hito 1 cerrado y la corrección publicada, un hito 2 activo no la desplaza", async () => {
    const { project } = await read("ejemplo/clima", (data) => {
      data.milestones.push({
        number: 3,
        title: "Hito 2 — Siguiente",
        open: true,
        description: "",
        creator: { ...OWNER },
      });
      data.issues.push(taskIssue(80, "T-01 · Siguiente", 2, "ejemplo", 3));
    });
    expect(state(project)).toEqual({ number: 1, title: "Corrección", correction: true });
  });

  it("un hito es activo por su seguimiento abierto, o cerrado con una fila sin hacer, o por una tarea abierta", async () => {
    // Clima: el seguimiento está cerrado y tiene filas sin hacer (T-04, T-05): el hito 1 es activo.
    expect((await read("ejemplo/clima")).project.milestone?.number).toBe(1);
    // Con todas las filas hechas y sus issues cerrados, ya no lo es.
    const done = await read("ejemplo/clima", (data) => {
      for (const item of data.issues) {
        item.open = false;
        item.body = item.body.replace(/\| pendiente \|/g, "| hecha |");
      }
    });
    expect(done.project.milestone).toBeNull();
    // Solo con una tarea abierta (sin seguimiento): activo, aunque no haya tabla.
    const byTask = await read("ejemplo/blog", (data) => {
      data.issues.push(taskIssue(90, "T-03 · Otra", 2, "ejemplo", 2));
      must(data.milestones.find((item) => item.number === 2)).open = true;
    });
    expect(byTask.project.milestone).toEqual({
      number: 2,
      title: "Comentarios",
      correction: false,
    });
    expect(byTask.project.tasks).toEqual([]);
  });
});

describe("el orden de la lista", () => {
  it("de lo que más espera a lo que menos, y a igual hora por el orden de la tabla", async () => {
    const { items } = await read("ejemplo/tienda", (data) => {
      // Escalado y PR retenido a la misma hora: va antes el Escalado (el orden de la tabla).
      data.events = [{ issue: 23, label: "necesita-pedro", at: "2026-12-30T08:40:00Z" }];
    });
    const order = items.map((item) => item.type);
    expect(order.indexOf("escalado")).toBeLessThan(order.indexOf("retenido"));
    const times = items.map((item) => Date.parse(item.since));
    expect(times).toEqual([...times].sort((a, b) => a - b));
  });

  it("las fechas de hoy se pueden escribir con la hora de otro huso", () => {
    expect(iso(NOW)).toBe("2026-12-30T12:00:00.000Z");
  });
});
