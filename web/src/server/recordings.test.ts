// Walks the recorded responses in web/respuestas: every file is valid, every repo of its README
// can be read, and every route the README says is read exists for each repo. The lists of repos
// and files are computed here, not fixed: later tasks extend the set.
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { createGitHub, type GitHubResult } from "./github.ts";
import { readRepo } from "./read-repo.ts";

const folder = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../respuestas");
const run = vi.fn();
const github = createGitHub({ recordings: folder, run });

interface Named {
  name: string;
}
interface Issue {
  number: number;
  state: string;
  title: string;
  body: string | null;
  labels: Named[];
  milestone: { number: number; title: string } | null;
  user: { login: string; type: string };
  pull_request?: unknown;
}
interface Milestone {
  number: number;
  title: string;
  state: string;
  description: string;
  creator: { login: string; type: string };
}
interface Pull {
  state: string;
  user: { login: string; type: string };
  head: { sha: string };
}
interface Content {
  name: string;
  path: string;
  type: string;
}

const APP = "menairos-agente[bot]";

async function readmeRepos(): Promise<string[]> {
  const readme = await readFile(path.join(folder, "README.md"), "utf8");
  return [...readme.matchAll(/^\| `([a-z0-9-]+\/[a-z0-9._-]+)` +\|/gm)].map(
    (match) => match[1] ?? "",
  );
}

/** A route that answers, or answers with an HTTP error: never «no recorded response». */
async function answered(route: string): Promise<GitHubResult<unknown>> {
  const result = await github.getJson("GET", route);
  if (!result.ok) {
    expect(result.failure, route).toMatchObject({ kind: "http" });
  }
  return result;
}

async function json<T>(route: string): Promise<T> {
  const result = await github.getJson("GET", route);
  expect(result, route).toMatchObject({ ok: true });
  return (result as { data: T }).data;
}

