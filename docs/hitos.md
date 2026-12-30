# panel-menairos — hitos

> **Estado:** borrador (2026-12-30). Un `##` por hito, con sus cuatro `###` fijos.

## Vista general

| Hito | Objetivo |
| --- | --- |
| 0 · Entorno | El repositorio, las plantillas, las dependencias y la automatización de Menairos (`/preparar-entorno`) |
| 1 · Lo que me toca y cómo va cada proyecto | Una pantalla local, de solo lectura, con lo que espera de Pedro y el estado, los documentos y las decisiones de cada proyecto |
| 2 · Consumos, errores y recomendaciones | Analizar el gasto de sesiones, los fallos y proponer mejoras para Menairos (se especifica al cerrar el hito 1) |

## Hito 1 — Lo que me toca y cómo va cada proyecto

### Objetivo

Pedro abre el panel en su PC y sabe en segundos qué le toca en todos sus proyectos de Menairos
(con la orden lista para copiar) y cómo va cada uno: su hito, sus tareas, sus documentos del
director, el extracto de su especificación, sus decisiones y sus hitos cerrados. Todo de solo
lectura, leído de GitHub con su sesión de `gh`.

### Contenido

1. Servidor local y lectura de GitHub: puerto, seguridad, lista de repos, caché y respuestas
   grabadas para las pruebas.
2. Página base con el aspecto de la maqueta A: estructura, temas, recarga y estados de carga.
3. Lo que le toca a Pedro: los siete tipos, sus órdenes, la escala de tiempo y el filtro.
4. Proyectos: hito en curso, tareas, issues, PRs e hitos cerrados.
5. Documentos del director, extracto de la especificación y ADR.
6. Prueba del director: Pedro y el director usan el panel con sus repos reales.

### Criterios de salida

- Las cinco tareas de construcción fusionadas, con `lint`, `typecheck`, `test`, `build` y
  `test:e2e` en verde.
- Con los repos reales de Pedro, el panel muestra todo lo que le espera y nada que ya esté
  resuelto (0 omisiones y 0 falsos en la «Prueba del director»).
- Ninguna petición del panel a GitHub escribe nada (comprobado por tests).
- Las órdenes copiadas se pegan y funcionan sin editarlas.
- Pedro da por bueno el aspecto en los dos temas y cierra la «Prueba del director».

### Demo funcional

1. ✅ La suite pasa sin red ni `gh`, con respuestas grabadas: lint, tipos, tests unitarios, build
   y pruebas de Playwright.
2. ✅ El servidor no responde fuera de `127.0.0.1`, rechaza otro `Host` y cualquier método que no
   sea `GET`.
3. 👁 Pedro arranca el panel con su lista real y ve lo que le toca, de lo que más espera a lo que
   menos, con la escala de tiempo y el filtro por proyecto.
4. 👁 Pedro copia la orden de un elemento y la lanza en su terminal sin editarla.
5. 👁 Pedro elige un proyecto y recorre sus tareas, documentos, especificación, decisiones e
   hitos cerrados.
6. 👁 Pedro pulsa «Recargar» tras un cambio en GitHub y el panel lo refleja.
7. 👁 El aspecto es el de la maqueta A, en claro y en oscuro.

## Hito 2 — Consumos, errores y recomendaciones

### Objetivo

Pedro ve cuánto gasta cada proyecto y cada hito en sesiones y tokens, qué falla y con qué
frecuencia, y recibe recomendaciones concretas para mejorar Menairos.

### Contenido

Se especifica al cerrar el hito 1 (`/crear-spec --siguiente`): métricas de los comentarios de la
App, intentos fallidos y sus motivos, ejecuciones fallidas de Actions y las métricas de los
informes de cierre.

### Criterios de salida

Se fijan al especificarlo.

### Demo funcional

1. 👁 Se fija al especificarlo: Pedro ve el gasto y los fallos de un proyecto real.
