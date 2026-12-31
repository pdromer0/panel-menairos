# Hallazgos

## Hito 1
Rondas: 1 (romper de T-01 y rápidas de T-02, T-03 y T-04 hechas; sin altos ni medios)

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
