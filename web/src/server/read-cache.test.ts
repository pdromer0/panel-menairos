// One test per cell of hito-1.md «Estados de una lectura» that is not «Se ignora» (the table has no
// «si…» cases).
import { describe, expect, it, vi } from "vitest";
import { createReadCache, type Outcome, READ_TTL_MS } from "./read-cache.ts";

type Result = Outcome<string, string>;

function deferred() {
  let resolve: (value: Result) => void = () => {};
  let reject: (error: unknown) => void = () => {};
  const promise = new Promise<Result>((ok, ko) => {
    resolve = ok;
    reject = ko;
  });
  return { promise, resolve, reject };
}

const flush = () => new Promise((resolve) => setImmediate(resolve));

/** A cache with a clock the test moves, and a read that only finishes when the test says. */
function setup() {
  let clock = Date.parse("2026-12-30T10:00:00Z");
  const cache = createReadCache<string, string>({ now: () => clock });
  const pending: ReturnType<typeof deferred>[] = [];
  const read = vi.fn(() => {
    const next = deferred();
    pending.push(next);
    return next.promise;
  });
  return {
    cache,
    read,
    pending,
    advance: (ms: number) => {
      clock += ms;
    },
    clock: () => clock,
  };
}

async function cached(value = "datos") {
  const s = setup();
  const first = s.cache.get("ejemplo/tienda", s.read);
  await flush();
  s.pending[0]?.resolve({ ok: true, value });
  await first;
  return s;
}

async function failed(error = "github-no-responde") {
  const s = setup();
  const first = s.cache.get("ejemplo/tienda", s.read);
  await flush();
  s.pending[0]?.resolve({ ok: false, error });
  await first;
  return s;
}

const KEY = "ejemplo/tienda";

describe("Sin leer", () => {
  it("llega una petición: lee GitHub y pasa a Leyendo", async () => {
    const s = setup();
    void s.cache.get(KEY, s.read);
    await flush();
    expect(s.read).toHaveBeenCalledTimes(1);
    expect(s.cache.state(KEY)).toBe("reading");
  });

  it("pasan 5 minutos: no pasa nada y sigue en Sin leer", async () => {
    const s = setup();
    s.advance(READ_TTL_MS);
    await flush();
    expect(s.read).not.toHaveBeenCalled();
    expect(s.cache.state(KEY)).toBe("unread");
  });

  it("se pide recargar: lee GitHub y pasa a Leyendo", async () => {
    const s = setup();
    void s.cache.get(KEY, s.read, true);
    await flush();
    expect(s.read).toHaveBeenCalledTimes(1);
    expect(s.cache.state(KEY)).toBe("reading");
  });
});

describe("Leyendo", () => {
  it("llega una petición: espera la misma lectura, sin repetirla, y sigue en Leyendo", async () => {
    const s = setup();
    const first = s.cache.get(KEY, s.read);
    await flush();
    const second = s.cache.get(KEY, s.read);
    await flush();
    expect(s.read).toHaveBeenCalledTimes(1);
    expect(s.cache.state(KEY)).toBe("reading");
    s.pending[0]?.resolve({ ok: true, value: "datos" });
    expect(await second).toEqual(await first);
  });

  it("gh responde bien: guarda el resultado y la hora y pasa a En caché", async () => {
    const s = setup();
    const first = s.cache.get(KEY, s.read);
    await flush();
    s.advance(2000);
    s.pending[0]?.resolve({ ok: true, value: "datos" });
    expect(await first).toEqual({ outcome: { ok: true, value: "datos" }, at: s.clock() });
    expect(s.cache.state(KEY)).toBe("cached");
  });

  it("gh falla: guarda el error y pasa a Con error", async () => {
    const s = setup();
    const first = s.cache.get(KEY, s.read);
    await flush();
    s.pending[0]?.resolve({ ok: false, error: "repo-no-encontrado" });
    expect(await first).toEqual({
      outcome: { ok: false, error: "repo-no-encontrado" },
      at: s.clock(),
    });
    expect(s.cache.state(KEY)).toBe("failed");
  });

  it("pasan 5 minutos: no pasa nada y sigue en Leyendo", async () => {
    const s = setup();
    const first = s.cache.get(KEY, s.read);
    await flush();
    s.advance(2 * READ_TTL_MS);
    expect(s.cache.state(KEY)).toBe("reading");
    const second = s.cache.get(KEY, s.read);
    await flush();
    expect(s.read).toHaveBeenCalledTimes(1);
    s.pending[0]?.resolve({ ok: true, value: "datos" });
    expect(await second).toEqual(await first);
    // The 5 minutes count from when the result is kept.
    expect(s.cache.state(KEY)).toBe("cached");
  });

  it("se pide recargar: espera la misma lectura y sigue en Leyendo", async () => {
    const s = setup();
    const first = s.cache.get(KEY, s.read);
    await flush();
    const reloaded = s.cache.get(KEY, s.read, true);
    await flush();
    expect(s.read).toHaveBeenCalledTimes(1);
    expect(s.cache.state(KEY)).toBe("reading");
    s.pending[0]?.resolve({ ok: true, value: "datos" });
    expect(await reloaded).toEqual(await first);
  });
});

