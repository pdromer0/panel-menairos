// The routes of `/api/proyectos/REPO/documento`: the three folders that are admitted, and the many ways
// of asking for something else.
import { describe, expect, it } from "vitest";
import { checkDocumentPath, documentUrl } from "./document-path.ts";

describe("checkDocumentPath: lo que se admite", () => {
  it.each([
    ["docs/director/acuerdo.md", "director"],
    ["docs/director/siguiente.md", "director"],
    ["docs/decisiones/0001-node-y-postgres.md", null],
    ["docs/specs/hito-2.md", null],
    ["docs/specs/hito-1/anexo/T-01.md", null],
    ["docs/decisiones/README.md", null],
    // Cualquier fichero de las tres carpetas, no solo Markdown (diseno.md no distingue).
    ["docs/specs/hito-1.tareas.yaml", null],
    ["docs/director/seguimiento.json", "director"],
    ["docs/director/notas.txt", "director"],
    // Una carpeta no se distingue de un fichero por su nombre: lo dice GitHub (`readDocument`).
    ["docs/specs/hito-1", null],
  ])("%s", (path, branch) => {
    expect(checkDocumentPath(path)).toEqual({ path, branch });
  });
});

describe("checkDocumentPath: lo que no", () => {
  it.each([
    ["una ruta vacía", ""],
    ["otra carpeta de docs", "docs/maquetas/propuesta-a.md"],
    ["un fichero de la raíz", "README.md"],
    ["un fichero de docs", "docs/diseno.md"],
    ["una carpeta de fuera de docs", "web/src/server/app.md"],
    ["una ruta absoluta", "/docs/director/acuerdo.md"],
    ["una ruta absoluta de otra parte", "/etc/passwd"],
    ["`..` para salir de la carpeta", "docs/director/../../.git/config.md"],
    ["`..` que vuelve a una carpeta admitida", "docs/diseno/../director/acuerdo.md"],
    ["`..` al final", "docs/director/.."],
    ["`.` como segmento", "docs/director/./acuerdo.md"],
    ["un segmento vacío", "docs//director/acuerdo.md"],
    ["una barra final", "docs/director/"],
    ["la carpeta sola", "docs/director"],
    ["un fichero oculto", "docs/director/.acuerdo.md"],
    ["una barra invertida", "docs\\director\\acuerdo.md"],
    ["un `%` (codificada)", "docs/director/%2e%2e/acuerdo.md"],
    ["un espacio", "docs/director/el acuerdo.md"],
    ["un salto de línea", "docs/director/acuerdo.md\n"],
    ["un carácter nulo", "docs/director/acuerdo.md\u0000.md"],
    ["otra mayúscula de la carpeta", "Docs/director/acuerdo.md"],
    ["una carpeta que solo se parece", "docs/directores/acuerdo.md"],
    ["una consulta pegada", "docs/director/acuerdo.md?ref=main"],
    ["una ruta enorme", `docs/director/${"a".repeat(300)}.md`],
  ])("%s", (_name, path) => {
    expect(checkDocumentPath(path)).toBeNull();
  });

  it("lo que no es un texto", () => {
    expect(checkDocumentPath(undefined)).toBeNull();
    expect(checkDocumentPath(null)).toBeNull();
    expect(checkDocumentPath(["docs/director/acuerdo.md"])).toBeNull();
  });
});

describe("documentUrl", () => {
  it("la rama director es la suya y las demás van a HEAD, que GitHub lleva a la de por defecto", () => {
    const director = checkDocumentPath("docs/director/acuerdo.md");
    const spec = checkDocumentPath("docs/specs/hito-1.md");
    expect(director).not.toBeNull();
    expect(spec).not.toBeNull();
    if (director === null || spec === null) {
      return;
    }
    expect(documentUrl("ejemplo/tienda", director)).toBe(
      "https://github.com/ejemplo/tienda/blob/director/docs/director/acuerdo.md",
    );
    expect(documentUrl("ejemplo/tienda", spec)).toBe(
      "https://github.com/ejemplo/tienda/blob/HEAD/docs/specs/hito-1.md",
    );
  });
});
