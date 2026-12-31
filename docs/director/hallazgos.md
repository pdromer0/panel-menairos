# Hallazgos

## Hito 1
Rondas: 1 (rápidas de T-02 a T-04 y romper de T-01 hechas; prueba del director: un alto, tres medios; una dirección con un proyecto que no está lleva al primero de la columna, como dice hito-1.md: descartado) · 2 (sin hacer)

### H-07 · bajo · De usuario
- **Caso:** textos.
- **Observado:** la nota del cierre listo enseña las comillas invertidas tal cual; la barra de
  tareas dice «3 hecha» o «2 pendiente», sin plural; en una corrección, la pestaña Especificación
  enseña la del hito N.
- **Estado:** lista de Pedro

### H-06 · medio · De usuario
- **Caso:** la escala de tiempo de lo que le toca, con varias cosas que llevan esperando lo mismo.
- **Observado:** las etiquetas se montan unas sobre otras: con los datos de prueba, 7 de 9 no se
  pueden pulsar con el ratón ni leer (con el teclado sí se llega, y la lista tiene lo mismo).
- **Estado:** en T-07

### H-05 · medio · De usuario
- **Caso:** elegir un proyecto o una pestaña del detalle.
- **Observado:** cada pulsación lleva la página arriba del todo; en el móvil el detalle queda
  unos 1 600 px más abajo y hay que volver a bajar tras cada pestaña.
- **Estado:** en T-07

### H-04 · medio · De usuario
- **Caso:** abrir un proyecto (`/proyecto/DUEÑO/REPO/…`).
- **Observado:** desaparece lo que le toca (titular, filtro, escala y lista); queda solo lo de los
  proyectos. El acuerdo y `diseno.md` («Pantalla») piden las dos cosas en una sola pantalla.
- **Estado:** en T-07

### H-03 · alto · Prueba del director (contraste con los repos de Pedro)
- **Caso:** con la lista real de Pedro, lo que le toca y los proyectos.
- **Observado:** ningún proyecto real tiene hito en curso ni tareas, y faltan la «Prueba del
  director» de `panel-menairos` (#7), el escalado de `menairos-prueba` (#83) y su fila «esperando
  a Pedro» del #109. La especificación supone que solo cuenta lo de la App y que el milestone de un
  hito lleva la marca `menairos:publicado`; en Menairos 3.2.1 los issues de tarea son del dueño del
  repo (`is_trusted`) y esa marca solo la lleva el milestone de una corrección.
- **Estado:** en T-07

### H-02 · bajo · De romper
- **Caso:** la lista de repos es una tubería con nombre (FIFO) en vez de un fichero.
- **Observado:** `/api/resumen` se queda sin responder mientras exista; el servidor sigue
  atendiendo lo demás. Con una carpeta o sin permiso da `500 lista-no-legible`.
- **Estado:** lista de Pedro

### H-01 · bajo · De romper
- **Caso:** `/api/resumen` sin fichero de lista o con la lista vacía.
- **Observado:** `readAt` llega a `null` y la cabecera no muestra «Leído de GitHub hace …»; la
  página explica bien dónde va el fichero. El criterio de T-01 se puede leer como que la hora
  también debería venir.
- **Estado:** lista de Pedro
