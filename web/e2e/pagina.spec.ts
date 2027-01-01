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

/** Where the page is, and the furthest it can go. */
const scrollOf = (page: Page) =>
  page.evaluate(() => ({
    y: window.scrollY,
    max: document.documentElement.scrollHeight - window.innerHeight,
  }));

/**
 * H-05: elegir una pestaña no mueve la página, en ordenador ni en 400 px. Solo puede cambiar de sitio si el
 * documento se acorta y ya no da para tanto desplazamiento: entonces se queda en el máximo.
 */
async function checkChoosingATabDoesNotMove(page: Page, name: string) {
  const heading = page.locator(".det h2");
  const before = await scrollOf(page);
  await page
    .getByRole("navigation", { name: "Pestañas del proyecto" })
    .getByRole("link", { name: "Decisiones" })
    .click();
  await expect(page).toHaveURL(`${ORIGIN}/proyecto/${name}/decisiones`);
  const after = await scrollOf(page);
  expect(after.y).toBe(Math.min(before.y, after.max));
  await expect(heading).toBeInViewport();
}

/**
 * H-05, en 400 px: el detalle va debajo de la lista de proyectos. Elegir el primero de la columna y el último
 * lleva la página, en un solo movimiento (sin ir y venir), hasta el principio de su detalle, que queda dentro
 * de la pantalla; elegir una pestaña después no la mueve.
 */
async function checkChoosingGoesToTheDetail(page: Page) {
  await openPanel(page);
  const links = page.locator(".plist a.pbtn");
  const names = (await links.allTextContents()) as string[];
  expect(
    names.length,
    "hacen falta tres proyectos para elegir otro que no sea ninguno de los dos",
  ).toBeGreaterThan(2);
  // Se empieza en uno de en medio: el primero y el último son distintos del elegido.
  const middle = names[1] as string;
  await openPanel(page, `/proyecto/${middle}/tareas`);
  const heading = page.locator(".det h2");
  await expect(heading).toHaveText(middle);
  // Lo que se mueve la página desde aquí, en orden.
  await page.evaluate(() => {
    const moves: number[] = [];
    (window as unknown as { moves: number[] }).moves = moves;
    window.addEventListener("scroll", () => moves.push(window.scrollY));
  });
  for (const link of [links.first(), links.last()]) {
    const name = (await link.textContent()) as string;
    expect(name).not.toBe(await heading.textContent());
    // Desde la lista: el proyecto a la vista y el detalle, debajo de todos.
    await link.evaluate((element) => element.scrollIntoView({ block: "center" }));
    await page.evaluate(() => {
      (window as unknown as { moves: number[] }).moves.length = 0;
    });
    await link.click();
    await expect(page).toHaveURL(`${ORIGIN}/proyecto/${name}/tareas`);
    await expect(heading).toHaveText(name);
    await expect(heading).toBeInViewport({ ratio: 1 });
    // Ya no se mueve más, y lo que se movió fue en una sola dirección (hacia el detalle, hacia abajo).
    await page.waitForTimeout(300);
    const moves = await page.evaluate(() => (window as unknown as { moves: number[] }).moves);
    expect(moves.length, `${name}: la página tiene que moverse hasta su detalle`).toBeGreaterThan(
      0,
    );
    expect(moves, `${name}: un solo movimiento`).toEqual([...moves].sort((a, b) => a - b));
    await checkChoosingATabDoesNotMove(page, name);
    await page.getByRole("link", { name: "Tareas", exact: true }).click();
    await expect(page).toHaveURL(`${ORIGIN}/proyecto/${name}/tareas`);
  }
}

/**
 * H-05: en ordenador, elegir un proyecto o una pestaña no mueve la página y el detalle sigue a la vista, a
 * su lado. Se deja la página desplazada (el último proyecto de la columna arriba de la ventana) y se elige
 * otro proyecto y otra pestaña. La página solo puede cambiar de sitio si el documento se acorta y ya no da
 * para tanto desplazamiento: entonces se queda en el máximo.
 */
