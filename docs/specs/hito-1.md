# Hito 1 — Lo que me toca y cómo va cada proyecto

> **Estado:** borrador (2026-12-30). Tareas: `hito-1.tareas.yaml`. Objetivo,
> criterios de salida y demo funcional: `../hitos.md`.

## Objetivo

Un panel local y de solo lectura que reúne en una pantalla lo que Menairos y el director esperan
de Pedro, con la orden lista para copiar, y cómo va cada uno de sus proyectos: hito en curso,
tareas, documentos del director, extracto de la especificación, decisiones e hitos cerrados.

Lo que ve el usuario está en `../producto.md` (CU-01 a CU-10); el servidor, el intérprete, el
contrato de la API y el aspecto, en `../diseno.md`. La referencia visual de todas las tareas es
`../maquetas/propuesta-a.html` (la B no se usa). Sus fuentes, Geist y Geist Mono, salen de
Fontsource, no de Google Fonts como en la maqueta.

Comunes a todas las tareas:

- **Nunca se llama a GitHub en los tests ni en CI.** Todo se prueba con respuestas grabadas
  (`PANEL_RESPUESTAS`, ver «Servidor y lectura de GitHub»).
- **Ninguna tarea añade dependencias:** las de la página y el servidor entran con el entorno
  (`../diseno.md`, «Stack»). Ya están instaladas: `react`, `react-dom`, `react-router` y
  `@react-router/node` (página); `hono` y `@hono/node-server` (servidor); `markdown-it`
  (Markdown); `@fontsource/geist` y `@fontsource/geist-mono` (fuentes); y, para construir y
  probar, `@react-router/dev`, `@types/react`, `@types/react-dom`, `@testing-library/react`,
  `@testing-library/dom`, `@testing-library/user-event` y `jsdom`, además de las de la plantilla
  (TypeScript, Vite, Vitest, Playwright y Biome). Si una tarea necesita otra librería, escala;
  no la añade.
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
`director`, uno con un formato que no se reconoce, uno con una corrección `Hito N.1 — Corrección`
con tareas pendientes, el hito N ya cerrado y su issue de seguimiento cerrado, con filas del hito N
y de la corrección, cada una con su issue en su milestone, y un ADR.

### Estados de una lectura

| Estado | Llega una petición | `gh` responde bien | `gh` falla | Pasan 5 minutos | Se pide recargar |
| --- | --- | --- | --- | --- | --- |
| Sin leer | Lee GitHub; pasa a Leyendo | Se ignora; sigue en Sin leer | Se ignora; sigue en Sin leer | No pasa nada; sigue en Sin leer | Lee GitHub; pasa a Leyendo |
| Leyendo | Espera la misma lectura, sin repetirla; sigue en Leyendo | Guarda el resultado y la hora; pasa a En caché | Guarda el error; pasa a Con error | No pasa nada; sigue en Leyendo | Espera la misma lectura; sigue en Leyendo |
| En caché | Responde con lo guardado; sigue en En caché | Se ignora; sigue en En caché | Se ignora; sigue en En caché | Descarta lo guardado; pasa a Sin leer | Descarta lo guardado y lee; pasa a Leyendo |
| Con error | Responde con el error; sigue en Con error | Se ignora; sigue en Con error | Se ignora; sigue en Con error | Descarta el error; pasa a Sin leer | Lee GitHub; pasa a Leyendo |

## Formatos de Menairos 3.2.1

Lo que el intérprete reconoce, tal como lo deja Menairos 3.2.1. Solo vale lo de un autor de
confianza («Autor», abajo), salvo `docs/director/` en la rama `director`; lo demás se ignora.

**Listas de más de 100.** Un repo puede tener más de 100 issues, PR, comentarios, milestones,
releases o checks, y el panel los lee todos: nada que le toque a Pedro ni ninguna tarea se queda
fuera por estar en otra página. Cada lista de la API se pide con `per_page=100` y se leen todas
sus páginas, siempre con `GET` y a través de la única pieza que lee GitHub, sin escribir nada en
él:

- cada página es una lectura propia, con `&page=N` en la ruta (y su fichero en las respuestas
  grabadas, `…@…&per_page=100&page=2.json`), y se deja de pedir al llegar una página con menos de
  100 elementos;
- `actions/runs` lee solo la primera página: llegan de la más reciente a la más antigua, y ahí
  están las vivas y la última terminada;
