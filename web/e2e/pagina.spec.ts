// Pruebas de humo de la página base (T-02): cinco flujos, con el servidor de verdad y las respuestas
// grabadas de `web/respuestas/`. El navegador solo llega a 127.0.0.1: GitHub no se llama nunca.
import { expect, type Page, test } from "@playwright/test";
import { captura } from "./captura";

const ORIGIN = "http://127.0.0.1:4173";

/** Every request the page makes that is not to the panel itself. */
function watchForeignRequests(page: Page): string[] {
  const foreign: string[] = [];
  page.on("request", (request) => {
    const address = request.url();
    if (!address.startsWith(`${ORIGIN}/`) && !address.startsWith("data:")) {
      foreign.push(address);
    }
  });
  return foreign;
}

async function openPanel(page: Page, path = "/") {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1, name: "Panel Menairos" })).toBeVisible();
  await expect(page.getByText(/Leído de GitHub/)).toBeVisible();
}

test("la cabecera, «Recargar», un repo con error y las direcciones", async ({ page }) => {
  const foreign = watchForeignRequests(page);
  await openPanel(page);

  // «Leído de GitHub hace …», con la hora exacta al pasar por encima.
  const read = page.getByText(/Leído de GitHub/);
  await expect(read).toContainText(/^Leído de GitHub hace /);
  await expect(read).toHaveAttribute("title", /^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}:\d{2}$/);

  // Los proyectos que se leen, y el que no se pudo leer en una línea con su código y su texto.
  await expect(page.getByRole("link", { name: "ejemplo/tienda" })).toBeVisible();
  await expect(page.getByRole("link", { name: "ejemplo/recetas" })).toBeVisible();
  const notices = page.getByRole("region", { name: "Repos que no se pudieron leer" });
  await expect(notices).toContainText("ejemplo/borrado");
  await expect(notices).toContainText("repo-no-encontrado");
  await captura(page, "inicio");

  // «Recargar» pide /api/resumen?recargar=1.
  const [reload] = await Promise.all([
    page.waitForRequest((request) => request.url() === `${ORIGIN}/api/resumen?recargar=1`),
    page.getByRole("button", { name: "Recargar" }).click(),
  ]);
  expect(reload.method()).toBe("GET");
  await expect(page.getByRole("link", { name: "ejemplo/tienda" })).toBeVisible();

  // Un proyecto y sus pestañas tienen su dirección; «atrás» vuelve.
  await page.getByRole("link", { name: "ejemplo/tienda" }).click();
  await expect(page).toHaveURL(`${ORIGIN}/proyecto/ejemplo/tienda/tareas`);
  await page.getByRole("link", { name: "Hitos cerrados" }).click();
  await expect(page).toHaveURL(`${ORIGIN}/proyecto/ejemplo/tienda/cerrados`);
  await expect(page.getByRole("link", { name: "Hitos cerrados" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await page.goBack();
  await expect(page).toHaveURL(`${ORIGIN}/proyecto/ejemplo/tienda/tareas`);

  // Abrir una dirección directamente la sirve el servidor (la página), y lo desconocido lleva a /.
  await openPanel(page, "/proyecto/ejemplo/recetas/decisiones");
  await expect(page.getByRole("heading", { level: 2, name: "ejemplo/recetas" })).toBeVisible();
  await page.goto("/nada/que/exista");
  await expect(page).toHaveURL(`${ORIGIN}/`);
  await page.goto("/proyecto/ejemplo/tienda/otra");
  await expect(page).toHaveURL(`${ORIGIN}/`);

  // Todo fue con el servidor de los tests: ninguna petición salió a otro sitio.
  expect(foreign).toEqual([]);
});

test("los dos temas, sin selector, y Geist servida en local", async ({ page }) => {
  const foreign = watchForeignRequests(page);
  // Colores de diseno.md «Aspecto»: #e9eaec = rgb(233, 234, 236) y #141517 = rgb(20, 21, 23); la
  // tinta, #0c0d0f = rgb(12, 13, 15) y #ecedef = rgb(236, 237, 239).
  const themes = [
    { colorScheme: "light", background: "rgb(233, 234, 236)", ink: "rgb(12, 13, 15)" },
    { colorScheme: "dark", background: "rgb(20, 21, 23)", ink: "rgb(236, 237, 239)" },
  ] as const;
  for (const theme of themes) {
    await page.emulateMedia({ colorScheme: theme.colorScheme });
    await openPanel(page);
    const colors = await page.evaluate(() => {
      const style = getComputedStyle(document.body);
      return { background: style.backgroundColor, ink: style.color };
    });
    expect(colors, theme.colorScheme).toEqual({ background: theme.background, ink: theme.ink });
    if (theme.colorScheme === "dark") {
      await captura(page, "tema-oscuro");
    }
  }

  // Sin selector de tema: ningún control de la pantalla habla del tema, sean los que sean y los
  // que sean los controles que otras tareas añadan.
  const controls = await page.evaluate(() =>
    [
      ...document.querySelectorAll(
        "button, input, select, textarea, summary, [role=button], [role=switch], [role=checkbox], [role=radio], [role=combobox], [role=menuitem]",
      ),
    ].map((control) =>
      [control.textContent, control.getAttribute("aria-label"), control.getAttribute("title")].join(
        " ",
      ),
    ),
  );
  for (const control of controls) {
    expect(control).not.toMatch(/tema|theme|claro|oscuro|dark|light/i);
  }
  await expect(page.locator("[data-theme]")).toHaveCount(0);

  // Geist, de Fontsource y cargada del propio servidor: con el proxy cerrado no hay otra salida.
  const families = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts]
      .filter((face) => face.status === "loaded")
      .map((face) => face.family);
  });
  expect(families.some((family) => family.replaceAll('"', "") === "Geist")).toBe(true);
  expect(await page.evaluate(() => getComputedStyle(document.body).fontFamily)).toMatch(/^Geist,/);
  expect(foreign).toEqual([]);
});