async function checkChoosingDoesNotMove(page: Page) {
  await openPanel(page, "/proyecto/ejemplo/tienda/tareas");
  const heading = page.locator(".det h2");
  await expect(heading).toHaveText("ejemplo/tienda");
  const last = page.locator(".plist a.pbtn").last();
  const name = (await last.textContent()) as string;
  expect(name).not.toBe("ejemplo/tienda");
  await last.evaluate((element) => element.scrollIntoView({ block: "start" }));
  const before = await scrollOf(page);
  expect(before.y, "la página tiene que estar desplazada para que la prueba valga").toBeGreaterThan(
    0,
  );
  await expect(heading).toBeInViewport();

  await last.click();
  await expect(page).toHaveURL(`${ORIGIN}/proyecto/${name}/tareas`);
  await expect(heading).toHaveText(name);
  const afterProject = await scrollOf(page);
  expect(afterProject.y).toBe(Math.min(before.y, afterProject.max));
  await expect(heading).toBeInViewport();

  await checkChoosingATabDoesNotMove(page, name);
}

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/**
 * H-06: con nueve cosas que esperan casi lo mismo, ninguna etiqueta de la escala tapa a otra, ninguna se sale
 * de la escala ni se corta, y cada una se puede pulsar (con el ratón, que es lo que comprueba Playwright:
 * antes de pulsar mira que nada más reciba el clic) y lleva a su elemento de la lista.
 */
async function checkNineLabelsDoNotCover(page: Page) {
  await openPanel(page);
  const scale = page.getByRole("navigation", { name: "Lo que espera, por tiempo" });
  const needles = scale.getByRole("link");
  await expect(needles).toHaveCount(9);
  const measured = await scale.evaluate((nav) => {
    const box = (element: Element): Box => {
      const { left, right, top, bottom } = element.getBoundingClientRect();
      return { left, right, top, bottom };
    };
    const labels = [...nav.querySelectorAll(".needle b")];
    // Every box is measured before anything is scrolled, so they all are of the same moment.
    const result = {
      scale: box(nav),
      labels: labels.map((label) => ({
        text: label.textContent,
        box: box(label),
        cut: label.scrollWidth > label.clientWidth,
        hit: false,
      })),
    };
    // What is at the middle of each label: its own needle, or something else. A point outside the window
    // has nothing, so each label is brought into view first.
    for (const [index, label] of labels.entries()) {
      label.scrollIntoView({ block: "center" });
      const { left, right, top, bottom } = label.getBoundingClientRect();
      const found = document.elementFromPoint((left + right) / 2, (top + bottom) / 2);
      (result.labels[index] as { hit: boolean }).hit =
        found?.closest(".needle") === label.closest(".needle");
    }
    return result;
  });
  expect(measured.labels).toHaveLength(9);
  for (const [index, label] of measured.labels.entries()) {
    expect(label.cut, `${label.text} cortada`).toBe(false);
    expect(label.hit, `${label.text} tapada por otra marca`).toBe(true);
    expect(label.box.left, `${label.text} se sale por la izquierda`).toBeGreaterThanOrEqual(
      measured.scale.left - 0.5,
    );
    expect(label.box.right, `${label.text} se sale por la derecha`).toBeLessThanOrEqual(
      measured.scale.right + 0.5,
    );
    for (const other of measured.labels.slice(index + 1)) {
      const apart =
        label.box.right <= other.box.left ||
        other.box.right <= label.box.left ||
        label.box.bottom <= other.box.top ||
        other.box.bottom <= label.box.top;
      expect(apart, `${label.text} y ${other.text} se tapan`).toBe(true);
    }
  }
  // Y cada una se pulsa y lleva a su elemento de la lista.
  for (let index = 0; index < 9; index += 1) {
    await needles.nth(index).click();
    await expect(page).toHaveURL(`${ORIGIN}/#toca-${index}`);
    await expect(page.locator(`#toca-${index}`)).toBeInViewport();
  }
}