- `issues/events` lee páginas hasta tener, para cada issue o PR abierto con `necesita-pedro`,
  cuándo se puso la etiqueta, o hasta la última;
- si falla una página, falla la lectura de ese repo con su código, como si fallara la primera:
  nunca se enseña una lista a medias.

Cada tarea que lee una de estas listas lo comprueba con un test de respuestas grabadas de más de
100 elementos en dos páginas o más: T-03, con algo que le toca a Pedro solo en la segunda página
de issues y PR, que sale en la lista; T-04, con una tarea del hito en curso cuyo issue y cuyo PR
solo están en la segunda página, que sale con sus enlaces.

Cada punto de aquí se copió del código de Menairos 3.2.1 (`src/menairos/`), con el fichero y la
función entre paréntesis, y se contrastó con los repos públicos `pdromer0/menairos-prueba` y
`pdromer0/panel-menairos` (respuestas grabadas en `web/respuestas-reales/`). Si un punto no cuadra
con el código, manda el código.

- **Autor:** vale lo de la App o lo del dueño del repo (`task_context.py`, `is_trusted`): la App es
  `menairos-agente[bot]` de tipo `Bot` (Menairos exige además el id del bot, `is_app`; el panel
  solo mira login y tipo), y el dueño, su login de tipo `User`. El dueño publica los issues de
  tarea, los milestones y las releases (`menairos spec publicar`, `cierre --aprobar`); la App, el
  issue de seguimiento, los comentarios con marca y los PR de las tareas y del cierre.
- **Etiquetas** (`labels.py`): `necesita-pedro`, `aprobado-pedro`, `en-curso`, `critica`,
  `tipo:tarea`, `tipo:bug`, `tipo:idea`, `area:*` y `modo:manual`, `modo:didactico`,
  `modo:automatico`.
- **Issue de tarea** (`task_issues.py`, `issue_title`, `_content` y `find_markers`): título
  `T-NN · título` (`T-NNN` desde 100); en el cuerpo, las líneas «- \*\*Rama:\*\* `RAMA`»,
  «- \*\*La hace:\*\* …» y «- \*\*Modo:\*\* …», y la marca `<!-- menairos:tarea=T-NN hito=N [modo=…]
  huella=… -->` como **línea entera en cualquier sitio del cuerpo, fuera de bloques de código**
  (no tiene por qué ser la última). Un cuerpo con `\r\n` se lee igual.
- **Modo de una tarea** (`labels.py`, `effective_mode`): la etiqueta `modo:*` si hay una; si no,
  el `modo=` de la marca; si no, `modo.defecto` de `menairos.toml` (`automatico` si falta). Con dos
  etiquetas `modo:*`, ninguno. Solo una tarea en modo `automatico`, que no es `quien: codex` ni
  `donde: local`, la lanza el orquestador (`orchestrator.py`, `launchable`).
- **PR de una tarea** (`milestone_metrics.py`, `is_own_pull`): el PR de autor de confianza cuya
  rama de origen es la `Rama` del issue, en el mismo repo; nunca por un «Closes #N» del cuerpo.
- **Hitos y milestones** (`spec_validation.py`, `milestones_with_tasks`; `milestone_status.py`,
  `active`): un hito N existe si hay `docs/specs/hito-N.tareas.yaml` en la rama por defecto (el
  panel lo lee de `contents/docs/specs`). **N empieza en 0:** el hito 0 es un hito como los demás
  (en curso, cerrado, con su especificación `hito-0.md` y su corrección `Hito 0.1 — Corrección`),
  y en el panel, en el servidor y en la página, ningún número de hito se rechaza por ser 0
  (`pdromer0/menairos` tiene cerrado el hito 0, con la release `v3.0.0`). Está **activo** si existe y su issue de seguimiento está
  abierto, o cerrado con alguna fila que no está `hecha`, o tiene algún issue de tarea abierto. Su
  milestone se llama como el `titulo` de ese fichero (por convención `Hito N — título`) y no lleva
  marca en la descripción. Menairos **nunca cierra ese milestone**: el hito N está **cerrado**
  cuando su PR de cierre (`chore/hN-cierre`) está fusionado.
