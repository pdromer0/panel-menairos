// Helpers of the interpreter tests: the read of a recorded repo changed by the test and interpreted with
// the clock of the recordings, and the records a test builds by hand (tasks, tracking issues, pull
// requests). Only tests import this.
import type { TocaItem } from "../../shared/api.ts";
import { type InterpretInput, interpretRepo } from "../interpret.ts";
import type { PullRecord, RepoData } from "../repo-data.ts";
import { loadRecorded, NOW } from "./recorded.ts";

export function must<T>(value: T | undefined | null): T {
  if (value === undefined || value === null) {
    throw new Error("el test esperaba que existiera");
  }
  return value;
}

export async function read(
  repo: string,
  change: (data: RepoData) => void = () => {},
  options: Partial<InterpretInput> = {},
) {
  const data = await loadRecorded(repo);
  change(data);
  return interpretRepo({ repo, folder: null, data, now: NOW, ...options });
}

export const ofType = (items: TocaItem[], type: TocaItem["type"]) =>
  items.filter((item) => item.type === type);

/** The owner of the recorded repos (`ejemplo/…`): who publishes the tasks and the milestones. */
export const OWNER: { login: string; type: string } = { login: "ejemplo", type: "User" };
export const APP: { login: string; type: string } = { login: "menairos-agente[bot]", type: "Bot" };

/** The issue of a task, as `menairos spec publicar` leaves it: the owner's, the mark at the end. */
export function taskIssue(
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
export function trackingIssue(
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
    author: { ...APP },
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

/** A pull request as `repo-data` keeps it: of the App, from a branch of the repo itself, merged. */
export function pullRecord(
  repo: string,
  number: number,
  headRef: string,
  overrides: Partial<PullRecord> = {},
): PullRecord {
  return {
    number,
    title: `PR ${number}`,
    open: false,
    author: { ...APP },
    labels: [],
    body: "",
    headRef,
    headRepo: repo,
    headSha: "a".repeat(40),
    mergedAt: "2026-12-29T10:00:00Z",
    createdAt: "2026-12-29T09:00:00Z",
    updatedAt: "2026-12-29T10:00:00Z",
    ...overrides,
  };
}
