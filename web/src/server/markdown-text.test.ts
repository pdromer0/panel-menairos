// What the server reads of a Markdown text: the first title, a section by its heading, the metadata of an ADR.
import { describe, expect, it } from "vitest";
import { firstTitle, metadataOf, sectionOf } from "./markdown-text.ts";

const is = (name: string) => (title: string) => title === name;

describe("firstTitle", () => {
  it("es el primer `# `, sin las almohadillas del final", () => {
    expect(firstTitle("texto\n\n# Uno ##\n\n# Dos\n")).toBe("Uno");
  });

  it("un `# ` dentro de un bloque de código no es un título", () => {
    expect(firstTitle("```sh\n# un comentario\n```\n\n# El de verdad\n")).toBe("El de verdad");
    expect(firstTitle("~~~\n# no\n~~~\n")).toBeNull();
  });

  it("sin título, o con los de otro nivel, es null", () => {
    expect(firstTitle("")).toBeNull();
    expect(firstTitle("## Solo uno de nivel 2\n")).toBeNull();
    expect(firstTitle("#sin espacio\n")).toBeNull();
  });
});

describe("sectionOf", () => {
  const text = [
    "# Hito",
    "",
    "## Objetivo",
    "",
    "Uno.",
    "",
    "### Detalle",
    "",
    "Dentro de Objetivo.",
    "",
    "## Otra",
    "",
    "Dos.",
    "",
    "## Validación funcional",
    "",
    "- ✅ Algo",
    "",
  ].join("\n");

  it("va hasta el siguiente título del mismo nivel o de uno más alto, con sus subsecciones", () => {
    expect(sectionOf(text, 2, is("Objetivo"))).toBe("Uno.\n\n### Detalle\n\nDentro de Objetivo.");
    expect(sectionOf(text, 2, is("Otra"))).toBe("Dos.");
  });

  it("la última llega hasta el final, sin las líneas en blanco de los extremos", () => {
    expect(sectionOf(text, 2, is("Validación funcional"))).toBe("- ✅ Algo");
  });

  it("solo cuenta el nivel pedido", () => {
    expect(sectionOf(text, 3, is("Objetivo"))).toBeNull();
    expect(sectionOf(text, 3, is("Detalle"))).toBe("Dentro de Objetivo.");
    expect(sectionOf("# Objetivo\n\nUno.\n", 2, is("Objetivo"))).toBeNull();
  });

  it("un título dentro de un bloque de código ni empieza ni acaba una sección", () => {
    const fenced = "## Objetivo\n\nUno.\n\n```md\n## Falso\n```\n\nDos.\n\n## Otra\n\nTres.\n";
    expect(sectionOf(fenced, 2, is("Objetivo"))).toBe("Uno.\n\n```md\n## Falso\n```\n\nDos.");
    expect(sectionOf(fenced, 2, is("Falso"))).toBeNull();
  });

  it("una cerca más corta, o de otro carácter, no cierra el bloque", () => {
    const fenced = "## A\n\n````\n```\n## No\n````\n\n## B\n\nB.\n";
    expect(sectionOf(fenced, 2, is("A"))).toBe("````\n```\n## No\n````");
    const other = "## A\n\n```\n~~~\n## No\n```\n\n## B\n\nB.\n";
    expect(sectionOf(other, 2, is("A"))).toBe("```\n~~~\n## No\n```");
  });

  it("una sección vacía, o que no está, es null", () => {
    expect(sectionOf("## Objetivo\n\n## Otra\n\nDos.\n", 2, is("Objetivo"))).toBeNull();
    expect(sectionOf(text, 2, is("No existe"))).toBeNull();
  });

  it("acepta los saltos de línea de Windows", () => {
    expect(sectionOf("## Objetivo\r\n\r\nUno.\r\n\r\n## Otra\r\n", 2, is("Objetivo"))).toBe("Uno.");
  });
});

describe("metadataOf", () => {
  const adr = [
    "# ADR 0001 — Algo",
    "",
    "- **Estado:** Aceptada",
    "- **Tipo:** stack",
    "- **Decidido por:**   pedro  ",
    "- **Vacía:**",
    "",
    "## Contexto",
    "",
    "- **Tipo:** otro, pero ya en el cuerpo",
  ].join("\n");

  it("lee el valor de la línea, sin espacios de los extremos", () => {
    expect(metadataOf(adr, "Estado")).toBe("Aceptada");
    expect(metadataOf(adr, "Tipo")).toBe("stack");
    expect(metadataOf(adr, "Decidido por")).toBe("pedro");
  });

  it("una línea sin valor, o que no está, es null", () => {
    expect(metadataOf(adr, "Vacía")).toBeNull();
    expect(metadataOf(adr, "Fecha")).toBeNull();
  });

  it("no mira más allá del primer título de segundo nivel", () => {
    expect(metadataOf("## Contexto\n\n- **Fecha:** 2026-01-01\n", "Fecha")).toBeNull();
  });
});