- **Corrección del hito N** (`milestone_status.py`, `correction_published`): su milestone se
  llama `Hito N.1 — Corrección`, lo creó el dueño y solo está publicada si su descripción lleva
  `<!-- menairos:publicado hito=N huella=HEX16 -->` (`task_files.py`, `publication_mark`); sus
  issues llevan la marca `tarea=T-NN hito=N`, con el mismo `N` del hito y con ids que no repiten
  los del hito, así que lo que separa una tarea de la corrección de una del hito es el milestone
  de su issue. Sus tareas están en `docs/specs/hito-N/correccion.tareas.yaml`. No tiene PR de
  cierre ni issue de seguimiento propios: se publica después de fusionar el PR de cierre del hito
  N, y sus filas van en el issue de seguimiento del hito N, que se cierra al fusionar ese PR y
  Menairos sigue usando cerrado. Por ejemplo, con el hito 3 cerrado (tareas T-01 a T-06):

  ```text
  Milestone:   Hito 3.1 — Corrección   (abierto, publicado)
  Issue:       T-07 · Ordenar la lista por fecha
               <!-- menairos:tarea=T-07 hito=3 huella=… -->
  Tareas:      docs/specs/hito-3/correccion.tareas.yaml
  Seguimiento: el issue de seguimiento del hito 3 (cerrado), con la fila de T-07
  ```

- **Hito en curso** (de lo anterior): de los hitos activos que no están cerrados, el de número más
  bajo; un hito cerrado con su corrección publicada y alguna tarea de la corrección sin hacer
  cuenta como su corrección (`Hito N.1`), en el sitio de N. En `pdromer0/menairos-prueba`, tal como
  está grabado: activos 1, 2, 3 y 4; cerrados 1 y 2; el 2 tiene la corrección publicada con T-11
  sin hacer; así que el hito en curso es la `2.1`. Sin ninguno, el proyecto no tiene hito en
  curso. Lo que le toca a Pedro sale de **todos** los hitos activos.
- **Marca de un comentario o cuerpo de la App** (`app_comments.py`, `read_mark`, `KINDS` y
  `ROLES`), primera línea, entera:
  `<!-- menairos:comentario tipo=K hito=N tarea=T-NN|cierre papel=R intento=I ejecucion=E huella=HEX16 -->`.
  `K` es uno de `sesion`, `escalado`, `metricas`, `fallo`, `revision`, `reserva`, `fusion`,
  `seguimiento`, `aviso`, `lanzamiento`, `recordatorio`.
