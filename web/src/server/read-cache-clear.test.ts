// T-05: `clear()` and `dropFailure()` of the cache of reads. «Recargar» uses `clear` to drop the documents of
// every project, and the documents do not keep a failure of GitHub (`dropFailure`), so «Reintentar» reads again.
import { describe, expect, it, vi } from "vitest";
import { createReadCache, type Outcome } from "./read-cache.ts";

type Result = Outcome<string, string>;

const KEY = "ejemplo/tienda|docs/director/acuerdo.md";
const flush = () => new Promise((resolve) => setImmediate(resolve));

/** A cache and a read that only finishes when the test says. */
function setup() {
  const cache = createReadCache<string, string>();
  const finish: ((value: Result) => void)[] = [];
  const read = vi.fn(
    () =>
      new Promise<Result>((resolve) => {
        finish.push(resolve);
      }),
  );
  return { cache, read, finish };
}

/** A cache with the key already read, with `result`. */
async function readWith(result: Result) {
  const s = setup();
  const first = s.cache.get(KEY, s.read);
  await flush();
  s.finish[0]?.(result);
  await first;
  return s;
}

describe("clear", () => {
  it("olvida lo que hay en caché: la siguiente lectura vuelve a leer", async () => {
    const s = await readWith({ ok: true, value: "antes" });
    expect(s.cache.state(KEY)).toBe("cached");

    s.cache.clear();
    expect(s.cache.state(KEY)).toBe("unread");
    const again = s.cache.get(KEY, s.read);
    await flush();
    s.finish[1]?.({ ok: true, value: "después" });
    expect((await again).outcome).toEqual({ ok: true, value: "después" });
    expect(s.read).toHaveBeenCalledTimes(2);
  });

  it("también lo que falló", async () => {
    const s = await readWith({ ok: false, error: "documento-no-encontrado" });
    expect(s.cache.state(KEY)).toBe("failed");
    s.cache.clear();
    expect(s.cache.state(KEY)).toBe("unread");
  });

  it("lo que da una lectura que estaba en curso al vaciar se ignora y no se guarda", async () => {
    const s = setup();
    const first = s.cache.get(KEY, s.read);
    await flush();
    s.cache.clear();
    s.finish[0]?.({ ok: true, value: "tarde" });
    await first;
    expect(s.cache.state(KEY)).toBe("unread");
  });
});

describe("dropFailure", () => {
  it("olvida un fallo: la siguiente petición vuelve a leer", async () => {
    const s = await readWith({ ok: false, error: "github-no-responde" });
    expect(s.cache.state(KEY)).toBe("failed");
    s.cache.dropFailure(KEY);
    expect(s.cache.state(KEY)).toBe("unread");
    const again = s.cache.get(KEY, s.read);
    await flush();
    s.finish[1]?.({ ok: true, value: "bien" });
    expect((await again).outcome).toEqual({ ok: true, value: "bien" });
    expect(s.read).toHaveBeenCalledTimes(2);
  });

  it("no toca lo que se leyó bien", async () => {
    const s = await readWith({ ok: true, value: "bien" });
    s.cache.dropFailure(KEY);
    expect(s.cache.state(KEY)).toBe("cached");
  });

  it("no toca una lectura en curso, ni otra clave", async () => {
    const s = setup();
    const first = s.cache.get(KEY, s.read);
    await flush();
    s.cache.dropFailure(KEY);
    expect(s.cache.state(KEY)).toBe("reading");
    s.cache.dropFailure("otra");
    s.finish[0]?.({ ok: true, value: "bien" });
    await first;
    expect(s.cache.state(KEY)).toBe("cached");
  });
});
