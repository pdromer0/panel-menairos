// The formats T-04 reads: the release that closes a hito and `seguimiento.json` of the director.
import { describe, expect, it } from "vitest";
import { readClosingRelease, readDirectorTracking } from "./menairos-formats.ts";

describe("la release de cierre", () => {
  it("tag vX.Y.Z y cuerpo «Cierre del hito N: título»", () => {
    expect(readClosingRelease("v0.1.0", "Cierre del hito 1: Catálogo\n\nLo que sea.\n")).toEqual({
      kind: "ok",
      value: { version: "v0.1.0", hito: 1, title: "Catálogo" },
    });
    expect(readClosingRelease("v12.3.40", "Cierre del hito 12: Un título: largo\r\nx")).toEqual({
      kind: "ok",
      value: { version: "v12.3.40", hito: 12, title: "Un título: largo" },
    });
  });

  it("un tag que no es vX.Y.Z no es de cierre: ni se lee ni se avisa", () => {
    for (const tag of ["0.1.0", "v1", "v1.2", "v1.2.3-rc1", "nightly", "v1.2.3.4", "V1.2.3"]) {
      expect(readClosingRelease(tag, "Cierre del hito 1: A"), tag).toEqual({ kind: "none" });
    }
  });

  it("H-13: lo que cuenta es la primera línea con texto: una release de parche no es de cierre", () => {
    for (const body of [
      "\nParche de la v3.2.0\n\nCorrige un fallo.",
      "\r\n\r\nParche de la v3.0.0",
      "   \n\t\nParche de la v3.1.0",
      "Parche de la v3.2.0",
      "Notas de la versión",
      "cierre del hito 1: Catálogo",
      "Cierre del hito: Catálogo",
      "",
      "\n\n  \n",
    ]) {
      expect(readClosingRelease("v3.2.1", body), JSON.stringify(body)).toEqual({ kind: "none" });
    }
  });

  it("H-13: una línea en blanco antes de «Cierre del hito N: título» no impide leerla", () => {
    expect(readClosingRelease("v0.1.0", "\n\nCierre del hito 3: Tres\nx")).toEqual({
      kind: "ok",
      value: { version: "v0.1.0", hito: 3, title: "Tres" },
    });
  });

  it("H-15: el hito 0 se cierra como cualquier otro", () => {
    expect(readClosingRelease("v3.0.0", "Cierre del hito 0: Cimientos\n\nEl hito cero.")).toEqual({
      kind: "ok",
      value: { version: "v3.0.0", hito: 0, title: "Cimientos" },
    });
  });

  it("H-13: la que empieza por «Cierre del hito » y no sigue el formato es `bad`: se avisa, no se inventa", () => {
    for (const body of [
      "Cierre del hito Catálogo",
      "Cierre del hito 1 Catálogo",
      "Cierre del hito 1:",
      "Cierre del hito 1:  ",
      "Cierre del hito  1: Catálogo",
      "Cierre del hito x: Catálogo",
      "\n\nCierre del hito 1 Catálogo",
    ]) {
      expect(readClosingRelease("v0.1.0", body).kind, JSON.stringify(body)).toBe("bad");
    }
  });
});

describe("seguimiento.json del director", () => {
  it("lee el hito (obligatorio) y limite_sesiones (opcional)", () => {
    expect(readDirectorTracking('{ "hito": 2, "limite_sesiones": 20, "sesiones": 6 }')).toEqual({
      kind: "ok",
      value: { hito: 2, limit: 20 },
    });
    expect(readDirectorTracking('{"hito": 3, "limite_sesiones": 7}')).toEqual({
      kind: "ok",
      value: { hito: 3, limit: 7 },
    });
  });

  it("H-15: el hito vale desde 0", () => {
    expect(readDirectorTracking('{"hito": 0, "limite_sesiones": 5}')).toEqual({
      kind: "ok",
      value: { hito: 0, limit: 5 },
    });
  });

  it("limite_sesiones es opcional: sin él, el límite es `null` y no hay aviso (el vigilante lo admite)", () => {
    expect(readDirectorTracking('{"version": 1, "hito": 5, "desde": "2026-12-30"}')).toEqual({
      kind: "ok",
      value: { hito: 5, limit: null },
    });
    expect(readDirectorTracking('{"hito": 0}')).toEqual({
      kind: "ok",
      value: { hito: 0, limit: null },
    });
  });

  it("el hito es obligatorio (hito-1.md: «hito, entero desde 0»): sin él, `bad`", () => {
    for (const text of ["{}", '{"limite_sesiones": 7}', '{"version": 1, "desde": "2026-12-30"}']) {
      expect(readDirectorTracking(text).kind, text).toBe("bad");
    }
  });

  it("lo que no es un objeto, o lleva hito o limite_sesiones que no valen, es `bad`", () => {
    for (const text of [
      "",
      "no es json",
      "[]",
      "null",
      "7",
      '{"hito": 1, "limite_sesiones": 0}',
      '{"hito": 1, "limite_sesiones": -3}',
      '{"hito": 1, "limite_sesiones": 2.5}',
      '{"hito": 1, "limite_sesiones": "20"}',
      '{"hito": 1, "limite_sesiones": null}',
      '{"limite_sesiones": 20, "hito": "2"}',
      '{"limite_sesiones": 20, "hito": -1}',
      '{"limite_sesiones": 20, "hito": 1.5}',
      '{"hito": null}',
    ]) {
      expect(readDirectorTracking(text).kind, text).toBe("bad");
    }
  });
});
