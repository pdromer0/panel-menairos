# Hallazgos

## Hito 1
Rondas: 1 (rápidas de T-02 a T-04 y romper de T-01 hechas; contraste de la prueba del director: un alto) · 2 (sin hacer)

### H-03 · alto · Prueba del director (contraste con los repos de Pedro)
- **Caso:** con la lista real de Pedro, lo que le toca y los proyectos.
- **Observado:** ningún proyecto real tiene hito en curso ni tareas, y faltan la «Prueba del
  director» de `panel-menairos` (#7), el escalado de `menairos-prueba` (#83) y su fila «esperando
  a Pedro» del #109. La especificación supone que solo cuenta lo de la App y que el milestone de un
  hito lleva la marca `menairos:publicado`; en Menairos 3.2.1 los issues de tarea son del dueño del
  repo (`is_trusted`) y esa marca solo la lleva el milestone de una corrección.
- **Estado:** abierto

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