test("se usa con el teclado, con foco visible y objetivos de 44 px", async ({ page }) => {
  await openPanel(page);

  // Todo lo que se puede enfocar se alcanza con Tab, una vez cada cosa, y al recibir el foco tiene
  // anillo (2 px, sólido) y mide 44 px o más. No se fija cuáles son ni cuántas: se cuentan en la
  // página, así que lo que otras tareas añadan entra en la comprobación sin tocarla.
  const tabbableSelector =
    "a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), summary, [contenteditable=true], [tabindex]:not([tabindex='-1'])";
  const tabbable = await page.evaluate(
    (selector) =>
      [...document.querySelectorAll<HTMLElement>(selector)].filter(
        (element) =>
          element.getClientRects().length > 0 && getComputedStyle(element).visibility !== "hidden",
      ).length,
    tabbableSelector,
  );
  expect(tabbable).toBeGreaterThan(0);
  const visited: number[] = [];
  const failures: string[] = [];
  for (let step = 0; step < tabbable; step++) {
    await page.keyboard.press("Tab");
    const focused = await page.evaluate((selector) => {
      const all = [...document.querySelectorAll<HTMLElement>(selector)].filter(
        (element) =>
          element.getClientRects().length > 0 && getComputedStyle(element).visibility !== "hidden",
      );
      const element = document.activeElement as HTMLElement;
      const style = getComputedStyle(element);
      const box = element.getBoundingClientRect();
      const exact = element.dataset.exact;
      return {
        index: all.indexOf(element),
        name: element.textContent,
        ring: style.outlineStyle === "solid" && style.outlineWidth === "2px",
        big: box.height >= 44 && box.width >= 44,
        // Lo que solo dice un `title` no llega al teclado: con el foco, la hora exacta se ve.
        exactShown:
          exact === undefined || getComputedStyle(element, "::after").content.includes(exact),
      };
    }, tabbableSelector);
    visited.push(focused.index);
    if (!(focused.ring && focused.big && focused.exactShown)) {
      failures.push(`${focused.name}: ${JSON.stringify(focused)}`);
    }
  }
  expect(failures).toEqual([]);
  expect([...visited].sort((a, b) => a - b)).toEqual(
    Array.from({ length: tabbable }, (_, index) => index),
  );

  // Intro en un proyecto lo abre, y las pestañas se alcanzan y se abren con el teclado.
  await page.getByRole("link", { name: "ejemplo/tienda" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`${ORIGIN}/proyecto/ejemplo/tienda/tareas`);
  const tabs = page.getByRole("navigation", { name: "Pestañas del proyecto" }).getByRole("link");
  await tabs.getByText("Decisiones").focus();
  await expect(tabs.getByText("Decisiones")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`${ORIGIN}/proyecto/ejemplo/tienda/decisiones`);

  // «Recargar» con el teclado también pide sin caché.
  await page.getByRole("button", { name: "Recargar" }).focus();
  const [reload] = await Promise.all([
    page.waitForRequest((request) => request.url().endsWith("/api/resumen?recargar=1")),
    page.keyboard.press("Enter"),
  ]);
  expect(reload.method()).toBe("GET");

  // Todo lo que se pulsa mide 44 px o más, también en las pestañas.
  const small = await page.evaluate(() =>
    [...document.querySelectorAll("a, button")]
      .map((element) => ({ name: element.textContent, box: element.getBoundingClientRect() }))
      .filter(({ box }) => box.height < 44 || box.width < 44)
      .map(({ name }) => name),
  );
  expect(small).toEqual([]);
});

test("sin movimiento si el sistema pide reducirlo", async ({ page }) => {
  const duration = () =>
    page.evaluate(() => {
      const styles = [
        getComputedStyle(document.querySelector("button") as Element),
        getComputedStyle(document.querySelector("a.pbtn") as Element),
      ];
      return styles.map((style) => style.transitionDuration);
    });

  await page.emulateMedia({ reducedMotion: "reduce" });
  await openPanel(page);
  expect(await duration()).toEqual(["0s", "0s"]);

  // Y sin la petición, la transición existe: la regla es lo que la apaga, no su ausencia.
  await page.emulateMedia({ reducedMotion: "no-preference" });
  expect(await duration()).toEqual(["0.15s", "0.15s"]);
});

test("a 400 px de ancho no hay desbordamiento horizontal", async ({ page }) => {
  await page.setViewportSize({ width: 400, height: 800 });
  for (const path of ["/", "/proyecto/ejemplo/tienda/especificacion"]) {
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      await openPanel(page, path);
      await expect(page.getByRole("button", { name: "Recargar" })).toBeVisible();
      const widths = await page.evaluate(() => ({
        page: document.documentElement.scrollWidth,
        body: document.body.scrollWidth,
        // Ningún elemento se sale por la derecha.
        outside: [...document.querySelectorAll("body *")]
          .filter((element) => element.getBoundingClientRect().right > window.innerWidth + 0.5)
          .map((element) => `${element.tagName}.${element.className}`),
      }));
      expect(widths, `${path} en ${colorScheme}`).toEqual({ page: 400, body: 400, outside: [] });
    }
  }
  await captura(page, "estrecha");
});
