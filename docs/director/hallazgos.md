# Hallazgos

## Hito 1
Rondas: 1 (hecha; T-07, PR #18) · 2 (hecha; T-08, PR #21; contraste real sin omisiones ni falsos y verificación sin altos ni medios) · T-09 por decisión de Pedro (H-15 alto, H-13)

### H-16 · bajo · `limite_sesiones` en null da aviso
- **Observado:** en `seguimiento.json`, `limite_sesiones: null` da aviso de formato; el vigilante
  lo toma como si faltara (sin límite). Decisión de Pedro sobre T-09-D3.
- **Estado:** hito 2 (Pedro)

### H-15 · alto · El hito 0 rompe el detalle (lo encontró Pedro)
- **Observado:** con los repos reales, el detalle de `pdromer0/menairos` dice «El servidor del
  panel contestó algo que la página no entiende»: la página exige número de hito mayor que 0 y
  ese repo tiene cerrado el hito 0. Con un hito 0 en curso se rechazaría `/api/resumen` entero.
  `seguimiento.json` tiene el mismo límite. Se le escapó al contraste del director, que leyó la
  API pero no abrió en la página el detalle de cada repo.
- **Estado:** corregido (T-09, PR #25, fusionado por Pedro)

### H-14 · bajo · Verificación de la ronda 2 (varios)
- **Observado:** (a) abrir `/proyecto/DUEÑO/REPO` sin pestaña lleva a `/` y enseña el primer
  proyecto; con la pestaña funciona. (b) En el ordenador, con 8 proyectos, al elegir el último
  con la página al final, el título y las pestañas del detalle quedan fuera por arriba. (c) En el
  móvil, una pestaña corta hace que el navegador recoloque la página. (d) La nota del «Cierre
  listo» enseña comillas invertidas. (e) En la escala, tres etiquetas «T-04» iguales, sin el
  proyecto. (f) Los datos inventados escriben «0:00:00» en tareas sin sesiones; Menairos escribe
  «—».
- **Descartado, sigue la especificación:** la fila «Otro» enlaza al issue de seguimiento; las
  filas de seguimiento que no se entienden solo dan su aviso.
- **Estado:** hito 2 (Pedro, al cerrar el hito 1)

### H-13 · bajo · Aviso de formato por las releases de parche
- **Observado:** en `pdromer0/menairos`, las releases de parche de Pedro (v3.2.1, v3.1.1,
  v3.0.1), que no son de un cierre, dan «Formato de Menairos no reconocido» («»: su cuerpo
  empieza por una línea vacía). No oculta nada que le toque.
- **Estado:** corregido (T-09, PR #25)

### H-12 · medio · Test inestable en el CI
- **Observado:** el `ci` del PR #19 (solo documentos) falló en «conserva otros parámetros de la
  dirección al quitar el filtro» de `web/src/app/toca.test.tsx`; en local pasa 5 de 5 y al
  repetir en el CI pasó. Comprueba la dirección antes de que termine la navegación. Un `ci` en
  rojo frena la fusión automática de las tareas.
- **Estado:** corregido (T-08, PR #21; causa en su anexo)

### H-11 · bajo · Revisión de «Formatos» contra Menairos 3.2.1
- **Observado:** la release de cierre repite «Hito N — » en su título; `Hito N — título` es solo
  una convención; el panel exige `limite_sesiones` y `hito` > 0 en `seguimiento.json`; no lee
  los issues de cierre `menairos:cierre`; `is_app` no mira el id del bot; los ADR del cierre
  enseñan barras de escape.
- **Estado:** hito 2 (Pedro, al cerrar el hito 1)

### H-10 · medio · Revisión de «Formatos» contra Menairos 3.2.1
- **Observado:** situaciones que hoy no se dan en los repos de Pedro pero darían paradas falsas u
  omisiones: la Parada de una tarea «en curso» propone el orquestador, que no la recupera (es el
  repaso), y sale en tareas manuales; la tarea `local pendiente` no es ningún tipo; el
  presupuesto del día agotado da una Parada falsa; `MENAIROS_PAUSA` distinta de `1` se toma
  como sin pausa; la marca del issue se exige como última línea; el PR de una tarea se asocia
  por cualquier «Closes #N» y no por su rama; la Parada de pendientes es más estricta que el
  orquestador.
- **Estado:** corregido (T-08, PR #21); contraste real de la ronda 2 sin omisiones ni falsos

### H-09 · alto · Revisión de «Formatos» contra Menairos 3.2.1
- **Observado:** una fila sin « · #N» (tarea sin publicar) hace rechazar la tabla; Menairos nunca
  cierra el milestone de un hito (el cierre se ve en el PR `chore/hN-cierre` fusionado o en el
  seguimiento cerrado), así que la regla de la corrección no se cumple; un hito solo es activo si
  tiene `docs/specs/hito-N.tareas.yaml` (`milestones_with_tasks`). En `menairos-prueba` el panel
  elige el hito 0 y no enseña la corrección T-11.
- **Estado:** corregido (T-08, PR #21); contraste real de la ronda 2 sin omisiones ni falsos

### H-08 · alto · Prueba del director (contraste repetido tras T-07)
- **Caso:** con la lista real de Pedro, tras fusionarse T-07.
- **Observado:** ya salen el hito en curso, el escalado #83 y no sale el falso del director, pero
  `panel-menairos` sigue sin tareas ni «Prueba del director» (#7) y falta la fila «esperando a
  Pedro» del #109 de `menairos-prueba`: el panel rechaza la tabla de seguimiento entera porque la
  columna «Tiempo» vale `—` en una tarea sin sesiones. Menairos 3.2.1 escribe `—`, `sin dato`,
  `H:MM:SS` o `H:MM:SS (N sin dato)` (`milestone_status._time`); la especificación solo da
  `0:09:50`.
- **Estado:** corregido (T-08, PR #21); contraste real de la ronda 2 sin omisiones ni falsos

### H-07 · bajo · De usuario
- **Caso:** textos.
- **Observado:** la nota del cierre listo enseña las comillas invertidas tal cual; la barra de
  tareas dice «3 hecha» o «2 pendiente», sin plural; en una corrección, la pestaña Especificación
  enseña la del hito N.
- **Estado:** hito 2 (Pedro, al cerrar el hito 1)

### H-06 · medio · De usuario
- **Caso:** la escala de tiempo de lo que le toca, con varias cosas que llevan esperando lo mismo.
- **Observado:** las etiquetas se montan unas sobre otras: con los datos de prueba, 7 de 9 no se
  pueden pulsar con el ratón ni leer (con el teclado sí se llega, y la lista tiene lo mismo).
- **Estado:** corregido (T-07, verificado)

### H-05 · medio · De usuario
- **Caso:** elegir un proyecto o una pestaña del detalle.
- **Observado:** cada pulsación lleva la página arriba del todo; en el móvil el detalle queda
  unos 1 600 px más abajo y hay que volver a bajar tras cada pestaña.
- **Estado:** corregido (T-07 en el ordenador, T-08 en el móvil; verificado en la ronda 2)

### H-04 · medio · De usuario
- **Caso:** abrir un proyecto (`/proyecto/DUEÑO/REPO/…`).
- **Observado:** desaparece lo que le toca (titular, filtro, escala y lista); queda solo lo de los
  proyectos. El acuerdo y `diseno.md` («Pantalla») piden las dos cosas en una sola pantalla.
- **Estado:** corregido (T-07, verificado)

### H-03 · alto · Prueba del director (contraste con los repos de Pedro)
- **Caso:** con la lista real de Pedro, lo que le toca y los proyectos.
- **Observado:** ningún proyecto real tiene hito en curso ni tareas, y faltan la «Prueba del
  director» de `panel-menairos` (#7), el escalado de `menairos-prueba` (#83) y su fila «esperando
  a Pedro» del #109. La especificación supone que solo cuenta lo de la App y que el milestone de un
  hito lleva la marca `menairos:publicado`; en Menairos 3.2.1 los issues de tarea son del dueño del
  repo (`is_trusted`) y esa marca solo la lleva el milestone de una corrección.
- **Estado:** corregido (T-07 y T-08); contraste real de la ronda 2 sin omisiones ni falsos

### H-02 · bajo · De romper
- **Caso:** la lista de repos es una tubería con nombre (FIFO) en vez de un fichero.
- **Observado:** `/api/resumen` se queda sin responder mientras exista; el servidor sigue
  atendiendo lo demás. Con una carpeta o sin permiso da `500 lista-no-legible`.
- **Estado:** hito 2 (Pedro, al cerrar el hito 1)

### H-01 · bajo · De romper
- **Caso:** `/api/resumen` sin fichero de lista o con la lista vacía.
- **Observado:** `readAt` llega a `null` y la cabecera no muestra «Leído de GitHub hace …»; la
  página explica bien dónde va el fichero. El criterio de T-01 se puede leer como que la hora
  también debería venir.
- **Estado:** hito 2 (Pedro, al cerrar el hito 1)
