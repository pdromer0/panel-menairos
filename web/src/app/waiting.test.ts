import { describe, expect, it } from "vitest";
import { formatWaiting, SCALE_MARKS, scalePosition, waitingMinutes } from "./waiting.ts";

describe("el tiempo esperando", () => {
  it.each([
    [0, "0 min"],
    [0.9, "0 min"],
    [1, "1 min"],
    [40, "40 min"],
    [59, "59 min"],
    [59.99, "59 min"],
    [60, "1 h"],
    [90, "1 h"],
    [300, "5 h"],
    [23 * 60 + 59, "23 h"],
    [24 * 60, "1 d"],
    [47 * 60, "1 d"],
    [48 * 60, "2 d"],
    [10 * 24 * 60, "10 d"],
  ])("%s minutos son «%s»", (minutes, text) => {
    expect(formatWaiting(minutes)).toBe(text);
  });

  it("se cuenta desde la fecha hasta ahora, y lo que empieza en el futuro no ha esperado nada", () => {
    const now = Date.parse("2026-12-30T12:00:00Z");
    expect(waitingMinutes("2026-12-30T11:20:00Z", now)).toBe(40);
    expect(waitingMinutes("2026-12-30T11:59:30Z", now)).toBe(0.5);
    expect(waitingMinutes("2026-12-30T12:05:00Z", now)).toBe(0);
  });
});

describe("la escala", () => {
  // Fórmula escrita de otra manera que la del código: logaritmo en base 2.
  const expected = (minutes: number) => (Math.log2(minutes / 10) / Math.log2(4320 / 10)) * 92 + 4;

  it("va de 10 minutos (4 %) a 3 días (96 %)", () => {
    expect(scalePosition(10)).toBeCloseTo(4, 10);
    expect(scalePosition(4320)).toBeCloseTo(96, 10);
  });

  it.each([
    [60, 31.16],
    [360, 58.33],
    // A mano salió 79,35; ejecutado, 79,3446: 4 + 92·ln(144)/ln(432).
    [1440, 79.34],
    [200, 4 + (92 * Math.log(20)) / Math.log(432)],
  ])("%s minutos van en el %s %%", (minutes, percent) => {
    expect(scalePosition(minutes)).toBeCloseTo(percent, 2);
    expect(scalePosition(minutes)).toBeCloseTo(expected(minutes), 10);
  });

  it("es logarítmica: cada multiplicar por lo mismo avanza lo mismo", () => {
    const step = scalePosition(20) - scalePosition(10);
    expect(scalePosition(40) - scalePosition(20)).toBeCloseTo(step, 10);
    expect(scalePosition(2160) - scalePosition(1080)).toBeCloseTo(step, 10);
    // Y no es lineal: la mitad de 3 días no es la mitad de la escala.
    expect(scalePosition(2160)).not.toBeCloseTo(50, 0);
  });

  it("lo de menos de 10 minutos va al borde de la izquierda y lo de más de 3 días al de la derecha", () => {
    for (const minutes of [0, 1, 9.99]) {
      expect(scalePosition(minutes)).toBe(4);
    }
    for (const minutes of [4320.01, 5000, 10_000_000]) {
      expect(scalePosition(minutes)).toBe(96);
    }
  });

  it("crece con lo que se espera", () => {
    const positions = [10, 15, 60, 300, 1440, 3000, 4320].map(scalePosition);
    expect(positions).toEqual([...positions].sort((a, b) => a - b));
  });

  it("las marcas son 10 min, 1 h, 6 h, 1 d y 3 d, en su sitio", () => {
    expect(SCALE_MARKS.map(([minutes, label]) => [minutes, label])).toEqual([
      [10, "10 min"],
      [60, "1 h"],
      [360, "6 h"],
      [1440, "1 d"],
      [4320, "3 d"],
    ]);
  });
});
