# Hito 1 — Lo que me toca y cómo va cada proyecto

> **Estado:** borrador (2026-12-30). Tareas: `hito-1.tareas.yaml`. Objetivo,
> criterios de salida y demo funcional: `../hitos.md`.

## Objetivo

Un panel local y de solo lectura que reúne en una pantalla lo que Menairos y el director esperan
de Pedro, con la orden lista para copiar, y cómo va cada uno de sus proyectos: hito en curso,
tareas, documentos del director, extracto de la especificación, decisiones e hitos cerrados.

Lo que ve el usuario está en `../producto.md` (CU-01 a CU-10); el servidor, el intérprete, el
contrato de la API y el aspecto, en `../diseno.md`. La referencia visual de todas las tareas es
`../maquetas/propuesta-a.html` (la B no se usa).

Comunes a todas las tareas:

- **Nunca se llama a GitHub en los tests ni en CI.** Todo se prueba con respuestas grabadas
  (`PANEL_RESPUESTAS`, ver «Servidor y lectura de GitHub»).
- **Ninguna tarea añade dependencias:** las de la página y el servidor entran con el entorno
  (`../diseno.md`, «Stack»).
- **Datos de ejemplo inventados** (repos `ejemplo/…`), como en la maqueta: nada de Pedro.

## Servidor y lectura de GitHub

El servidor local de `../diseno.md` («Servidor local»): puerto, `Host`, solo `GET`, caché,
lectura en paralelo y lista de repos (`../diseno.md`, «Datos»).

**Lectura de GitHub.** Una sola pieza ejecuta `gh api` y nada más llama a GitHub. Solo admite
métodos de lectura: cualquier intento de otro método falla antes de ejecutar nada. Los fallos de
`gh` se traducen a los códigos del contrato:

| Situación | Código |
| --- | --- |
| `gh` no está instalado | `gh-no-instalado` |
| `gh` no tiene sesión | `gh-sin-sesion` |
| El repo no existe o no se puede ver | `repo-no-encontrado` |
| Sin red, tiempo agotado u otro fallo | `github-no-responde` |

**Respuestas grabadas.** Con la variable `PANEL_RESPUESTAS=CARPETA`, el servidor no ejecuta `gh`:
lee cada respuesta de un fichero de esa carpeta, según la ruta de la API de GitHub que habría
pedido. Si falta el fichero de una ruta, es como `github-no-responde`. El repositorio incluye un
juego de respuestas grabadas, inventadas, con la forma de Menairos 3.2.1 (sección siguiente), que
cubre cada tipo de «lo que le toca a Pedro», un proyecto sin hito en curso, uno sin rama
`director`, uno con un formato que no se reconoce y un ADR.

### Estados de una lectura

| Estado | Llega una petición | `gh` responde bien | `gh` falla | Pasan 5 minutos | Se pide recargar |
| --- | --- | --- | --- | --- | --- |
| Sin leer | Lee GitHub; pasa a Leyendo | Se ignora; sigue en Sin leer | Se ignora; sigue en Sin leer | No pasa nada; sigue en Sin leer | Lee GitHub; pasa a Leyendo |
| Leyendo | Espera la misma lectura, sin repetirla; sigue en Leyendo | Guarda el resultado y la hora; pasa a En caché | Guarda el error; pasa a Con error | No pasa nada; sigue en Leyendo | Espera la misma lectura; sigue en Leyendo |
| En caché | Responde con lo guardado; sigue en En caché | Se ignora; sigue en En caché | Se ignora; sigue en En caché | Descarta lo guardado; pasa a Sin leer | Descarta lo guardado y lee; pasa a Leyendo |
| Con error | Responde con el error; sigue en Con error | Se ignora; sigue en Con error | Se ignora; sigue en Con error | Descarta el error; pasa a Sin leer | Lee GitHub; pasa a Leyendo |

## Formatos de Menairos 3.2.1

Lo que el intérprete reconoce, tal como lo deja Menairos 3.2.1. Solo vale lo de la App
(`menairos-agente[bot]`, tipo `Bot`); lo demás se ignora.

- **Etiquetas:** `necesita-pedro` (escalado, en issue o PR), `aprobado-pedro` (en un PR),
  `en-curso` (issue de una tarea en marcha), `critica`, `modo:manual`, `modo:automatico`,
  `modo:didactico`, `tipo:*`, `area:*`.