test("la cabecera, «Recargar», un repo con error y las direcciones", async ({ page }) => {
  const foreign = watchForeignRequests(page);
  await openPanel(page);
  const homeHeadline = (await page.locator("#headline-title").textContent()) as string;
  expect(homeHeadline).toMatch(/^(Te tocan? |Nada te espera)/);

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

  // Elegir un proyecto enseña el suyo: sus tareas, las que dice el servidor, una fila por cada una.
  const answer = async (repo: string) =>
    page.evaluate(
      async (name) =>
        (await (await fetch(`/api/proyectos/${name}`)).json()) as {
          tasks: { id: string }[];
          closed: { version: string }[];
        },
      repo,
    );
  const tienda = await answer("ejemplo/tienda");
  expect(tienda.tasks.length).toBeGreaterThan(0);
  await expect(page.getByRole("heading", { level: 2, name: "ejemplo/tienda" })).toBeVisible();
  await expect(page.getByRole("table").getByRole("row")).toHaveCount(tienda.tasks.length + 1);
  await page.getByRole("link", { name: "ejemplo/recetas" }).click();
  await expect(page).toHaveURL(`${ORIGIN}/proyecto/ejemplo/recetas/tareas`);
  await expect(page.getByRole("heading", { level: 2, name: "ejemplo/recetas" })).toBeVisible();

  // Abrir esa dirección de golpe enseña lo mismo; y los hitos cerrados, uno por release que cierra.
  await openPanel(page, "/proyecto/ejemplo/tienda/tareas");
  await expect(page.getByRole("heading", { level: 2, name: "ejemplo/tienda" })).toBeVisible();
  await expect(page.getByRole("table").getByRole("row")).toHaveCount(tienda.tasks.length + 1);
  await expect(page.getByRole("link", { name: "ejemplo/tienda" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  // H-04: la dirección de un proyecto enseña la misma pantalla que `/`: lo que le toca arriba (titular,
  // filtro, escala y lista) y los proyectos debajo.
  await expect(page.locator("#headline-title")).toHaveText(homeHeadline);
  await expect(page.getByRole("group", { name: "Filtrar por proyecto" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Lo que espera, por tiempo" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Lo que te toca" })).toBeVisible();
  const above = (await page.locator("#headline-title").boundingBox()) as { y: number };
  const below = (await page.getByRole("navigation", { name: "Proyectos" }).boundingBox()) as {
    y: number;
  };
  expect(above.y).toBeLessThan(below.y);
  // H-05, en ordenador (1280 px): elegir un proyecto o una pestaña no mueve la página.
  await checkChoosingDoesNotMove(page);
  await openPanel(page, "/proyecto/ejemplo/tienda/cerrados");
  if (tienda.closed.length === 0) {
    await expect(page.getByText("Aún no hay hitos cerrados")).toBeVisible();
  } else {
    await expect(page.locator(".cerr .version")).toHaveText(tienda.closed.map((c) => c.version));
  }

  // Las cinco pestañas de un proyecto, cada una con su dirección y su contenido (T-05).
  const tabs = page.getByRole("navigation", { name: "Pestañas del proyecto" });
  const tab = async (name: string, slug: string) => {
    await tabs.getByRole("link", { name }).click();
    await expect(page).toHaveURL(`${ORIGIN}/proyecto/ejemplo/tienda/${slug}`);
    await expect(tabs.getByRole("link", { name })).toHaveAttribute("aria-current", "page");
  };
  await tab("Tareas", "tareas");
  await expect(page.getByRole("table").getByRole("row")).toHaveCount(tienda.tasks.length + 1);

  // Documentos: los del director que existen, en su orden; abre el siguiente paso, formateado.
  await tab("Documentos", "documentos");
  const documents = page.getByRole("list", { name: "Documentos del director" }).getByRole("button");
  await expect(documents).toHaveText([
    "Acuerdo",
    "Niveles",
    "Decisiones",
    "Siguiente paso",
    "Hallazgos",
  ]);
  const next = page.getByRole("article", { name: "Siguiente paso" });
  await expect(next).toBeVisible();
  await expect(next.getByRole("heading", { level: 3, name: "Siguiente paso" })).toBeVisible();
  await expect(next).not.toContainText("# Siguiente paso");
  await expect(next.getByRole("link", { name: "Ver en GitHub" })).toHaveAttribute(
    "href",
    "https://github.com/ejemplo/tienda/blob/director/docs/director/siguiente.md",
  );
  await captura(page, "documentos");
  await documents.filter({ hasText: "Acuerdo" }).click();
  await expect(page.getByRole("article", { name: "Acuerdo" })).toBeVisible();

  // Especificación: lo que dice el detalle del hito en curso, tal cual, con el enlace a la completa.
  await tab("Especificación", "especificacion");
  await expect(page.getByRole("heading", { level: 3, name: "Objetivo" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 3, name: "Criterios de salida" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 3, name: "Validación funcional" })).toBeVisible();
  await expect(page.locator(".spec")).toContainText(
    "Cobrar los pedidos con tarjeta y guardar el recibo.",
  );
  await expect(page.getByRole("link", { name: "Ver en GitHub" })).toHaveAttribute(
    "href",
    "https://github.com/ejemplo/tienda/blob/HEAD/docs/specs/hito-2.md",
  );

  // Decisiones: los ADR del más reciente al más antiguo; al elegir uno se lee entero.
  await tab("Decisiones", "decisiones");
  const adrs = page.getByRole("list", { name: "Decisiones del proyecto" }).getByRole("button");
  await expect(adrs).toHaveCount(2);
  await expect(adrs.nth(0)).toContainText("ADR 0002");
  await expect(adrs.nth(1)).toContainText("ADR 0001");
  await adrs.nth(1).click();
  await expect(page.getByRole("article", { name: "ADR 0001 — Node con PostgreSQL" })).toContainText(
    "La tienda necesita guardar pedidos y productos.",
  );

  // Hitos cerrados, y las direcciones de las cinco se abren de golpe.
  await tab("Hitos cerrados", "cerrados");
  await expect(page.locator(".cerr .version").first()).toBeVisible();
  for (const slug of ["tareas", "documentos", "especificacion", "decisiones", "cerrados"]) {
    await openPanel(page, `/proyecto/ejemplo/tienda/${slug}`);
    await expect(tabs.locator('a[aria-current="page"]')).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 2, name: "ejemplo/tienda" })).toBeVisible();
  }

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

  // Sin movimiento si el sistema pide reducirlo (va aquí para no pasar de cinco flujos).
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

test("a 400 px de ancho no hay desbordamiento horizontal", async ({ page }) => {
  await page.setViewportSize({ width: 400, height: 800 });
  for (const path of [
    "/",
    "/proyecto/ejemplo/tienda/tareas",
    "/proyecto/ejemplo/tienda/cerrados",
    "/proyecto/ejemplo/tienda/especificacion",
    "/proyecto/ejemplo/tienda/documentos",
    "/proyecto/ejemplo/tienda/decisiones",
  ]) {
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

  // H-05, en 400 px: la lista de proyectos va sobre el detalle; elegir un proyecto lleva la página a su
  // detalle y elegir una pestaña no la mueve.
  await checkChoosingGoesToTheDetail(page);
});

interface TocaJson {
  repo: string;
  since: string;
  shortReference: string;
  command: string | null;
}

test("lo que le toca a Pedro: filtro, escala y «Copiar»", async ({ page, context }) => {
  // La hora de la página, fija: lo que espera cada cosa se calcula contra ella.
  const fixed = Date.parse("2026-12-30T12:00:00Z");
  await page.clock.setFixedTime(fixed);
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);

  await openPanel(page);
  // Lo que dice el servidor de los tests es lo que la página tiene que enseñar.
  const toca = await page.evaluate(
    async () => ((await (await fetch("/api/resumen")).json()) as { toca: TocaJson[] }).toca,
  );
  expect(toca.length).toBeGreaterThan(2);
  const byRepo = (repo: string) => toca.filter((item) => item.repo === repo);
  const withItems = [...new Set(toca.map((item) => item.repo))];
  const project = withItems.find((repo) => byRepo(repo).length >= 2) as string;
  expect(project).toBeDefined();

  const headline = page.locator("#headline-title");
  await expect(headline).toHaveText(`Te tocan ${toca.length} cosas`);
  const list = page.getByRole("list", { name: "Lo que te toca" });
  await expect(list.getByRole("listitem")).toHaveCount(toca.length);
  await captura(page, "lo-que-te-toca");

  // Cada cosa lleva lo que lleva esperando, contra la hora fija de la página.
  const minutes = (since: string) => Math.floor((fixed - Date.parse(since)) / 60_000);
  const waited = (since: string) => {
    const total = minutes(since);
    if (total < 60) return `${Math.max(total, 0)} min`;
    if (total < 1440) return `${Math.floor(total / 60)} h`;
    return `${Math.floor(total / 1440)} d`;
  };
  const times = await list.locator(".waited").allTextContents();
  expect(times).toEqual(toca.map((item) => waited(item.since)));

  // La escala: una marca por cosa, enlazada con su elemento de la lista; la marca activa la lleva allí.
  const scale = page.getByRole("navigation", { name: "Lo que espera, por tiempo" });
  const needles = scale.getByRole("link");
  await expect(needles).toHaveCount(toca.length);
  await expect(needles.first()).toHaveText(toca[0]?.shortReference as string);
  const target = (await needles.last().getAttribute("href")) as string;
  await needles.last().focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(`${ORIGIN}/${target}`);
  await expect(page.locator(target)).toBeInViewport();
  await page.goto("/");
  await expect(headline).toBeVisible();

  // El filtro: «Todos» más cada proyecto con su cuenta; elegir uno lo pone en la dirección.
  const filter = page.getByRole("group", { name: "Filtrar por proyecto" });
  await expect(filter.getByRole("button", { name: `Todos ${toca.length}` })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await filter.getByRole("button", { name: `${project} ${byRepo(project).length}` }).click();
  await expect(page).toHaveURL(`${ORIGIN}/?proyecto=${encodeURIComponent(project)}`);
  await expect(headline).toHaveText(`Te tocan ${byRepo(project).length} en ${project}`);
  await expect(list.getByRole("listitem")).toHaveCount(byRepo(project).length);
  await expect(needles).toHaveCount(byRepo(project).length);

  // Atrás vuelve a Todos; una dirección con un proyecto que no se puede filtrar pierde el filtro y,
  // al sustituir esa dirección, atrás no vuelve a ella.
  await page.goBack();
  await expect(page).toHaveURL(`${ORIGIN}/`);
  await expect(headline).toHaveText(`Te tocan ${toca.length} cosas`);
  await page.goto("/?proyecto=ejemplo/no-existe");
  await expect(page).toHaveURL(`${ORIGIN}/`);
  await expect(headline).toHaveText(`Te tocan ${toca.length} cosas`);

  // «Copiar»: copia la orden exacta; «Copiada» vuelve a «Copiar» al pasar el momento.
  const order = list
    .getByRole("listitem")
    .filter({ has: page.locator(".order") })
    .first();
  const command = (await order.locator("code").textContent()) as string;
  expect(command).not.toBe("");
  const copy = order.getByRole("button", { name: /^(Copiar|Copiada)$/ });
  await expect(copy).toHaveText("Copiar");
  await copy.click();
  await expect(copy).toHaveText("Copiada");
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(command);
  await expect(copy).toHaveText("Copiar", { timeout: 4000 });

  // Y si el portapapeles falla: avisa y sigue en «Copiar».
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: () => Promise.reject(new Error("denegado")) },
    });
  });
  await copy.click();
  await expect(order.getByText(/No se pudo copiar/)).toBeVisible();
  await expect(copy).toHaveText("Copiar");

  // H-06: nueve cosas que esperan casi lo mismo (30 min, con segundos de diferencia). Se cambia lo que
  // dice el servidor, no la página: a 1280 y a 400 px de ancho, ninguna etiqueta tapa a otra.
  const real = await page.evaluate(
    async () => (await (await fetch("/api/resumen")).json()) as { toca: Record<string, unknown>[] },
  );
  const nine = Array.from({ length: 9 }, (_, index) => ({
    ...(real.toca[0] as Record<string, unknown>),
    shortReference: `T-0${index + 1}`,
    reference: `T-0${index + 1} · #${index + 1}`,
    url: `https://github.com/ejemplo/tienda/issues/${index + 1}`,
    since: new Date(fixed - 30 * 60_000 - index * 1000).toISOString(),
  }));
  await page.route("**/api/resumen**", (route) => route.fulfill({ json: { ...real, toca: nine } }));
  await checkNineLabelsDoNotCover(page);
  await page.setViewportSize({ width: 400, height: 800 });
  await checkNineLabelsDoNotCover(page);
});