- **Issue de seguimiento** (`tracking.py`, `tracked_milestone` e `is_tracking`;
  `milestone_status.py`, `render`, `HEADER`, `STATES` y `_time`): se reconoce por la marca con
  `tipo=seguimiento`, `tarea=cierre` y `papel=seguimiento` en la primera línea, nunca por el
  título, y se lee abierto o cerrado. Debajo, `### Seguimiento del hito N` y la tabla:

  ```text
  | Tarea | Estado | Paso | Sesiones | Tiempo |
  | --- | --- | --- | ---: | ---: |
  | T-01 · #114 | hecha | PR #118 fusionado | 2 | 0:09:50 |
  | T-05 | pendiente | sin publicar | 0 | — |
  | T-06 · #7 | esperando a Pedro | modo manual: /implementar 7 | 0 | — |
  ```

  - **Tarea:** `T-NN · #N`, o `T-NN` solo si la tarea aún no tiene issue (paso `sin publicar`).
  - **Estado:** `pendiente`, `en curso`, `en revisión`, `esperando a Pedro`, `local pendiente`,
    `hecha`.
  - **Paso:** texto libre sin `|`; `lista` es el de una tarea `pendiente` con sus dependencias
    hechas. Los que salen en 3.2.1: `lista`, `sin publicar`, `espera a T-…`, `implementar`,
    `intento N fallido`, `escalado`, `escalado sin responder (…)`, `intentos agotados`,
    `intentos ilegibles`, `la hace Codex`, `dos etiquetas de modo`, `modo X: /implementar N`,
    `lanzar /implementar N`, `cerrado sin PR` y los que empiezan por `PR #N` (`fusionado`,
    `retenido por politica`, `: corrección, ronda R`, `: cambios pedidos`, `: revisado`,
    `abierto`). Un paso que no está en la lista se enseña tal cual, sin rechazar la fila.
  - **Sesiones:** un entero.
  - **Tiempo:** `—` (sin sesiones), `sin dato`, `H:MM:SS` o `H:MM:SS (N sin dato)`.
  - Después, `### Avisos` con una lista: `- Ninguno.` o avisos, entre ellos
    «Hito parado: …» (`STOPPED`), «Tarea local pendiente: T-NN (#N). Lánzala con `/implementar N`.»
    (`row_notices`) y «Presupuesto del día agotado (AAAA-MM-DD): …» (`budget_notice`).
  - Una fila que no se entiende da el aviso de formato no reconocido **solo de esa fila**: las
    demás se leen.
- **Checks de un PR de la App:** `politica` y `revision` (de la App), `ci` y, si lo hay, CodeQL
  (`CodeQL` o `Analyze (…)`). Un `politica` retenido acaba en `failure` con un título que empieza
  por «Retenido» (en 3.2.1, «Retenido: necesita a Pedro» o «Retenido: no se pudo calcular»).
- **Cierre** (`closing_names.py`, `closing_branch` y `closing_title`; `milestone_closing.py`):
  rama `chore/hN-cierre`, PR `chore: cierre del hito N`; al cerrar, etiqueta y release `vX.Y.Z`
  del dueño cuyo cuerpo empieza por `Cierre del hito N: TITULO`, con el `titulo` del fichero de
  tareas (que ya empieza por `Hito N — `). Su PR lleva `## Closes #N` del issue de seguimiento.
  Una release `vX.Y.Z` cuya primera línea con texto no empieza por «Cierre del hito » (como los
  parches que Pedro publica a mano en `pdromer0/menairos`, v3.0.1, v3.1.1 y v3.2.1, cuyo cuerpo
  empieza por una línea vacía y «Parche de la v…») no es de cierre: no es un hito cerrado y no da
  aviso. Solo da el aviso de formato no reconocido la que empieza por «Cierre del hito » y no
  sigue el formato.
- **Pausa** (`sweep.py`, `pause_state`): la variable de Actions `MENAIROS_PAUSA` vacía o que no
  existe, sin pausa; `1`, pausa; cualquier otro valor, pausa también (Menairos falla cerrado) y el
  aviso «Pausa ilegible». Si no se puede leer (la sesión de Pedro lee el repo pero no sus
  variables), el aviso «No se pudo leer la pausa»; en los dos avisos, no se enseñan paradas de
  tareas pendientes y lo demás del proyecto se ve igual.
- **Orquestador y repaso** (`orchestrator.py`, `decide` y `launchable`; `sweep.py`, paso 5):
  el orquestador lanza la primera fila `pendiente` con paso `lista` cuya tarea es lanzable, si
  las tareas lanzables `en curso` son menos que `autonomia.paralelismo` de `menairos.toml` (1 si
  falta), no hay pausa y no está agotado el presupuesto del día. Una tarea lanzable con
  `en-curso`, sin PR abierto y sin `necesita-pedro` la recupera el repaso (`repaso.yml`), no el
  orquestador. Una tarea que no es lanzable (manual, didáctica, local o de Codex) la lleva Pedro:
  su `en-curso` no es una parada.
- **Ejecución viva:** cualquier ejecución de Actions del repo en cola o en curso. Los 10 minutos de
  una parada cuentan desde lo más reciente entre el fin de la última ejecución del repo y el último
  comentario de la App en el issue (el de la tarea en curso o el de seguimiento); si solo hay una
  de las dos fechas, desde esa, y si no hay ninguna, desde la creación de ese issue, con «desde
  aproximado» en la nota.
- **Rama `director`** (del plugin del director, `referencias/estado.md`): `docs/director/` con
  `acuerdo.md`, `niveles.md`, `decisiones.md`, `siguiente.md`, `hallazgos.md` (si los hay) y
  `seguimiento.json`. De este, el panel lee lo que valida el vigilante del director
  (`vigilante/vigil/config.py`, `parse`): `hito`, entero desde 0; `limite_sesiones`, opcional,
  entero desde 1 (sin él, las sesiones se enseñan sin límite). En `siguiente.md`, la línea `- **Esperando a Pedro:**
  pregunta` solo existe si hay pregunta.
- **ADR:** `docs/decisiones/NNNN-titulo.md`, con las líneas de metadatos de la plantilla de ADR de
  Menairos 3.2.1 (sirve de ejemplo `docs/decisiones/0001-typescript-react-y-hono.md` de este
  repositorio); un ADR sin esas líneas da el aviso de formato no reconocido.

## Página base

La página de `../diseno.md` («Aspecto»), con React Router en modo SPA:

- **Rutas:** `/` (todo) y `/proyecto/DUEÑO/REPO/PESTAÑA`, con `PESTAÑA` una de `tareas`,
  `documentos`, `especificacion`, `decisiones` y `cerrados`. Las dos enseñan la pantalla entera:
  lo que le toca arriba y los proyectos debajo; la segunda solo elige el proyecto y la pestaña. El
  filtro de lo que le toca va en la dirección (`?proyecto=DUEÑO/REPO`), así que se puede guardar y
  volver atrás. Una ruta que no existe lleva a `/`.
- **Elegir sin saltar:** elegir un proyecto o una pestaña no mueve la página: el detalle sigue a
  la vista. En el móvil, donde el detalle va debajo de la lista de proyectos, elegir un proyecto
  lleva la página, en un solo movimiento, hasta el principio de su detalle, que queda dentro de la
  pantalla sea cual sea el proyecto elegido; elegir una pestaña no la mueve.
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
  y lo de más de 3 días, al final. Pulsar una marca lleva a su elemento de la lista. Aunque varias
  lleven esperando casi lo mismo, ninguna etiqueta tapa a otra: se leen todas y cada una se puede
  pulsar con el ratón o el dedo, en ordenador y a 400 px de ancho.
- **Lista:** de lo que más espera a lo que menos; cada elemento con su tipo, qué hacer, proyecto,
  referencia con enlace, tiempo esperando, orden y botón «Copiar» (si hay orden; pasa a «Copiada»
  un momento) y nota. Sin orden no hay botón, y la nota dice por qué.
- **Tiempo esperando:** en minutos por debajo de una hora, en horas por debajo de un día y en días
  desde ahí («40 min», «5 h», «2 d»).

### Estados del filtro

El filtro solo ofrece «Todos» y los proyectos con algo pendiente; un proyecto que no está entre
ellos (fuera de la lista o sin nada pendiente) no se puede filtrar.

| Estado | Se elige «Todos» | Se elige un proyecto | Se vuelve atrás en el navegador | Se abre una dirección con `?proyecto=DUEÑO/REPO` | Llega un resumen en el que el filtro ya no tiene ese proyecto |
| --- | --- | --- | --- | --- | --- |
| Todos | No cambia nada; sigue en Todos | Pone `?proyecto=DUEÑO/REPO` en la dirección y muestra solo lo de ese proyecto; pasa a Un proyecto | Trata la dirección anterior igual que al abrirla: si nombra un proyecto que se puede filtrar, muestra solo lo suyo y pasa a Un proyecto; si no, quita el filtro de la dirección y sigue en Todos | Si el proyecto se puede filtrar, muestra solo lo suyo y pasa a Un proyecto; si no, quita el filtro de la dirección y sigue en Todos | No hay proyecto filtrado: muestra el resumen nuevo; sigue en Todos |
| Un proyecto | Quita el filtro de la dirección y muestra todo; pasa a Todos | Cambia la dirección y muestra solo lo del proyecto elegido; sigue en Un proyecto | Trata la dirección anterior igual que al abrirla: si nombra un proyecto que se puede filtrar, muestra solo lo suyo y sigue en Un proyecto con ese; si no, quita el filtro de la dirección y pasa a Todos | Si el proyecto se puede filtrar, muestra solo lo suyo y sigue en Un proyecto; si no, quita el filtro de la dirección y pasa a Todos | Quita el filtro de la dirección y muestra todo; pasa a Todos |

Quitar de la dirección un filtro que no se puede filtrar sustituye esa dirección en el historial sin
añadir otra: volver atrás después lleva a la dirección de antes, no otra vez a la que no se podía
filtrar.

### Estados del botón «Copiar»

Cada elemento con orden tiene su botón, con su propio estado; sin orden no hay botón y la nota dice por qué.

| Estado | Se pulsa y se copia | Pasa el momento | Se pulsa y falla el portapapeles |
| --- | --- | --- | --- |
| Copiar | Copia la orden exacta y muestra «Copiada»; pasa a Copiada | No pasa nada; sigue en Copiar | Avisa de que no se pudo copiar; sigue en Copiar |
| Copiada | Copia la orden otra vez y el momento empieza de nuevo; sigue en Copiada | Vuelve a mostrar «Copiar»; pasa a Copiar | Avisa de que no se pudo copiar y muestra «Copiar»; pasa a Copiar |

## Proyectos

Cada repo de la lista es un proyecto. Primero van los que tienen algo que le toca a Pedro y
después los demás, cada grupo en el orden de la lista. A la izquierda, cada uno con su
nombre, su hito en curso, una barra con un tramo por tarea según su estado y cuántas cosas le
tocan a Pedro; a la derecha, el detalle del elegido (el primero de la columna, si no se ha elegido ninguno):
nombre, hito, tareas hechas de las totales, sesiones gastadas frente al límite (si el director
tiene `seguimiento.json`) y enlaces a sus issues y PRs.

- **Tareas:** las filas del issue de seguimiento del hito en curso (en una corrección, las suyas
  del issue de seguimiento del hito N; ver «Formatos de Menairos 3.2.1»), con su título, estado,
  paso, sesiones, tiempo y enlaces a su issue y a su PR (si lo hay). «esperando a Pedro» va en el
  color de acento.
- **Hitos cerrados:** de las releases `vX.Y.Z` de cierre, de la más reciente a la más antigua:
  versión, número y título del hito, fecha y enlace. Sin ninguna, «Aún no hay hitos cerrados».
- **Sin hito en curso:** el detalle lo dice y muestra los hitos cerrados.
- **Con un formato no reconocido:** el aviso «Formato de Menairos no reconocido» con lo que falló.

El proyecto elegido es el de la dirección (`/proyecto/DUEÑO/REPO/…`) si está en la lista; si no
hay ninguno o ya no está, el primero de la columna (el primero con algo que le toca a Pedro, si
lo hay).

### Estados del detalle de un proyecto

| Estado | Se elige el proyecto | Llegan los datos | Llega sin hito en curso | Falla la carga | Se pulsa «Reintentar» | Llega un resumen nuevo |
| --- | --- | --- | --- | --- | --- | --- |
| Vacía | Pide el detalle; pasa a Cargando | Se ignora; sigue en Vacía | Se ignora; sigue en Vacía | Se ignora; sigue en Vacía | Se ignora; sigue en Vacía | Si hay proyectos, pide el del elegido y pasa a Cargando; si no, sigue en Vacía |
| Cargando | Pide el del nuevo y descarta el anterior; sigue en Cargando | Muestra el detalle; pasa a Con datos | Lo dice y muestra los hitos cerrados; pasa a Con datos | Muestra el motivo y «Reintentar»; pasa a Con error | Se ignora; sigue en Cargando | Descarta la respuesta anterior y pide el del elegido; sigue en Cargando (sin proyectos, pasa a Vacía) |
| Con datos | Pide el detalle; pasa a Cargando | Se ignora; sigue en Con datos | Se ignora; sigue en Con datos | Se ignora; sigue en Con datos | Se ignora; sigue en Con datos | Pide el del elegido; pasa a Cargando (sin proyectos, pasa a Vacía) |
| Con error | Pide el detalle; pasa a Cargando | Se ignora; sigue en Con error | Se ignora; sigue en Con error | Se ignora; sigue en Con error | Pide el detalle; pasa a Cargando | Pide el del elegido; pasa a Cargando (sin proyectos, pasa a Vacía) |

## Documentos, especificación y decisiones

Tres pestañas del detalle de un proyecto. Cada documento se pide a
`/api/proyectos/REPO/documento` y se muestra formateado (`../diseno.md`, «Aspecto», Markdown),
con «Ver en GitHub».

- **Documentos:** los de la rama `director` que existan, en el orden acuerdo, niveles,
  decisiones, siguiente y hallazgos; se abre el siguiente paso (sin él, el primero que exista). Sin rama `director`, «Este proyecto no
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

## Decisiones de Pedro

Respuestas de Pedro a los informes de revisión de la especificación.

### V1-R-03, respuesta de Pedro

2026-12-31. Sobre `docs/specs/hito-1.md` § Formatos de Menairos 3.2.1. Elige la opción a) En hito-1.md «Formatos de Menairos 3.2.1» y en la fila Parada de diseno.md: dependencias hechas = paso `lista` en el seguimiento. Ejecución viva = cualquier ejecución de Actions del repo en cola o en curso. Los 10 minutos cuentan desde lo más reciente entre el fin de la última ejecución y el último comentario de la App en el issue (el de la tarea en curso o el de seguimiento).