- **Issue de tarea:** título `T-NN · título`; su cuerpo acaba en la línea
  `<!-- menairos:tarea=T-NN hito=N [modo=…] huella=… -->`.
- **Milestone del hito:** título `Hito N — título` (o `Hito N.1 — Corrección`); publicado si su
  descripción lleva `<!-- menairos:publicado hito=N huella=HEX16 -->`.
- **Marca de un comentario o cuerpo de la App** (primera línea, entera):
  `<!-- menairos:comentario tipo=K hito=N tarea=T-NN|cierre papel=R intento=I ejecucion=E huella=HEX16 -->`.
  `K` es uno de `sesion`, `escalado`, `metricas`, `fallo`, `revision`, `reserva`, `fusion`,
  `seguimiento`, `aviso`, `lanzamiento`, `recordatorio`.
- **Issue de seguimiento:** se reconoce por la marca con `tipo=seguimiento`, `tarea=cierre` y
  `papel=seguimiento` en la primera línea del cuerpo, nunca por el título
  (`Seguimiento del hito N`). Debajo, `### Seguimiento del hito N` y la tabla:

  ```text
  | Tarea | Estado | Paso | Sesiones | Tiempo |
  | --- | --- | --- | ---: | ---: |
  | T-01 · #114 | hecha | PR #118 fusionado | 2 | 0:09:50 |
  ```

  Estados: `pendiente`, `en curso`, `en revisión`, `esperando a Pedro`, `local pendiente`, `hecha`.
  El paso `lista` es el de una tarea que podría empezar. Después, `### Avisos` con una lista.
- **Checks de un PR de la App:** `politica` y `revision` (de la App), `ci` y, si lo hay, CodeQL.
  Un `politica` retenido acaba en `failure` con un título que empieza por «Retenido».
- **Cierre:** rama `chore/hN-cierre`, PR `chore: cierre del hito N`; al cerrar, etiqueta y release
  `vX.Y.Z` cuyo cuerpo empieza por `Cierre del hito N: título`.
- **Pausa:** la variable de Actions `MENAIROS_PAUSA` con valor `1`.
- **Rama `director`:** `docs/director/` con `acuerdo.md`, `niveles.md`, `decisiones.md`,
  `siguiente.md`, `hallazgos.md` (si los hay) y `seguimiento.json` (`limite_sesiones`). En
  `siguiente.md`, la línea `- **Esperando a Pedro:** pregunta` solo existe si hay pregunta.
- **ADR:** `docs/decisiones/NNNN-titulo.md`, con las líneas de metadatos de la plantilla de ADR de
  Menairos 3.2.1 (sirve de ejemplo `docs/decisiones/0001-typescript-react-y-hono.md` de este
  repositorio); un ADR sin esas líneas da el aviso de formato no reconocido.

## Página base

La página de `../diseno.md` («Aspecto»), con React Router en modo SPA:

- **Rutas:** `/` (todo) y `/proyecto/DUEÑO/REPO/PESTAÑA`, con `PESTAÑA` una de `tareas`,
  `documentos`, `especificacion`, `decisiones` y `cerrados`. El filtro de lo que le toca va en la
  dirección (`?proyecto=DUEÑO/REPO`), así que se puede guardar y volver atrás. Una ruta que no
  existe lleva a `/`.
- **Cabecera:** «Panel Menairos», «Leído de GitHub hace …» (con la hora exacta al pasar por
  encima) y el botón «Recargar», que pide `/api/resumen?recargar=1`.
- **Avisos por repo:** el repo que no se pudo leer sale en una línea con su código y un texto
  para Pedro; los demás se ven igual.
- **Sin lista de repos:** explica dónde va el fichero y su formato, con un ejemplo.

### Estados de la pantalla

