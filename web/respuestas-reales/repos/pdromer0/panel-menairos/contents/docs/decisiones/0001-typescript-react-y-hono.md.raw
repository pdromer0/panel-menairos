# ADR 0001 — TypeScript con React 19, React Router 8 y Hono 4

- **Estado:** Aceptada
- **Fecha:** 2026-12-30
- **Tipo:** stack
- **Decidido por:** pedro
- **Reversibilidad:** costosa: cambiar el framework de la página o el lenguaje obliga a rehacer las tareas hechas; cambiar la librería del servidor afecta solo al servidor.

## Contexto

El panel es una página web local con un servidor pequeño que lee GitHub con `gh`. Pedro quería
una interfaz rica y vistosa que crezca hacia los gráficos del hito 2. Eligió TypeScript con Vite y
React frente a Python con `uv` y a una página estática. La librería del servidor la decidió el
director, a petición de Pedro (lo técnico que no se nota al usar el panel).

## Decisión

- Plantillas `base` y `typescript-node` (Node 26, TypeScript 7, Vite 8, Vitest, Playwright, Biome).
- Página: React 19 con React Router 8 en modo SPA (`ssr: false`), el framework recomendado por la
  plantilla.
- Servidor: Hono 4 con su adaptador de Node (`@hono/node-server`, serie 2.x), que sirve la página
  construida y la API.
- Markdown: markdown-it con el HTML incrustado desactivado.
- Fuentes: Geist y Geist Mono, servidas en local con Fontsource (`@fontsource/geist` y
  `@fontsource/geist-mono`), sin llamar a Google Fonts.
- Versiones: las más recientes con 7 días o más publicadas, fijadas en `package-lock.json`.

## Alternativas consideradas

Consultadas en el registro de npm el 2026-12-30. Todas son compatibles con Node 26 y TypeScript 7.

- **Python con `uv` (plantilla `python-uv`)** y página propia sin compilación: menos piezas, pero
  interfaz más limitada. Pedro prefirió React.
- **Página estática generada con Python**: la más simple, pero no se pone al día. Descartada.
- **React 19 con React Router 8** ([react-router](https://www.npmjs.com/package/react-router),
  8.5.5 del 2026-12-16; [react](https://www.npmjs.com/package/react)): elegida.
- **Servidor con el módulo `http` de Node, sin librería**: ninguna dependencia, pero el enrutado y
  los errores se escriben a mano.
- **Hono 4** ([hono](https://www.npmjs.com/package/hono), 4.13.28 del 2026-12-22;
  [@hono/node-server](https://www.npmjs.com/package/@hono/node-server), 2.1.13 del 2026-12-15, de la
  serie 2.x, que admite Hono 4 (la 1.x es de mantenimiento);
  requieren Node ≥ 22.12): elegida. Hono 5.0.7 salió el 2026-12-30 y no tiene aún 7 días.
- **Fastify 5** ([fastify](https://www.npmjs.com/package/fastify), 5.12.10): más completo y más
  pesado para unas pocas rutas de lectura.
- **Markdown con marked** ([marked](https://www.npmjs.com/package/marked)) frente a
  **markdown-it** ([markdown-it](https://www.npmjs.com/package/markdown-it), 15.2.0 del
  2026-12-21): markdown-it trae el HTML incrustado desactivado por defecto.

## Consecuencias

- Las dependencias (React, React Router, Hono, markdown-it, las fuentes de Fontsource y sus tipos) entran con
  `/preparar-entorno`, antes del primer commit: ninguna tarea añade dependencias.
- Las sesiones pueden leer la documentación de react.dev, reactrouter.com, hono.dev y
  markdown-it (`sesion.dominios_documentacion`).
- Los tests no llaman a GitHub: el servidor lee respuestas grabadas (`diseno.md`, «Entornos»).
