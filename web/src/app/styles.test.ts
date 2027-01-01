// diseno.md «Aspecto»: lo que se puede comprobar del CSS sin navegador. Los colores salen de las
// variables de styles.css y el contraste se calcula aquí con la fórmula de WCAG 2.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const folder = path.dirname(fileURLToPath(import.meta.url));
const css = readFileSync(path.join(folder, "styles.css"), "utf8");

type Theme = "light" | "dark";

/** `--name: light-dark(#a, #b)` as `{ light: "#a", dark: "#b" }`, or a single colour for both. */
function color(name: string, theme: Theme): string {
  const pair = new RegExp(
    `--${name}:\\s*light-dark\\((#[0-9a-f]{6}),\\s*(#[0-9a-f]{6})\\)`,
    "i",
  ).exec(css);
  if (pair) {
    return (theme === "light" ? pair[1] : pair[2]) as string;
  }
  const single = new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, "i").exec(css);
  if (!single) {
    throw new Error(`styles.css no define --${name}`);
  }
  return single[1] as string;
}

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((start) => {
    const value = Number.parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return (
    0.2126 * (channels[0] as number) +
    0.7152 * (channels[1] as number) +
    0.0722 * (channels[2] as number)
  );
}

function contrast(a: string, b: string): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

/** The body of the rule whose selector is exactly `selector`. */
function rule(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`^${escaped}\\s*\\{([^}]*)\\}`, "m").exec(css);
  if (!match) {
    throw new Error(`styles.css no tiene la regla ${selector}`);
  }
  return match[1] as string;
}

describe("los colores de diseno.md «Aspecto»", () => {
  it("fondo aluminio y tinta casi negra en claro; fondo oscuro y tinta clara en oscuro", () => {
    expect(color("bg", "light").toLowerCase()).toBe("#e9eaec");
    expect(color("bg", "dark").toLowerCase()).toBe("#141517");
    expect(luminance(color("ink", "light"))).toBeLessThan(0.02);
    expect(luminance(color("ink", "dark"))).toBeGreaterThan(0.8);
  });

  it("un solo acento naranja, #ff4f00", () => {
    expect(color("acc", "light").toLowerCase()).toBe("#ff4f00");
    expect(color("acc", "dark").toLowerCase()).toBe("#ff4f00");
  });

  it("el tema es el del sistema y no hay selector", () => {
    expect(css).toMatch(/color-scheme:\s*light dark/);
    expect(css).not.toContain("data-theme");
  });
});

describe("el contraste es legible en los dos temas", () => {
  const themes: Theme[] = ["light", "dark"];

  it.each(themes)("el texto llega a 4,5:1 sobre el fondo y sobre el panel (%s)", (theme) => {
    for (const surface of ["bg", "panel"]) {
      for (const text of ["ink", "mute", "acc2"]) {
        const ratio = contrast(color(text, theme), color(surface, theme));
        expect(ratio, `${text} sobre ${surface} en ${theme}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it.each(themes)("el anillo de foco llega a 3:1 sobre el fondo y sobre el panel (%s)", (theme) => {
    const ring = /:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--(\w+)\)/.exec(css);
    expect(ring, ":focus-visible dibuja un contorno de 2 px").not.toBeNull();
    const name = (ring as RegExpExecArray)[1] as string;
    for (const surface of ["bg", "panel"]) {
      const ratio = contrast(color(name, theme), color(surface, theme));
      expect(ratio, `anillo sobre ${surface} en ${theme}`).toBeGreaterThanOrEqual(3);
    }
  });

  it("el contraste calculado es el de WCAG: negro sobre blanco, 21:1", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrast("#777777", "#ffffff")).toBeCloseTo(4.48, 2);
  });
});

describe("tipografía", () => {
  const app = readdirSync(folder, { recursive: true, encoding: "utf8" }).filter((file) =>
    /\.(tsx?|css)$/.test(file),
  );

  it("Geist y Geist Mono, con fuentes del sistema de reserva", () => {
    expect(css).toMatch(/--font:\s*Geist,\s*system-ui/);
    expect(css).toMatch(/--font:[^;]*sans-serif;/);
    expect(css).toMatch(/--mono:\s*"Geist Mono",\s*ui-monospace/);
    expect(css).toMatch(/--mono:[^;]*monospace;/);
    expect(css).toMatch(/body\s*\{[^}]*font:[^}]*var\(--font\)/);
  });

  it("las fuentes salen de Fontsource, en local, y nada llama a Google Fonts", () => {
    const root = readFileSync(path.join(folder, "root.tsx"), "utf8");
    expect(root).toMatch(/@fontsource\/geist\/400\.css/);
    expect(root).toMatch(/@fontsource\/geist-mono\/400\.css/);
    for (const file of app.filter((name) => !name.endsWith(".test.ts"))) {
      const text = readFileSync(path.join(folder, file), "utf8");
      expect(text, file).not.toMatch(/fonts\.(googleapis|gstatic)\.com/);
    }
  });
});

describe("accesibilidad mínima", () => {
  it.each(["button", ".pbtn", ".tabs a", ".read-at"])(
    "%s mide 44 px de alto como mínimo",
    (selector) => {
      expect(rule(selector)).toMatch(/min-height:\s*44px/);
    },
  );

  it("las etiquetas de la escala van en carriles de 44 px, y la escala y la regla crecen con ellos", () => {
    expect(rule(".needle")).toMatch(/\bheight:\s*44px/);
    expect(rule(".needle")).toMatch(
      /top:\s*calc\(\(var\(--lanes, 1\) - 1 - var\(--lane, 0\)\) \* 44px\)/,
    );
    expect(rule(".scale")).toMatch(/height:\s*calc\(var\(--lanes, 1\) \* 44px \+ \d+px\)/);
    expect(rule(".ruler")).toMatch(/top:\s*calc\(var\(--lanes, 1\) \* 44px \+ \d+px\)/);
    // El palo de una etiqueta no recibe el clic: lo recibe lo que hay debajo.
    expect(rule(".needle i")).toMatch(/pointer-events:\s*none/);
  });

  it("con el foco, la hora de lectura enseña la hora exacta (el teclado no ve un title)", () => {
    expect(css).toMatch(/\.read-at:focus-visible::after\s*\{[^}]*attr\(data-exact\)/);
  });

  it("el foco se ve en todo lo que lo recibe", () => {
    expect(css).toMatch(/:focus-visible\s*\{[^}]*outline:\s*2px solid/);
    expect(css).not.toMatch(/outline:\s*(none|0)\b/);
  });

  it("no hay movimiento fuera de «prefers-reduced-motion: no-preference»", () => {
    const motion = /@media \(prefers-reduced-motion: no-preference\)\s*\{[\s\S]*?\n\}/.exec(css);
    expect(motion, "hay un bloque para quien no pide reducir el movimiento").not.toBeNull();
    const rest = css.replace((motion as RegExpExecArray)[0], "");
    expect(rest).not.toMatch(/transition|animation|scroll-behavior/);
    expect((motion as RegExpExecArray)[0]).toContain("transition");
  });

  it("no se oculta un desbordamiento horizontal con overflow-x", () => {
    expect(css).not.toMatch(/overflow(-x)?:\s*(clip|hidden)/);
  });
});