### V1-R-04, respuesta de Pedro

2026-12-31. Sobre `docs/diseno.md` § Intérprete de Menairos 3.2.1. Elige la opción a) En la columna Desde de diseno.md: «Prueba del director», desde la fusión más reciente de los PR de las demás tareas del hito; «Otro», desde el último comentario de la App con la marca de esa tarea. Si no hay ninguna de las dos fechas, se usa la última actualización del issue de seguimiento y la nota lo dice («desde aproximado»).

### V1-R-09, respuesta de Pedro

2026-12-31. Sobre `docs/specs/hito-1.tareas.yaml` § T-01. Elige la opción a) Marcar T-01 como `critica` en hito-1.tareas.yaml

### V1-R-10, respuesta de Pedro

2026-12-31. Sobre `docs/specs/hito-1.tareas.yaml` § T-05. Elige la opción b) Dejarla sin marcar

### V1-R-11, respuesta de Pedro

2026-12-31. Sobre `docs/specs/hito-1.tareas.yaml` § T-03. Elige la opción a) Añadir ahora, en hito-1.md «Lo que le toca a Pedro», dos tablas sin celdas vacías. Filtro: Todos y Un proyecto, con los eventos elegir, volver atrás en el navegador, abrir una dirección con un proyecto sin pendientes o fuera de la lista (vuelve a Todos) y llegar un resumen sin ese proyecto. Botón: Copiar y Copiada, con los eventos pulsar, pasa el momento y falla el portapapeles (avisa y sigue en Copiar). Los criterios 5 y 7 de T-03 las citarían sin añadir criterios.

