// The repo list (diseno.md, «Datos»): one `owner/repo` per line and, optionally, after spaces, the
// local folder of the project. Empty lines and lines starting with `#` are ignored; a repeated repo
// counts once. It is read again on every read, and never from inside the repository.
import { readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

export interface RepoEntry {
  /** `owner/repo`, as written. */
  repo: string;
  /** The local folder, the rest of the line as written (it may hold spaces), or `null`. */
  folder: string | null;
}

export type RepoListResult =
  | { state: "missing" }
  | { state: "empty" }
  | { state: "ok"; repos: RepoEntry[] }
  | { state: "unreadable"; detail: string };

const OWNER = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/;
const NAME = /^[A-Za-z0-9._-]{1,100}$/;
const LINE = /^(\S+)(?:\s+(.*))?$/;

/** `~/.config/panel-menairos/repos`. */
export function defaultRepoListPath(home: string = os.homedir()): string {
  return path.join(home, ".config", "panel-menairos", "repos");
}

function isRepo(text: string): boolean {
  const parts = text.split("/");
  const [owner, name] = parts;
  return (
    parts.length === 2 &&
    owner !== undefined &&
    OWNER.test(owner) &&
    name !== undefined &&
    NAME.test(name) &&
    name !== "." &&
    name !== ".."
  );
}

function shorten(text: string): string {
  return text.length > 80 ? `${text.slice(0, 80)}…` : text;
}

/** Understands the text of the list. */
export function parseRepoList(text: string): RepoListResult {
  const repos: RepoEntry[] = [];
  const seen = new Set<string>();
  const lines = text.replace(/^﻿/, "").split("\n");
  for (const [index, line] of lines.entries()) {
    const trimmed = line.replace(/\r$/, "").trim();
    if (trimmed === "" || trimmed.startsWith("#")) {
      continue;
    }
    const match = LINE.exec(trimmed);
    const repo = match?.[1];
    if (repo === undefined || !isRepo(repo)) {
      return {
        state: "unreadable",
        detail: `Línea ${index + 1}: «${shorten(trimmed)}» no empieza por dueño/repo.`,
      };
    }
    // GitHub does not tell upper from lower case: the first appearance counts.
    const key = repo.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      const folder = match?.[2]?.trim();
      repos.push({ repo, folder: folder === undefined || folder === "" ? null : folder });
    }
  }
  return repos.length === 0 ? { state: "empty" } : { state: "ok", repos };
}

/** Reads and understands the list file. Never rejects. */
export async function readRepoList(file: string): Promise<RepoListResult> {
  let bytes: Buffer;
  try {
    bytes = await readFile(file);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return { state: "missing" };
    }
    return {
      state: "unreadable",
      detail: `No se puede leer el fichero de la lista (${(error as NodeJS.ErrnoException).code ?? "error"}).`,
    };
  }
  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return { state: "unreadable", detail: "El fichero de la lista no es texto UTF-8." };
  }
  return parseRepoList(text);
}
