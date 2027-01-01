# Respuestas grabadas

Respuestas de la API de GitHub **inventadas**, con la forma que deja Menairos 3.2.1
(`docs/specs/hito-1.md`, «Formatos de Menairos 3.2.1»). Con `PANEL_RESPUESTAS=web/respuestas`, el
servidor no ejecuta `gh`: lee cada respuesta de esta carpeta. Los tests y las pruebas de Playwright
las usan siempre; nada de aquí sale de un repo real ni de Pedro.

## De ruta a fichero

| La ruta de la API                                                  | El fichero                                                                                            |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| `repos/ejemplo/tienda` (responde bien)                             | `repos/ejemplo/tienda.json`                                                                           |
| Con consulta: `?` se escribe `@`                                   | `repos/ejemplo/tienda/releases@per_page=100.json`                                                     |
| El texto de un fichero (`Accept: application/vnd.github.raw+json`) | La misma ruta con `.raw`: `repos/ejemplo/tienda/contents/docs/director/siguiente.md@ref=director.raw` |
| Un error HTTP `NNN`                                                | `RUTA.NNN.json`, con el cuerpo de GitHub: `repos/ejemplo/borrado.404.json`                            |
| Sin ningún fichero                                                 | `github-no-responde`                                                                                  |

- El dueño y el repo van en minúsculas (GitHub no las distingue).
- Una `/` dentro de la consulta va como `%2F` (así se escribe también en la ruta que se pide).
- Si están `RUTA.json` y `RUTA.NNN.json`, gana `RUTA.json`. Un `401` es `gh-sin-sesion`.

## Las rutas que se leen

T-01 solo pide `repos/DUEÑO/REPO`; T-03 lee las que dicen «Siempre» o una condición abajo; las marcadas
«T-05» las lee el detalle de un proyecto (`/api/proyectos/DUEÑO/REPO`) o un documento
(`/api/proyectos/DUEÑO/REPO/documento`), aparte de la lectura del repo. Cada lista se lee entera, página a
página: la primera es la ruta tal cual y la `N` (desde la 2) añade `&page=N`; el fichero de esa
página sigue la misma regla de nombres (`issues@state=all&per_page=100&page=2.json`).

| Ruta (desde `repos/DUEÑO/REPO`)                                       | Cuándo                                                                                                                                                                     |
| --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| (la del repo)                                                         | Siempre                                                                                                                                                                    |
| `milestones?state=all&per_page=100`                                   | Siempre                                                                                                                                                                    |
| `issues?state=all&per_page=100` (issues y PR)                         | Siempre                                                                                                                                                                    |
| `pulls?state=all&per_page=100`                                        | Siempre                                                                                                                                                                    |
| `issues/comments?per_page=100`                                        | Siempre                                                                                                                                                                    |
| `releases?per_page=100`                                               | Siempre (T-04: los hitos cerrados salen de las releases `vX.Y.Z` de la App con el cuerpo «Cierre del hito N: título»)                                                      |
| `contents/docs/director?ref=director`                                 | Siempre; 404 si no hay rama `director`                                                                                                                                     |
| `contents/docs/specs`                                                 | Siempre (T-08, H-09): el listado de la carpeta; un hito existe solo si trae `hito-N.tareas.yaml`. 404 si no hay carpeta (ningún hito)                                      |
| `contents/menairos.toml` (`.raw`)                                     | Siempre (T-08, H-10): `[modo] defecto` y `[autonomia] paralelismo`; 404 si no hay fichero (`automatico` y 1)                                                                |
| `contents/docs/decisiones`                                            | T-05, con cualquier proyecto; 404 si no hay ADR                                                                                                                            |
| `contents/docs/specs/hito-N.md` y `contents/docs/hitos.md` (`.raw`)   | T-05, con hito en curso (N es su número, también en una corrección); 404 si no están                                                                                       |
| `actions/runs?per_page=100` y `actions/variables/MENAIROS_PAUSA`      | Con hito en curso o una tarea `en-curso` de la App; la variable da 404 o vacía (sin pausa), `1` (pausa), cualquier otro valor (aviso «Pausa ilegible») y un error HTTP (403…) si no se puede leer: aviso «No se pudo leer la pausa» |
| `issues/events?per_page=100`                                          | Si un issue o PR abierto de la App lleva `necesita-pedro`; se pide hasta dar con la etiqueta                                                                               |
| `commits/SHA/check-runs?per_page=100`                                 | Por cada PR abierto de la App, con el SHA de su cabeza                                                                                                                     |
| `contents/docs/director/FICHERO?ref=director` (`.raw`)                | `siguiente.md` y `seguimiento.json` (el límite de sesiones, T-04) siempre que existan; los demás ficheros, solo como documento (T-05), y 404 si no están                   |
| `commits?sha=director&path=docs%2Fdirector%2Fsiguiente.md&per_page=1` | Si hay `siguiente.md`                                                                                                                                                      |
| `contents/docs/decisiones/FICHERO` (`.raw`)                           | T-05: cada ADR `NNNN-*.md` de la lista, para su título y sus metadatos, y como documento                                                                                   |

