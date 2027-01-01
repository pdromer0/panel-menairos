// hito-1.md «Lo que le toca a Pedro»: «Aunque varias lleven esperando casi lo mismo, ninguna etiqueta tapa a
// otra y cada una se puede pulsar». Las cuentas están hechas a mano: un carril mide 44 px, el hueco entre
// etiquetas 6, y una etiqueta de 46 px de ancho ocupa de x − 23 a x + 23.
import { describe, expect, it } from "vitest";
import { LABEL_GAP, LANE_HEIGHT, labelWidth, placeLabels } from "./scale-layout.ts";

const label = (x: number, width = 46) => ({ x, width });

describe("labelWidth", () => {
  it("es el texto en monoespaciada más el relleno, y nunca menos que un objetivo de 44 px", () => {
    // 4 letras: 4 × 7,4 = 29,6, que sube a 30, y 16 de relleno y borde.
    expect(labelWidth("T-05")).toBe(46);
    // 6 letras: 44,4 sube a 45; 8 letras: 59,2 sube a 60.
    expect(labelWidth("PR #28")).toBe(61);
    expect(labelWidth("Director")).toBe(76);
    expect(labelWidth("")).toBe(LANE_HEIGHT);
    expect(labelWidth("#9")).toBe(LANE_HEIGHT);
  });
});

describe("placeLabels", () => {
  it("sin nada, un carril vacío", () => {
    expect(placeLabels([], 1000)).toEqual({ placed: [], lanes: 1 });
  });

  it("lo que está lejos va en el mismo carril, sin moverse", () => {
    const { placed, lanes } = placeLabels([label(100), label(300), label(500)], 1000);
    expect(placed).toEqual([
      { shift: 0, lane: 0 },
      { shift: 0, lane: 0 },
      { shift: 0, lane: 0 },
    ]);
    expect(lanes).toBe(1);
  });

  it("dos etiquetas se tocan si sus centros distan menos que la suma de las mitades y el hueco", () => {
    // 46 de ancho y 6 de hueco: a 52 de distancia caben en un carril; a 51, no.
    expect(LABEL_GAP).toBe(6);
    expect(placeLabels([label(100), label(152)], 1000).lanes).toBe(1);
    expect(placeLabels([label(100), label(151)], 1000).lanes).toBe(2);
  });

  it("nueve cosas a la misma hora: nueve carriles, una sobre otra, cada una en el suyo", () => {
    const nine = Array.from({ length: 9 }, () => label(500));
    const { placed, lanes } = placeLabels(nine, 1000);
    expect(lanes).toBe(9);
    expect(placed.map((one) => one.lane)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(placed.every((one) => one.shift === 0)).toBe(true);
  });

  it("a 400 px de ancho (la escala mide unos 360) pasa lo mismo: las marcas no dependen del ancho", () => {
    const nine = Array.from({ length: 9 }, () => label(180));
    expect(placeLabels(nine, 360).lanes).toBe(9);
  });

  it("una etiqueta que se saldría de la escala se mete, y su marca se queda donde está", () => {
    // Escala de 360: a 5 px el centro sube a 23 (la mitad de la etiqueta) y a 358 baja a 337.
    const { placed, lanes } = placeLabels([label(5), label(358)], 360);
    expect(placed).toEqual([
      { shift: 18, lane: 0 },
      { shift: -21, lane: 0 },
    ]);
    expect(lanes).toBe(1);
  });

  it("nueve cosas que esperan más de 3 días (todas en el borde derecho) no se salen ni se tapan", () => {
    // A 96 % de una escala de 360 px la marca está a 345,6; con 46 de ancho el centro no puede pasar de
    // 337 (360 − 23): todas se mueven 8,6 px a la izquierda, cada una en su carril.
    const nine = Array.from({ length: 9 }, () => label(345.6));
    const { placed, lanes } = placeLabels(nine, 360);
    expect(placed.every((one) => Math.abs(one.shift - (337 - 345.6)) < 1e-9)).toBe(true);
    expect(lanes).toBe(9);
  });

  it("una etiqueta más ancha que la escala se centra", () => {
    expect(placeLabels([label(10, 500)], 360).placed).toEqual([{ shift: 170, lane: 0 }]);
  });

  it("usa el carril más bajo que tenga sitio, y la lista de salida sigue el orden de la de entrada", () => {
    // A 100 y 120 chocan (carriles 0 y 1); a 200 ya cabe otra vez en el 0; el de 120 se da en segundo sitio.
    const { placed } = placeLabels([label(200), label(120), label(100)], 1000);
    expect(placed.map((one) => one.lane)).toEqual([0, 1, 0]);
  });

  it("propiedad: con cualquier reparto, dos etiquetas del mismo carril no se tocan y todas caben dentro", () => {
    // Un generador con semilla fija: el mismo reparto en cada vuelta, sin usar el código que se prueba.
    let seed = 12345;
    const next = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (const width of [360, 1000, 1150]) {
      for (let round = 0; round < 40; round += 1) {
        const labels = Array.from({ length: 1 + Math.floor(next() * 14) }, () =>
          label(Math.round((0.04 + next() * 0.92) * width), 44 + Math.floor(next() * 40)),
        );
        const { placed, lanes } = placeLabels(labels, width);
        const spans = labels.map((one, index) => {
          const center = one.x + (placed[index]?.shift ?? 0);
          return {
            left: center - one.width / 2,
            right: center + one.width / 2,
            lane: placed[index]?.lane ?? -1,
          };
        });
        for (const [index, span] of spans.entries()) {
          expect(
            span.left,
            `${width} px, ronda ${round}, etiqueta ${index}`,
          ).toBeGreaterThanOrEqual(-1e-9);
          expect(span.right).toBeLessThanOrEqual(width + 1e-9);
          expect(span.lane).toBeLessThan(lanes);
          for (const other of spans.slice(index + 1)) {
            if (other.lane === span.lane) {
              const apart = Math.max(other.left - span.right, span.left - other.right);
              expect(apart, `${width} px, ronda ${round}`).toBeGreaterThanOrEqual(LABEL_GAP - 1e-9);
            }
          }
        }
      }
    }
  });
});
