import { describe, expect, it } from "vitest";
import { formatAgo, formatExact } from "./format-time.ts";

const READ = "2026-12-30T12:00:00Z";
const at = (seconds: number) => Date.parse(READ) + seconds * 1000;

describe("«hace …»", () => {
  // Los límites, a mano: 60 s = 1 min, 3600 s = 1 h, 86400 s = 1 d.
  it.each([
    [0, "hace unos segundos"],
    [59, "hace unos segundos"],
    [59.999, "hace unos segundos"],
    [60, "hace 1 min"],
    [119, "hace 1 min"],
    [120, "hace 2 min"],
    [3599, "hace 59 min"],
    [3600, "hace 1 h"],
    [7199, "hace 1 h"],
    [86399, "hace 23 h"],
    [86400, "hace 1 d"],
    [3 * 86400 + 5, "hace 3 d"],
  ])("a los %s s: %s", (seconds, text) => {
    expect(formatAgo(READ, at(seconds))).toBe(text);
  });

  it("un instante futuro cuenta como ahora", () => {
    expect(formatAgo(READ, at(-30))).toBe("hace unos segundos");
    expect(formatAgo(READ, at(-86400))).toBe("hace unos segundos");
  });

  it("una fecha ilegible no inventa un tiempo", () => {
    expect(formatAgo("no es una fecha", at(0))).toBe("hace unos segundos");
  });
});

describe("la hora exacta", () => {
  it("DD/MM/AAAA HH:MM:SS en la hora local", () => {
    // Se construye con piezas locales: la prueba no depende de la zona del equipo.
    const local = new Date(2026, 11, 30, 9, 5, 7);
    expect(formatExact(local.toISOString())).toBe("30/12/2026 09:05:07");
  });

  it("rellena con ceros los días, los meses y las horas de una cifra", () => {
    const local = new Date(2027, 0, 2, 0, 0, 0);
    expect(formatExact(local.toISOString())).toBe("02/01/2027 00:00:00");
  });
});