## Los repos

Autor de la App: `menairos-agente[bot]`, de tipo `Bot`; el issue de seguimiento, los comentarios con marca,
los PR y las releases son suyos. Dueño de cada repo: `ejemplo`, de tipo `User`: es el autor de los
issues de tarea y el creador (`creator`) de los milestones, como los deja `menairos spec publicar`
(T-07). El milestone de un hito no lleva marca en la descripción; solo el de una corrección,
`Hito N.1 — Corrección`, lleva `<!-- menairos:publicado hito=N huella=… -->`. Otra persona,
`ejemplo-persona` (`User`), es la del señuelo. Las horas, alrededor del 2026-12-30T12:00:00Z.

Los issues de tarea llevan su bloque `## Datos` (`Rama`, `Necesita el portátil`, `La hace`) y cada PR, su
`head.repo.full_name`: el PR de una tarea es el de su rama, no el que dice «Closes #N» (T-08, H-10). Cada repo
trae `contents/docs/specs` con los `hito-N.tareas.yaml` de sus hitos (un hito existe solo por él) y
`contents/menairos.toml` o su 404. Una fila del seguimiento que no se entiende avisa solo de ella: las demás
se leen.

| Repo              | Qué cubre                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ejemplo/tienda`  | Hito 2 en curso. **Escalado** (T-03, #23, con `necesita-pedro`), **PR retenido** (#28 de T-02: `politica` en `failure` con «Retenido…», `ci` y `revision` en verde), **Parada** (T-04, #24, `en-curso` sin PR ni ejecución viva), **Otro** (fila «esperando a Pedro» de T-05) y **El director pregunta** (`siguiente.md` con «Esperando a Pedro»). Los cinco documentos del director y `seguimiento.json` con `limite_sesiones`, dos ADR y el hito 1 cerrado (release `v0.1.0`). Señuelos que no son de la App: el issue #29 y un comentario en #24 de un `User` con marcas de Menairos |
| `ejemplo/recetas` | **Cierre listo**: todas las tareas hechas y el PR #9 de `chore/h1-cierre` abierto con todos sus checks terminados. **Sin rama `director`**                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `ejemplo/agenda`  | **Prueba del director**: el issue #5 de «Prueba del director» abierto y las demás tareas hechas (su fila está en `local pendiente`). Director con `acuerdo.md` y `siguiente.md` sin pregunta                                                                                                                                                                                                                                                                                                                                                                                            |
| `ejemplo/clima`   | **Corrección**: `Hito 1 — Pronóstico` cerrado y `Hito 1.1 — Corrección` abierto y publicado (su marca lleva `hito=1`), con T-04 y T-05 pendientes. El issue de seguimiento del hito 1 está **cerrado** y tiene filas del hito 1 (T-01 a T-03, issues en el milestone 1) y de la corrección (T-04 y T-05, en el milestone 2). T-04 está en `lista` y sin pausa: también es una **Parada** de tarea pendiente. Release `v0.1.0`                                                                                                                                                           |
| `ejemplo/notas`   | **Pausa ilegible** (R-17): la variable da 403. T-02 (#3) `en-curso` sin PR y parada, y T-03 (#4) pendiente en `lista`                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `ejemplo/blog`    | **Sin hito en curso**: los dos milestones cerrados y dos releases de cierre                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `ejemplo/fotos`   | **Formato no reconocido**: una fila del seguimiento con un estado que no es de 3.2.1 (`atascada`), otra con columnas de menos y la marca de T-01 sin `huella`                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `ejemplo/borrado` | `repo-no-encontrado` (404)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