| Estado | Se abre la página | Llegan los datos | Llega sin repos en la lista | Falla la carga | Se pulsa «Recargar» |
| --- | --- | --- | --- | --- | --- |
| Vacía | Pide los datos; pasa a Cargando | Se ignora; sigue en Vacía | Se ignora; sigue en Vacía | Se ignora; sigue en Vacía | Pide los datos; pasa a Cargando |
| Cargando | Se ignora; sigue en Cargando | Muestra lo que le toca y los proyectos; pasa a Con datos | Muestra cómo crear la lista; pasa a Vacía | Muestra el motivo y «Reintentar»; pasa a Con error | Se ignora; sigue en Cargando |
| Con datos | Pide los datos; pasa a Cargando | Se ignora; sigue en Con datos | Se ignora; sigue en Con datos | Se ignora; sigue en Con datos | Mantiene lo que se ve, marca «Recargando…» y pide los datos sin caché; pasa a Recargando |
| Recargando | Se ignora; sigue en Recargando | Sustituye lo que se ve; pasa a Con datos | Muestra cómo crear la lista; pasa a Vacía | Mantiene lo que se ve y avisa del fallo; pasa a Con datos | Se ignora; sigue en Recargando |
| Con error | Pide los datos; pasa a Cargando | Se ignora; sigue en Con error | Se ignora; sigue en Con error | Se ignora; sigue en Con error | Pide los datos; pasa a Cargando |

«Reintentar», en Con error, hace lo mismo que «Recargar».

## Lo que le toca a Pedro

Los siete tipos, cuándo aparecen, desde cuándo esperan y su orden están en `../diseno.md`
(«Intérprete de Menairos 3.2.1»). En la pantalla, como en la maqueta A:

- **Titular:** «Te tocan N cosas» (con un proyecto filtrado, «Te tocan N en PROYECTO»; con una
  sola, en singular; con ninguna, «Nada te espera»), y debajo la que más lleva esperando.
- **Filtro por proyecto:** «Todos» y cada proyecto con algo pendiente, con su cuenta. Elegir uno
  cambia el titular, la escala y la lista.
- **Escala de tiempo:** de 10 minutos a 3 días (escala logarítmica); cada elemento es una marca en
  el sitio de lo que lleva esperando, con su referencia; lo de menos de 10 minutos va al principio
  y lo de más de 3 días, al final. Pulsar una marca lleva a su elemento de la lista.
- **Lista:** de lo que más espera a lo que menos; cada elemento con su tipo, qué hacer, proyecto,
  referencia con enlace, tiempo esperando, orden, botón «Copiar» (que pasa a «Copiada» un momento)
  y nota. Sin orden, la nota dice por qué.
- **Tiempo esperando:** en minutos por debajo de una hora, en horas por debajo de un día y en días
  desde ahí («40 min», «5 h», «2 d»).

## Proyectos

Cada repo de la lista es un proyecto, en el orden de la lista. A la izquierda, cada uno con su
nombre, su hito en curso, una barra con un tramo por tarea según su estado y cuántas cosas le
tocan a Pedro; a la derecha, el detalle del elegido (el primero, si no se ha elegido ninguno):
nombre, hito, tareas hechas de las totales, sesiones gastadas frente al límite (si el director
tiene `seguimiento.json`) y enlaces a sus issues y PRs.

- **Tareas:** las filas del issue de seguimiento del hito en curso, con su título, estado, paso,
  sesiones, tiempo y enlaces a su issue y a su PR (si lo hay). «esperando a Pedro» va en el color
  de acento.
- **Hitos cerrados:** de las releases `vX.Y.Z` de cierre, de la más reciente a la más antigua:
  versión, número y título del hito, fecha y enlace. Sin ninguna, «Aún no hay hitos cerrados».
- **Sin hito en curso:** el detalle lo dice y muestra los hitos cerrados.
- **Con un formato no reconocido:** el aviso «Formato de Menairos no reconocido» con lo que falló.

### Estados del detalle de un proyecto

| Estado | Se elige el proyecto | Llegan los datos | Llega sin hito en curso | Falla la carga | Se pulsa «Reintentar» | Llega un resumen nuevo |
| --- | --- | --- | --- | --- | --- | --- |
| Vacía | Pide el detalle; pasa a Cargando | Se ignora; sigue en Vacía | Se ignora; sigue en Vacía | Se ignora; sigue en Vacía | Se ignora; sigue en Vacía | Si hay proyectos, pide el del primero y pasa a Cargando; si no, sigue en Vacía |
| Cargando | Pide el del nuevo y descarta el anterior; sigue en Cargando | Muestra el detalle; pasa a Con datos | Lo dice y muestra los hitos cerrados; pasa a Con datos | Muestra el motivo y «Reintentar»; pasa a Con error | Se ignora; sigue en Cargando | Descarta la respuesta anterior; si el proyecto sigue en la lista, lo pide de nuevo y, si no, pide el del primero; sigue en Cargando (sin proyectos, pasa a Vacía) |
| Con datos | Pide el detalle; pasa a Cargando | Se ignora; sigue en Con datos | Se ignora; sigue en Con datos | Se ignora; sigue en Con datos | Se ignora; sigue en Con datos | Si el proyecto sigue en la lista, lo pide de nuevo y, si no, pide el del primero; pasa a Cargando (sin proyectos, pasa a Vacía) |
| Con error | Pide el detalle; pasa a Cargando | Se ignora; sigue en Con error | Se ignora; sigue en Con error | Se ignora; sigue en Con error | Pide el detalle; pasa a Cargando | Si el proyecto sigue en la lista, lo pide de nuevo y, si no, pide el del primero; pasa a Cargando (sin proyectos, pasa a Vacía) |