### V1-R-14, respuesta de Pedro

2026-12-31. Sobre `docs/producto.md` § Criterios de éxito. Elige la opción a) En docs/producto.md, «Criterios de éxito», «Rápido», cambiaría el final por: "con 5 repos en la lista, la primera lectura y cada «Recargar» (que vuelve a leer GitHub) tardan menos de 10 s, y volver a abrir el panel dentro de los minutos de caché, menos de 1 s".

### V1-R-15, respuesta de Pedro

2026-12-31. Sobre `docs/specs/hito-1.tareas.yaml` § T-03. Elige la opción a) En docs/specs/hito-1.tareas.yaml, T-03, criterio 2, cambiaría «Solo cuenta lo publicado por menairos-agente[bot] de tipo Bot» por «Solo cuenta lo publicado por menairos-agente[bot] de tipo Bot y, en la rama director, lo de docs/director/, sea cual sea su autor». En docs/specs/hito-1.md, «Formatos de Menairos 3.2.1», primer párrafo, añadiría «, salvo `docs/director/` en la rama `director`» detrás de «Solo vale lo de la App».

### V1-R-16, respuesta de Pedro

2026-12-31. Sobre `docs/diseno.md` § Riesgos. Elige la opción a) En docs/diseno.md, «Riesgos», fila «Menairos cambia sus etiquetas o marcas», cambiaría «con tests sobre respuestas reales de 3.2.1» por «con tests sobre respuestas grabadas e inventadas con la forma de 3.2.1 (ver «Datos»), contrastadas con los repos reales en la «Prueba del director»».

