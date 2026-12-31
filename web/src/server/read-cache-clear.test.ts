// T-05: `clear()` of the cache of reads, which «Recargar» uses to drop the documents of every project.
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

describe("clear", () => {
  it("olvida lo que hay en caché: la siguiente lectura vuelve a leer", async () => {
    const s = setup();
    const first = s.cache.get(KEY, s.read);
    await flush();
    s.finish[0]?.({ ok: true, value: "antes" });
    await first;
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
    const s = setup();
    const first = s.cache.get(KEY, s.read);
    await flush();
    s.finish[0]?.({ ok: false, error: "documento-no-encontrado" });
    await first;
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
