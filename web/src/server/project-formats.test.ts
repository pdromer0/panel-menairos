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

  it("un tag vX.Y.Z con otro cuerpo es `bad`: se avisa, no se inventa", () => {
    for (const body of [
      "",
      "Notas de la versión",
      "Cierre del hito: Catálogo",
      "Cierre del hito 1 Catálogo",
      "Cierre del hito 1:",
      "Cierre del hito 1:  ",
      "cierre del hito 1: Catálogo",
      "\nCierre del hito 1: Catálogo",
    ]) {
      expect(readClosingRelease("v0.1.0", body).kind, JSON.stringify(body)).toBe("bad");
    }
  });
});

describe("seguimiento.json del director", () => {
  it("lee limite_sesiones y, si lo lleva, el hito", () => {
    expect(readDirectorTracking('{ "hito": 2, "limite_sesiones": 20, "sesiones": 6 }')).toEqual({
      kind: "ok",
      value: { hito: 2, limit: 20 },
    });
    expect(readDirectorTracking('{"limite_sesiones": 7}')).toEqual({
      kind: "ok",
      value: { hito: null, limit: 7 },
    });
  });

  it("lo que no es un objeto con limite_sesiones entero y mayor que 0 es `bad`", () => {
    for (const text of [
      "",
      "no es json",
      "[]",
      "null",
      "7",
      "{}",
      '{"limite_sesiones": 0}',
      '{"limite_sesiones": -3}',
      '{"limite_sesiones": 2.5}',
      '{"limite_sesiones": "20"}',
      '{"limite_sesiones": 20, "hito": "2"}',
      '{"limite_sesiones": 20, "hito": 0}',
    ]) {
      expect(readDirectorTracking(text).kind, text).toBe("bad");
    }
  });
});