### V1-R-17, respuesta de Pedro

2026-12-31. Sobre `docs/specs/hito-1.md` § Formatos de Menairos 3.2.1. Elige la opción a) El proyecto lleva el aviso «No se pudo leer la pausa» y no muestra paradas de tareas pendientes; lo demás del proyecto se ve igual.

### V1-R-19, respuesta de Pedro

2026-12-31. Sobre `docs/specs/hito-1.md` § Formatos de Menairos 3.2.1. Su respuesta: el formato real de 3.2.1. El milestone se llama «Hito N.1 — Corrección»; sus issues llevan la marca tarea=T-xx hito=N (el mismo N del hito, con ids que no repiten los del hito); sus tareas están en docs/specs/hito-N/correccion.tareas.yaml. No tiene PR de cierre propio: se publica después de fusionar el del hito N, así que puede haber tareas de corrección pendientes con el hito N ya cerrado, y el panel tiene que enseñarlas. Escríbelo en «Formatos de Menairos 3.2.1» con un ejemplo y que entre en las respuestas grabadas.

### V1-R-24, respuesta de Pedro

2026-12-31. Sobre `docs/specs/hito-1.md` § Estados del detalle de un proyecto. Elige la opción a) En vez de parchear otra celda, propongo definir una sola vez cuál es el proyecto elegido y que la tabla lo use. En docs/specs/hito-1.md, «Proyectos», justo antes de «Estados del detalle de un proyecto», añadiría: "El proyecto elegido es el de la dirección (`/proyecto/DUEÑO/REPO/…`) si está en la lista; si no hay ninguno o ya no está, el primero de la lista." En la columna «Llega un resumen nuevo», las celdas quedarían así. Vacía: "Si hay proyectos, pide el del elegido y pasa a Cargando; si no, sigue en Vacía". Cargando: "Descarta la respuesta anterior y pide el del elegido; sigue en Cargando (sin proyectos, pasa a Vacía)". Con datos y Con error: "Pide el del elegido; pasa a Cargando (sin proyectos, pasa a Vacía)". No cambia lo que ve el usuario respecto de lo que ya está escrito: solo quita la contradicción con el texto y con T-04.

