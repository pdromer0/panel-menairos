// «Estados del botón «Copiar»» de hito-1.md: una prueba por celda.
import { describe, expect, it } from "vitest";
import { COPIED_MS, copyStep } from "./copy-state.ts";

describe("Copiar", () => {
  it("se pulsa y se copia: copia y muestra «Copiada»; pasa a Copiada", () => {
    expect(copyStep("copied", false)).toEqual({ phase: "copied", warn: false, restart: true });
  });

  it("pasa el momento: no pasa nada; sigue en Copiar", () => {
    expect(copyStep("elapsed", false)).toEqual({ phase: "copy", warn: false, restart: false });
  });

  it("se pulsa y falla el portapapeles: avisa; sigue en Copiar", () => {
    expect(copyStep("failed", false)).toEqual({ phase: "copy", warn: true, restart: false });
  });
});

describe("Copiada", () => {
  it("se pulsa y se copia: copia otra vez y el momento empieza de nuevo; sigue en Copiada", () => {
    // El mismo paso que desde Copiar: `restart` es lo que reinicia el momento.
    expect(copyStep("copied", false)).toEqual({ phase: "copied", warn: false, restart: true });
  });

  it("pasa el momento: vuelve a mostrar «Copiar»; pasa a Copiar", () => {
    expect(copyStep("elapsed", false)).toMatchObject({ phase: "copy", restart: false });
  });

  it("se pulsa y falla el portapapeles: avisa y muestra «Copiar»; pasa a Copiar", () => {
    expect(copyStep("failed", false)).toEqual({ phase: "copy", warn: true, restart: false });
  });
});

describe("el aviso", () => {
  it("se queda mientras no se copie; una copia que va bien lo quita", () => {
    expect(copyStep("elapsed", true).warn).toBe(true);
    expect(copyStep("copied", true).warn).toBe(false);
    expect(copyStep("failed", true).warn).toBe(true);
  });

  it("«Copiada» dura un momento corto", () => {
    expect(COPIED_MS).toBeGreaterThanOrEqual(1000);
    expect(COPIED_MS).toBeLessThanOrEqual(3000);
  });
});