describe("juego de respuestas grabadas", () => {
  it("cada .json es JSON válido y ningún nombre de fichero sale de la carpeta", async () => {
    const files = (await readdir(folder, { recursive: true })).filter((file) =>
      file.endsWith(".json"),
    );
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) {
      expect(file.split(path.sep)).not.toContain("..");
      const text = await readFile(path.join(folder, file), "utf8");
      expect(() => JSON.parse(text), file).not.toThrow();
    }
  });

  it("cada repo del README se lee, salvo el que da 404", async () => {
    const repos = await readmeRepos();
    expect(repos).toContain("ejemplo/borrado");
    for (const repo of repos) {
      const outcome = await readRepo(github, repo);
      if (repo === "ejemplo/borrado") {
        expect(outcome).toMatchObject({ ok: false, error: { error: "repo-no-encontrado" } });
      } else {
        expect(outcome, repo).toMatchObject({ ok: true });
      }
    }
    expect(run).not.toHaveBeenCalled();
  });

  it("cada repo tiene las rutas que el README dice que se leen", async () => {
    const repos = (await readmeRepos()).filter((repo) => repo !== "ejemplo/borrado");
    for (const repo of repos) {
      const base = `repos/${repo}`;
      const milestones = await json<Milestone[]>(`${base}/milestones?state=all&per_page=100`);
      const issues = await json<Issue[]>(`${base}/issues?state=all&per_page=100`);
      const pulls = await json<Pull[]>(`${base}/pulls?state=all&per_page=100`);
      await json(`${base}/issues/comments?per_page=100`);
      await json(`${base}/releases?per_page=100`);

      if (milestones.some((milestone) => milestone.state === "open")) {
        await json(`${base}/actions/runs?per_page=100`);
        await answered(`${base}/actions/variables/MENAIROS_PAUSA`);
      }
      const waiting = issues.some(
        (issue) =>
          issue.state === "open" && issue.labels.some((label) => label.name === "necesita-pedro"),
      );
      if (waiting) {
        await json(`${base}/issues/events?per_page=100`);
      }
      for (const pull of pulls) {
        if (pull.state === "open" && pull.user.login === APP && pull.user.type === "Bot") {
          await json(`${base}/commits/${pull.head.sha}/check-runs?per_page=100`);
        }
      }

      const director = await answered(`${base}/contents/docs/director?ref=director`);
      if (director.ok) {
        for (const file of director.data as Content[]) {
          const text = await github.getText("GET", `${base}/contents/${file.path}?ref=director`);
          expect(text, `${repo} ${file.path}`).toMatchObject({ ok: true });
        }
        if ((director.data as Content[]).some((file) => file.name === "siguiente.md")) {
          await json(`${base}/commits?sha=director&path=docs%2Fdirector%2Fsiguiente.md&per_page=1`);
        }
      }
      const decisions = await answered(`${base}/contents/docs/decisiones`);
      if (decisions.ok) {
        const adrs = (decisions.data as Content[]).filter((file) =>
          /^\d{4}-.*\.md$/.test(file.name),
        );
        for (const file of adrs) {
          const text = await github.getText("GET", `${base}/contents/${file.path}`);
          expect(text, `${repo} ${file.path}`).toMatchObject({ ok: true });
        }
      }
    }
    expect(run).not.toHaveBeenCalled();
  });

  it("tiene la forma real de Menairos 3.2.1: tareas y milestones del dueño, y solo la corrección con marca", async () => {
    const repos = (await readmeRepos()).filter((repo) => repo !== "ejemplo/borrado");
    let tasksSeen = 0;
    let correctionsSeen = 0;
    for (const repo of repos) {
      const base = `repos/${repo}`;
      const owner = repo.split("/")[0];
      const issues = await json<Issue[]>(`${base}/issues?state=all&per_page=100`);
      const milestones = await json<Milestone[]>(`${base}/milestones?state=all&per_page=100`);
      for (const issue of issues) {
        const lines = (issue.body ?? "").split("\n").filter((line) => line !== "");
        if (issue.pull_request === undefined && lines.at(-1)?.startsWith("<!-- menairos:tarea=")) {
          tasksSeen += 1;
          // Los publica el dueño con `menairos spec publicar`; el señuelo de otra persona es el único que no.
          const decoy = issue.user.login === `${owner}-persona`;
          if (!decoy) {
            expect(issue.user, `${repo} #${issue.number}`).toMatchObject({
              login: owner,
              type: "User",
            });
          }
        }
      }
      for (const milestone of milestones) {
        expect(milestone.creator, `${repo} «${milestone.title}»`).toMatchObject({
          login: owner,
          type: "User",
        });
        const correction = /^Hito \d+\.1 — Corrección$/.test(milestone.title);
        correctionsSeen += correction ? 1 : 0;
        expect(milestone.description.includes("<!-- menairos:publicado"), milestone.title).toBe(
          correction,
        );
      }
    }
    expect(tasksSeen).toBeGreaterThan(0);
    expect(correctionsSeen).toBeGreaterThan(0);
  });

  it("cubre los casos de hito-1.md que se pueden ver sin interpretar", async () => {
    const repos = (await readmeRepos()).filter((repo) => repo !== "ejemplo/borrado");
    let withoutCurrent = 0;
    let withoutDirector = 0;
    let unreadablePause = 0;
    let withAdr = 0;
    let correction = 0;
    for (const repo of repos) {
      const base = `repos/${repo}`;
      const milestones = await json<Milestone[]>(`${base}/milestones?state=all&per_page=100`);
      const issues = await json<Issue[]>(`${base}/issues?state=all&per_page=100`);
      if (!milestones.some((milestone) => milestone.state === "open")) {
        withoutCurrent += 1;
      }
      if (!(await answered(`${base}/contents/docs/director?ref=director`)).ok) {
        withoutDirector += 1;
      }
      const pause = await github.getJson("GET", `${base}/actions/variables/MENAIROS_PAUSA`);
      if (!pause.ok && pause.failure.kind === "http" && pause.failure.status === 403) {
        unreadablePause += 1;
      }
      const decisions = await answered(`${base}/contents/docs/decisiones`);
      if (decisions.ok && (decisions.data as Content[]).some((file) => /^\d{4}-/.test(file.name))) {
        withAdr += 1;
      }
      // A correction: «Hito N.1 — Corrección» open, «Hito N — …» closed, and the tracking issue of
      // hito N closed, with rows of tasks in both milestones.
      const open = milestones.find(
        (milestone) =>
          milestone.state === "open" && /^Hito \d+\.1 — Corrección$/.test(milestone.title),
      );
      const n = open?.title.match(/^Hito (\d+)\.1/)?.[1];
      const closed = milestones.find(
        (milestone) => milestone.state === "closed" && milestone.title.startsWith(`Hito ${n} — `),
      );
      const tracking = issues.find((issue) =>
        issue.body?.startsWith(
          `<!-- menairos:comentario tipo=seguimiento hito=${n} tarea=cierre papel=seguimiento `,
        ),
      );
      if (open && closed && tracking?.state === "closed") {
        const rows = [...(tracking.body ?? "").matchAll(/^\| T-\d+ · #(\d+) \|/gm)].map((row) =>
          Number(row[1]),
        );
        const inMilestone = (number: number) =>
          rows.some(
            (row) => issues.find((issue) => issue.number === row)?.milestone?.number === number,
          );
        const pending = issues.some(
          (issue) => issue.milestone?.number === open.number && issue.state === "open",
        );
        if (inMilestone(open.number) && inMilestone(closed.number) && pending) {
          correction += 1;
        }
      }
    }
    expect(withoutCurrent).toBeGreaterThan(0);
    expect(withoutDirector).toBeGreaterThan(0);
    expect(unreadablePause).toBeGreaterThan(0);
    expect(withAdr).toBeGreaterThan(0);
    expect(correction).toBeGreaterThan(0);
  });
});
