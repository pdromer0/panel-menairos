import { type ChildProcess, spawn } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_PORT, PortInUseError, parsePort, startServer } from "./server.ts";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
const main = path.join(root, "web", "src", "server", "main.ts");

/** A port nobody is using now. */
function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address() as net.AddressInfo;
      probe.close(() => resolve(port));
    });
  });
}

function occupy(): Promise<net.Server> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

function get(url: string, host: string): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const request = http.get(url, { headers: { host } }, (response) => {
      let body = "";
      response.setEncoding("utf8");
      response.on("data", (chunk: string) => {
        body += chunk;
      });
      response.on("end", () => resolve({ status: response.statusCode ?? 0, body }));
    });
    request.once("error", reject);
  });
}

describe("PANEL_PUERTO", () => {
  it.each([
    [undefined, DEFAULT_PORT],
    ["", DEFAULT_PORT],
    ["4317", 4317],
    ["1", 1],
    ["65535", 65535],
  ])("%j da el puerto %s", (value, port) => {
    expect(parsePort(value)).toBe(port);
  });

  it.each(["0", "65536", "80a", "04317", "-1", " 4317", "4317.0", "1e3"])("%j no vale", (value) => {
    expect(parsePort(value)).toBeNull();
  });
});

describe("startServer", () => {
  it("escucha solo en 127.0.0.1 y da su dirección", async () => {
    const port = await freePort();
    const running = await startServer(() => new Response("hola"), port);
    try {
      expect(running.address).toMatchObject({ address: "127.0.0.1", family: "IPv4", port });
      expect(running.url).toBe(`http://127.0.0.1:${port}/`);
      expect(await get(running.url, `127.0.0.1:${port}`)).toEqual({ status: 200, body: "hola" });
    } finally {
      await running.close();
    }
  });

  it("con el puerto ocupado falla con PortInUseError, sin elegir otro", async () => {
    const busy = await occupy();
    const { port } = busy.address() as net.AddressInfo;
    try {
      const attempt = startServer(() => new Response("hola"), port);
      await expect(attempt).rejects.toThrow(PortInUseError);
      await expect(attempt).rejects.toMatchObject({ port });
    } finally {
      await new Promise((resolve) => busy.close(resolve));
    }
  });
});

describe("main.ts", () => {
  let folder: string;
  let child: ChildProcess | undefined;

  beforeEach(async () => {
    folder = await mkdtemp(path.join(os.tmpdir(), "main-"));
    const list = path.join(folder, "casa", ".config", "panel-menairos");
    await mkdir(list, { recursive: true });
    await writeFile(path.join(list, "repos"), "ejemplo/tienda\nejemplo/borrado\n");
    const recordings = path.join(folder, "respuestas", "repos", "ejemplo");
    await mkdir(recordings, { recursive: true });
    await writeFile(path.join(recordings, "tienda.json"), '{"full_name":"ejemplo/tienda"}');
    await writeFile(path.join(recordings, "borrado.404.json"), '{"message":"Not Found"}');
  });

  afterEach(async () => {
    child?.kill();
    child = undefined;
    await rm(folder, { recursive: true, force: true });
  });

  /** Runs main.ts with Node, without `gh` in the PATH, and the list in a home of its own. */
  function run(env: Record<string, string>) {
    const started = spawn(process.execPath, [main], {
      cwd: folder,
      env: { PATH: "", HOME: path.join(folder, "casa"), ...env },
      stdio: ["ignore", "pipe", "pipe"],
    });
    child = started;
    let stdout = "";
    let stderr = "";
    started.stdout?.setEncoding("utf8").on("data", (chunk: string) => {
      stdout += chunk;
    });
    started.stderr?.setEncoding("utf8").on("data", (chunk: string) => {
      stderr += chunk;
    });
    const exit = new Promise<number | null>((resolve) => started.once("exit", resolve));
    return { exit, stdout: () => stdout, stderr: () => stderr };
  }

  it("arranca en 127.0.0.1, escribe la dirección y responde con las respuestas grabadas", async () => {
    const port = await freePort();
    const started = run({ PANEL_PUERTO: String(port), PANEL_RESPUESTAS: "respuestas" });
    const url = `http://127.0.0.1:${port}/`;
    await expect.poll(started.stdout, { timeout: 10_000 }).toContain(`Panel Menairos en ${url}`);
    const response = await get(`${url}api/resumen`, `localhost:${port}`);
    expect(response.status).toBe(200);
    const summary = JSON.parse(response.body) as { repos: { error: { error: string } | null }[] };
    expect(summary.repos.map((repo) => repo.error?.error ?? null)).toEqual([
      null,
      "repo-no-encontrado",
    ]);
    expect((await get(`${url}api/resumen`, "evil.example")).status).toBe(403);
  });

  it("con el puerto ocupado termina con un mensaje que lo dice", async () => {
    const busy = await occupy();
    const { port } = busy.address() as net.AddressInfo;
    try {
      const started = run({ PANEL_PUERTO: String(port) });
      expect(await started.exit).toBe(1);
      expect(started.stderr()).toContain(`El puerto ${port} está ocupado.`);
      expect(started.stdout()).not.toContain("Panel Menairos en");
    } finally {
      await new Promise((resolve) => busy.close(resolve));
    }
  });

  it("con un PANEL_PUERTO que no vale termina con un mensaje", async () => {
    const started = run({ PANEL_PUERTO: "80a" });
    expect(await started.exit).toBe(1);
    expect(started.stderr()).toContain("PANEL_PUERTO tiene que ser un número del 1 al 65535");
  });
});
