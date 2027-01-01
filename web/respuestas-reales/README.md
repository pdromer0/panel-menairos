# Respuestas grabadas reales

Respuestas **reales** de la API de GitHub de dos repos públicos de Pedro, `pdromer0/menairos-prueba` y
`pdromer0/panel-menairos`, para comprobar que el panel lee lo que Menairos 3.2.1 deja de verdad
(`docs/specs/hito-1.md`, «Formatos de Menairos 3.2.1»). Se usan igual que `web/respuestas/`:
`PANEL_RESPUESTAS=web/respuestas-reales`, con la misma regla de ruta a fichero (`web/respuestas/README.md`).

## Cómo se grabaron

- **Cuándo:** el 2027-01-01 a las 18:00:21 UTC. Los tests que las leen fijan el reloj en esa hora.
- **Cómo:** el panel de `main` tras T-07 (`4ae133e`), con una lista de repos con solo esos dos, leyendo
  GitHub con `gh api --method GET` a través de un envoltorio que guardaba cada respuesta con su nombre de
  fichero. Se pidieron `/api/resumen` y `/api/proyectos/DUEÑO/REPO` de los dos. Nada se escribió en
  GitHub.
- **Añadidas a mano**, también con `gh api` GET, porque las leerá T-08 y el panel de T-07 aún no:
  `contents/docs/specs` (el listado, para saber qué hitos tienen fichero de tareas) y
  `contents/menairos.toml` (`.raw`, para `modo.defecto` y `autonomia.paralelismo`).

## Recorte y revisión

- **Recortadas:** de cada JSON se quitaron las claves que el panel no usa (URL de API y de avatar,
  `node_id`, reacciones, `_links`, `payload`, `actor`, `head_commit`, los correos y las firmas de los
  commits…) y, en los repos anidados de los PR, todo menos `id`, `name`, `full_name`, `owner`,
  `private`, `html_url`, `default_branch` y `fork`. Con las recortadas y con las completas, el panel
  de `4ae133e` devuelve exactamente lo mismo en `/api/resumen` y en `/api/proyectos/…` de los dos
  repos (salvo `readAt`), y lo mismo que leyendo GitHub en vivo.
- **Sin nada privado:** ningún correo (solo `noreply@anthropic.com`, de una línea «Co-Authored-By»
  pública), ningún token ni clave (y pasan el hook de secretos del repo), y la única ruta local que
  salía, en un comentario de revisión, se cambió a `/home/USUARIO/…`. Lo demás ya es público en
  GitHub.
- **No se editan a mano.** Si hace falta regrabarlas, se repite lo de arriba y se cambia la hora de
  este fichero y de los tests.

## Lo que se ve a esa hora

Lo comprobó el director a mano contra GitHub y contra el código de Menairos 3.2.1; el test de T-08 lo
comprueba leyendo estas respuestas.

| Repo                       | Hito en curso                                                    | Lo que le toca a Pedro                                                                                                                                                  |
| -------------------------- | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pdromer0/panel-menairos`  | Hito 1, 6 de 7 tareas hechas (T-06 «esperando a Pedro»)          | **Prueba del director**, issue #7 (T-06)                                                                                                                                |
| `pdromer0/menairos-prueba` | `Hito 2.1 — Corrección`, solo con su tarea T-11 (#83), sin hacer | **Escalado** #83 (T-11); **Otro** #109 (T-02 del hito 4, «modo manual: /implementar 109»); **Cierre listo** PR #104 (hito 3); **El director pregunta** (`siguiente.md`) |

En `menairos-prueba`, tal como está grabado: los hitos con fichero de tareas son del 1 al 5; activos,
el 1 (seguimiento #52 abierto), el 2 (seguimiento #53 cerrado con la fila de T-11 sin hacer), el 3
(#97 abierto) y el 4 (#110 abierto); cerrados, el 1 (PR #12 de `chore/h1-cierre` fusionado), el 2
(PR #78) y el 5 (PR #120); el 2 tiene la corrección `Hito 2.1` publicada (marca en su milestone) con
T-11 sin hacer; el `Hito 1.1` no está publicado. La pausa vale `1`, así que no hay paradas de tareas
pendientes. En `panel-menairos`, `MENAIROS_PAUSA` no existe (404).