### V1-R-25, respuesta de Pedro

2026-12-31. Sobre `docs/specs/hito-1.tareas.yaml` § T-06. Elige la opción a) Todos los repos de su lista al empezar; si alguno no se puede verificar, el contraste queda pendiente

### V1-R-28, respuesta de Pedro

2026-12-31. Sobre `docs/specs/hito-1.md` § Formatos de Menairos 3.2.1. Su respuesta: la b, y además: el issue de seguimiento del hito N se cierra al fusionar su PR de cierre, y Menairos lo sigue usando cerrado para las tareas de la corrección. El panel tiene que leerlo también cerrado, y las respuestas grabadas incluyen ese caso.

### V1-R-31, respuesta de Pedro

2026-12-31. Sobre `docs/specs/hito-1.tareas.yaml` § T-03. Elige la opción a) Dejar T-03 sin marcar

### V1-R-35, respuesta de Pedro

2026-12-31. Sobre `docs/specs/hito-1.md` § Estados del botón «Copiar». Elige la opción a) Sin orden no hay ni orden ni botón, solo la nota. En hito-1.md, «Estados del botón «Copiar»», cambiaría la primera frase por "Cada elemento con orden tiene su botón, con su propio estado; sin orden no hay botón y la nota dice por qué". En T-03, criterio 4, cambiaría «orden, «Copiar» y nota» por «orden y «Copiar» (si hay orden) y nota».

### V1-R-36, respuesta de Pedro

2026-12-31. Sobre `docs/specs/hito-1.tareas.yaml` § T-06. Su respuesta: la a, solo para un repo que el panel sí puede leer pero del que no se ha podido verificar algún dato del contraste. Si el repo no se puede leer, manda V1-R-25.

### V1-R-26, respuesta de Pedro

2026-12-31. Sobre `docs/diseno.md` § Contrato de la API. Su respuesta: aplica el cambio propuesto (la ruta de cada documento y de cada ADR en la respuesta de /api/proyectos/REPO, tal como la admite /api/proyectos/REPO/documento). Lo decide el director por delegación de Pedro.

### V1-R-29, respuesta de Pedro

2026-12-31. Sobre `docs/diseno.md` § Intérprete de Menairos 3.2.1. Su respuesta: aplica el cambio propuesto (si solo hay una de las dos fechas, esa; si no hay ninguna, la creación de ese issue, con «desde aproximado» en la nota). Lo decide el director por delegación de Pedro.

### V1-R-32, respuesta de Pedro

2026-12-31. Sobre `docs/specs/hito-1.md` § Estados del filtro. Su respuesta: aplica el cambio propuesto (al volver atrás, el filtro se trata igual que al abrir la dirección). Lo decide el director por delegación de Pedro.

### V1-R-33, respuesta de Pedro

2026-12-31. Sobre `docs/specs/hito-1.tareas.yaml` § T-04. Su respuesta: aplica el cambio propuesto (T-04 comprueba la corrección pendiente con el hito N cerrado, con solo sus tareas). Lo decide el director por delegación de Pedro.

## Anexo

<!--
Aquí no se escribe: cada tarea deja su entrada en su propio fichero,
`hito-1/anexo/T-XX.md`, con la plantilla anexo-tarea.md, en el PR de la tarea.
-->
