// @vitest-environment jsdom
// The Markdown of a document: formatted, without embedded HTML and with links only `http(s)` (diseno.md,
// «Aspecto» and «Riesgos»: «HTML malicioso en un documento»).
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Markdown, webAddress } from "./markdown.tsx";

function shown(source: string) {
  return render(<Markdown source={source} />).container;
}

const anchors = (container: HTMLElement) => [...container.querySelectorAll("a")];

describe("Markdown: se ve formateado", () => {
  it("títulos (por debajo del h2 del proyecto), párrafos, énfasis, código y tachado", () => {
    const view = shown(
      "# Uno\n\n## Dos\n\n###### Seis\n\nTexto con **negrita**, *cursiva*, `código` y ~~tachado~~.\n",
    );
    expect(view.querySelector("h3")?.textContent).toBe("Uno");
    expect(view.querySelector("h4")?.textContent).toBe("Dos");
    expect(view.querySelector("h6")?.textContent).toBe("Seis");
    expect(view.querySelector("h1, h2")).toBeNull();
    expect(view.querySelector("p strong")?.textContent).toBe("negrita");
    expect(view.querySelector("p em")?.textContent).toBe("cursiva");
    expect(view.querySelector("p code")?.textContent).toBe("código");
    expect(view.querySelector("p s")?.textContent).toBe("tachado");
  });

  it("listas, con su número de inicio, citas y bloques de código tal cual", () => {
    const view = shown(
      "- uno\n- dos\n\n3. tres\n4. cuatro\n\n> cita\n\n```sh\nnpm run lint  # no es un título\n```\n",
    );
    expect([...view.querySelectorAll("ul li")].map((item) => item.textContent)).toEqual([
      "uno",
      "dos",
    ]);
    expect(view.querySelector("ol")?.getAttribute("start")).toBe("3");
    expect([...view.querySelectorAll("ol li")].map((item) => item.textContent)).toEqual([
      "tres",
      "cuatro",
    ]);
    expect(view.querySelector("blockquote")?.textContent?.trim()).toBe("cita");
    expect(view.querySelector("pre code")?.textContent).toBe("npm run lint  # no es un título\n");
  });

  it("tablas, con su cabecera, y una línea horizontal", () => {
    const view = shown("| A | B |\n| --- | --- |\n| 1 | 2 |\n\n---\n");
    expect([...view.querySelectorAll("thead th")].map((cell) => cell.textContent)).toEqual([
      "A",
      "B",
    ]);
    expect([...view.querySelectorAll("tbody td")].map((cell) => cell.textContent)).toEqual([
      "1",
      "2",
    ]);
    expect(view.querySelector("hr")).not.toBeNull();
  });

  it("un enlace http o https se abre en otra pestaña, sin pasar el origen", () => {
    const view = shown(
      "Mira [la pasarela](https://pasarela.example.com/docs) o [esta](http://a.example/b).",
    );
    const [first, second] = anchors(view);
    expect(first?.getAttribute("href")).toBe("https://pasarela.example.com/docs");
    expect(first?.textContent).toBe("la pasarela");
    expect(first?.getAttribute("rel")).toBe("noopener noreferrer");
    expect(first?.getAttribute("target")).toBe("_blank");
    expect(second?.getAttribute("href")).toBe("http://a.example/b");
  });

  it("un salto de línea fuerte es un <br> y uno suave, un espacio", () => {
    const view = shown("uno  \ndos\ntres\n");
    expect(view.querySelectorAll("br")).toHaveLength(1);
    expect(view.textContent).toBe("unodos tres");
  });
});

describe("Markdown: sin HTML incrustado", () => {
  it("un <script> sale como texto y no como elemento", () => {
    const view = shown("Antes\n\n<script>alert(1)</script>\n\nDespués <script>alert(2)</script>\n");
    expect(view.querySelector("script")).toBeNull();
    expect(view.textContent).toContain("<script>alert(1)</script>");
    expect(view.textContent).toContain("<script>alert(2)</script>");
  });

  it("ninguna otra etiqueta HTML sale como elemento", () => {
    const view = shown(
      [
        '<img src="x" onerror="alert(1)">',
        "",
        '<iframe src="https://example.com"></iframe>',
        "",
        '<a href="javascript:alert(1)" onclick="alert(2)">enlace</a>',
        "",
        "<style>body { display: none }</style>",
        "",
        "texto <b>negrita</b> <svg onload=alert(1)></svg>",
        "",
        "<!-- comentario -->",
      ].join("\n"),
    );
    expect(view.querySelector("img, iframe, a, style, b, svg")).toBeNull();
    expect(view.querySelector("[onerror], [onclick], [onload]")).toBeNull();
    expect(view.textContent).toContain('<img src="x" onerror="alert(1)">');
  });

  it("una imagen de Markdown no se carga: sale como texto", () => {
    const view = shown("![dibujo](https://example.com/imagen.png)\n");
    expect(view.querySelector("img")).toBeNull();
    expect(view.textContent).toContain("dibujo");
  });
});

describe("Markdown: los enlaces solo pueden ser http o https", () => {
  it.each([
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    "  javascript:alert(1)",
    "java\tscript:alert(1)",
    "vbscript:msgbox(1)",
    "data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==",
    "file:///etc/passwd",
    "mailto:alguien@example.com",
    "ftp://example.com/fichero",
    "docs/diseno.md",
    "/docs/diseno.md",
    "//example.com/x",
    "#seccion",
  ])("[enlace](%s) no es un enlace", (address) => {
    const view = shown(`Ver [enlace](${address}) aquí.\n`);
    expect(anchors(view)).toEqual([]);
    expect(view.textContent).toContain("enlace");
  });

  it("tampoco un autoenlace ni una referencia", () => {
    const view = shown(
      "<javascript:alert(1)> y [ref][1] y <mailto:a@example.com>\n\n[1]: javascript:alert(1)\n",
    );
    expect(anchors(view)).toEqual([]);
  });

  it("un texto con aspecto de dirección no se convierte en enlace por su cuenta", () => {
    const view = shown("Ver https://example.com/x y www.example.com\n");
    expect(anchors(view)).toEqual([]);
  });

  it("todo enlace que sale va a http o https", () => {
    const view = shown(
      "[a](https://ok.example/a) [b](javascript:x) [c](HTTP://ok.example/c) [d](data:x) [e](https://ok.example/e?q=1&r=2)\n",
    );
    const hrefs = anchors(view).map((link) => link.getAttribute("href") ?? "");
    expect(hrefs).toHaveLength(3);
    for (const href of hrefs) {
      expect(href).toMatch(/^https?:\/\//);
    }
  });
});

describe("webAddress", () => {
  it("solo http y https", () => {
    expect(webAddress("https://example.com/a")).toBe("https://example.com/a");
    expect(webAddress(" http://example.com ")).toBe("http://example.com/");
    expect(webAddress("javascript:alert(1)")).toBeNull();
    expect(webAddress("example.com")).toBeNull();
    expect(webAddress("")).toBeNull();
  });
});