describe("En caché", () => {
  it("llega una petición: responde con lo guardado y sigue en En caché", async () => {
    const s = await cached();
    s.advance(READ_TTL_MS - 1);
    const again = await s.cache.get(KEY, s.read);
    expect(again.outcome).toEqual({ ok: true, value: "datos" });
    expect(s.read).toHaveBeenCalledTimes(1);
    expect(s.cache.state(KEY)).toBe("cached");
  });

  it("pasan 5 minutos: descarta lo guardado y pasa a Sin leer", async () => {
    const s = await cached();
    s.advance(READ_TTL_MS - 1);
    expect(s.cache.state(KEY)).toBe("cached");
    s.advance(1);
    expect(s.cache.state(KEY)).toBe("unread");
    // The next request reads again.
    void s.cache.get(KEY, s.read);
    await flush();
    expect(s.read).toHaveBeenCalledTimes(2);
  });

  it("se pide recargar: descarta lo guardado y lee; pasa a Leyendo", async () => {
    const s = await cached("viejo");
    const reloaded = s.cache.get(KEY, s.read, true);
    await flush();
    expect(s.read).toHaveBeenCalledTimes(2);
    expect(s.cache.state(KEY)).toBe("reading");
    // What was kept is gone: a request now waits for the new read.
    const request = s.cache.get(KEY, s.read);
    s.pending[1]?.resolve({ ok: true, value: "nuevo" });
    expect((await reloaded).outcome).toEqual({ ok: true, value: "nuevo" });
    expect((await request).outcome).toEqual({ ok: true, value: "nuevo" });
  });
});

describe("Con error", () => {
  it("llega una petición: responde con el error y sigue en Con error", async () => {
    const s = await failed();
    s.advance(READ_TTL_MS - 1);
    const again = await s.cache.get(KEY, s.read);
    expect(again.outcome).toEqual({ ok: false, error: "github-no-responde" });
    expect(s.read).toHaveBeenCalledTimes(1);
    expect(s.cache.state(KEY)).toBe("failed");
  });

  it("pasan 5 minutos: descarta el error y pasa a Sin leer", async () => {
    const s = await failed();
    s.advance(READ_TTL_MS - 1);
    expect(s.cache.state(KEY)).toBe("failed");
    s.advance(1);
    expect(s.cache.state(KEY)).toBe("unread");
  });

  it("se pide recargar: lee GitHub y pasa a Leyendo", async () => {
    const s = await failed();
    const reloaded = s.cache.get(KEY, s.read, true);
    await flush();
    expect(s.read).toHaveBeenCalledTimes(2);
    expect(s.cache.state(KEY)).toBe("reading");
    s.pending[1]?.resolve({ ok: true, value: "datos" });
    expect((await reloaded).outcome).toEqual({ ok: true, value: "datos" });
    expect(s.cache.state(KEY)).toBe("cached");
  });
});

describe("otros casos", () => {
  it("si el reloj va hacia atrás, lo guardado caduca: no se sabe cuánto tiene", async () => {
    const s = await cached();
    s.advance(-1);
    expect(s.cache.state(KEY)).toBe("unread");
  });

  it("cada clave tiene su propia lectura", async () => {
    const s = setup();
    void s.cache.get("ejemplo/a", s.read);
    void s.cache.get("ejemplo/b", s.read);
    await flush();
    expect(s.read).toHaveBeenCalledTimes(2);
  });

  it("una lectura que lanza una excepción vuelve a Sin leer", async () => {
    const s = setup();
    const first = s.cache.get(KEY, s.read);
    await flush();
    s.pending[0]?.reject(new Error("roto"));
    await expect(first).rejects.toThrow("roto");
    expect(s.cache.state(KEY)).toBe("unread");
  });

  it("una lectura que lanza antes de devolver la promesa también", async () => {
    const cache = createReadCache<string, string>();
    await expect(
      cache.get(KEY, () => {
        throw new Error("antes");
      }),
    ).rejects.toThrow("antes");
    expect(cache.state(KEY)).toBe("unread");
  });
});
