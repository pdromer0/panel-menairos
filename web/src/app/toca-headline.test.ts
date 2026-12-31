import { describe, expect, it } from "vitest";
import type { TocaItem } from "../shared/api.ts";
import { oldestLine, tocaHeadline } from "./toca-headline.ts";

describe("el titular", () => {
  it.each([
    [6, null, "Te tocan 6 cosas"],
    [2, null, "Te tocan 2 cosas"],
    [1, null, "Te toca 1 cosa"],
    [0, null, "Nada te espera"],
    [3, "ejemplo/tienda", "Te tocan 3 en ejemplo/tienda"],
    [1, "ejemplo/tienda", "Te toca 1 en ejemplo/tienda"],
  ])("%s con el proyecto %s: «%s»", (count, project, text) => {
    expect(tocaHeadline(count, project)).toBe(text);
  });
});

describe("la que más lleva esperando", () => {
  const item = (since: string, label: string, repo: string): TocaItem => ({
    type: "escalado",
    label,
    repo,
    what: "x",
    reference: "T-01 · #1",
    shortReference: "T-01",
    url: `https://github.com/${repo}/issues/1`,
    since,
    command: null,
    note: "",
  });
  const now = Date.parse("2026-12-30T12:00:00Z");

  it("dice qué es, dónde y cuánto lleva", () => {
    expect(oldestLine([item("2026-12-28T12:00:00Z", "PR retenido", "ejemplo/tienda")], now)).toBe(
      "La que más lleva esperando: pr retenido en ejemplo/tienda, 2 d.",
    );
    expect(oldestLine([item("2026-12-30T11:20:00Z", "Parada", "ejemplo/clima")], now)).toBe(
      "La que más lleva esperando: parada en ejemplo/clima, 40 min.",
    );
  });

  it("es la primera de la lista", () => {
    const first = item("2026-12-30T07:00:00Z", "Escalado", "ejemplo/a");
    const second = item("2026-12-30T11:00:00Z", "Parada", "ejemplo/b");
    expect(oldestLine([first, second], now)).toContain("escalado en ejemplo/a, 5 h");
  });

  it("sin nada, no hay línea", () => {
    expect(oldestLine([], now)).toBeNull();
  });
});