## Documentos, especificación y decisiones

Tres pestañas del detalle de un proyecto. Cada documento se pide a
`/api/proyectos/REPO/documento` y se muestra formateado (`../diseno.md`, «Aspecto», Markdown),
con «Ver en GitHub».

- **Documentos:** los de la rama `director` que existan, en el orden acuerdo, niveles,
  decisiones, siguiente y hallazgos; se abre el acuerdo. Sin rama `director`, «Este proyecto no
  tiene director».
- **Especificación:** del hito en curso, el `## Objetivo` de `docs/specs/hito-N.md`, los
  `### Criterios de salida` del hito en `docs/hitos.md` y la `## Validación funcional` de
  `hito-N.md`, cada uno tal cual, y el enlace a la especificación completa. Si falta una sección,
  lo dice en su sitio.
- **Decisiones:** los ADR de `docs/decisiones/NNNN-*.md` (número, título, tipo, decidido por y
  fecha, de sus líneas de metadatos), del más reciente al más antiguo; al elegir uno, se lee
  entero.

### Estados de un documento

| Estado | Se elige el documento | Llega el documento | Llega sin documento | Falla la carga | Se pulsa «Reintentar» | Llega un resumen nuevo |
| --- | --- | --- | --- | --- | --- | --- |
| Vacía | Lo pide; pasa a Cargando | Se ignora; sigue en Vacía | Se ignora; sigue en Vacía | Se ignora; sigue en Vacía | Se ignora; sigue en Vacía | Se ignora; sigue en Vacía |
| Cargando | Pide el nuevo y descarta el anterior; sigue en Cargando | Lo muestra formateado; pasa a Con datos | Dice que no está; pasa a Vacía | Muestra el motivo y «Reintentar»; pasa a Con error | Se ignora; sigue en Cargando | Descarta la respuesta pendiente; si su proyecto ya no está en la lista, lo quita y pasa a Vacía; si está, lo pide de nuevo y sigue en Cargando |
| Con datos | Lo pide; pasa a Cargando | Se ignora; sigue en Con datos | Se ignora; sigue en Con datos | Se ignora; sigue en Con datos | Se ignora; sigue en Con datos | Si su proyecto ya no está en la lista, lo quita y pasa a Vacía; si está, lo pide de nuevo y pasa a Cargando |
| Con error | Lo pide; pasa a Cargando | Se ignora; sigue en Con error | Se ignora; sigue en Con error | Se ignora; sigue en Con error | Lo pide; pasa a Cargando | Si su proyecto ya no está en la lista, lo quita y pasa a Vacía; si está, lo pide de nuevo y pasa a Cargando |

Un documento que ya no existe tras el resumen nuevo lo cubre «Llega sin documento».

## Validación funcional

- ✅ Lint sin avisos — `npm run lint`
- ✅ Tipos correctos — `npm run typecheck`
- ✅ Tests unitarios con respuestas grabadas, sin red ni `gh` — `npm test`
- ✅ La página se construye — `npm run build`
- ✅ Recorrido en el navegador con respuestas grabadas: lo que le toca, filtro, copiar, proyectos y pestañas — `npm run test:e2e`
- 👁 Con su lista real, Pedro ve todo lo que le espera y nada ya resuelto.
- 👁 Una orden copiada del panel funciona en el terminal sin editarla.
- 👁 «Recargar» refleja un cambio hecho en GitHub.
- 👁 El aspecto es el de la maqueta A en claro y en oscuro, también en una ventana estrecha.

## Anexo

<!--
Aquí no se escribe: cada tarea deja su entrada en su propio fichero,
`hito-1/anexo/T-XX.md`, con la plantilla anexo-tarea.md, en el PR de la tarea.
-->
