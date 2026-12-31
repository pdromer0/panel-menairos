# Revisión del hito 1 — Hito 1 — Lo que me toca y cómo va cada proyecto

> **Formato:** 2. **Validaciones:** 1. **En curso:** sí. **Actualizado:** 2026-12-31.

## Resumen

- V1: vuelta 1, vuelta 2, vuelta 3; paró porque los bloqueantes que cuentan no bajaron.
- V1: pasada tras las respuestas de Pedro.
- **Tiempo de Pedro:** 930 min (medido: cota superior)
- **Vueltas:** 3
- **Pasadas:** 1
- **Hallazgos:** 38 (detalle 1, refuerza 8, contradiccion-interna 5, jurisprudencia 1, mejora 7, alcance-coste-autonomia 4, opciones 4, duda 3, no-converge 5)
- **Hallazgos que le llegaron a Pedro:** 16
- **Revocado por Pedro:** 0 de 16 (0 %)
- **Preguntas que escaló la CLI:** 4 (4 con la propuesta del solucionador)

## De Pedro

Ninguno.

## Resuelto

### detalle

- **V1-R-12** · `docs/specs/hito-1.tareas.yaml` § T-05
  **Clase:** detalle
  **Bloqueante:** no
  **Qué pasa:** Ningún criterio comprueba que `/api/proyectos/REPO` entregue la lista de documentos, el extracto y los metadatos de los ADR. T-04 solo comprueba la parte de proyectos y T-05 solo cita expresamente la ruta de documento individual.
  **Cambio:** En docs/specs/hito-1.tareas.yaml, T-05, criterio 1, se añade al principio: "/api/proyectos/REPO devuelve, según el contrato de diseno.md, los documentos del director que existan, el extracto de la especificación y los ADR con su número, título, tipo, quién decidió y fecha;". Se amplía el criterio sin crear uno nuevo, así que T-05 sigue con 8.
  **Apoyo:** diseno.md «Contrato de la API», fila /api/proyectos/REPO; regla 1 (lo que se puede comprobar va en los criterios).
  **Depende de:** V1-R-10
  **Decidido por:** solucionador
  **Revisión completa:** no
  **Mirar:** sin revisión completa
  **Estado:** resuelto

### refuerza

- **V1-R-01** · `docs/diseno.md` § Contrato de la API
  **Clase:** refuerza
  **Bloqueante:** B1
  **Qué pasa:** (B1) Las respuestas correctas se describen en prosa, sin nombres de campos JSON, tipos, formatos de fecha ni representación de valores ausentes. T-01 a T-05 pueden cumplir sus criterios por separado y producir respuestas incompatibles con la página.
  **Cambio:** Añadido en docs/diseno.md, «Contrato de la API», tras «Los errores llevan…»: "La forma de cada respuesta (sus campos y sus tipos) se define una sola vez y la usan el servidor y la página. Las fechas van en ISO 8601 con zona, y un dato que falta va como `null`; no se omite." En docs/specs/hito-1.tareas.yaml, T-01, criterio 8, añadido al final "; la forma de las respuestas queda definida una sola vez, para el servidor y para la página". Amplío el criterio en vez de añadir otro para no pasar de 8. Los nombres de los campos los decide la tarea.
  **Apoyo:** Regla de contenido 1 (los contratos van en diseno.md) y bloqueante B1 del hallazgo; docs/diseno.md, «Contrato de la API».
  **Depende de:** ninguno
  **Decidido por:** solucionador
  **Revisión completa:** no
  **Mirar:** sin revisión completa
  **Estado:** resuelto
- **V1-R-02** · `docs/diseno.md` § Contrato de la API
  **Clase:** refuerza
  **Bloqueante:** B1
  **Qué pasa:** (B1) El resumen devuelve tareas hechas y totales, pero T-04 exige una barra con un tramo por tarea según su estado para cada proyecto. Los totales no permiten distinguir, por ejemplo, una tarea pendiente de otra en revisión.
  **Cambio:** En docs/diseno.md, «Contrato de la API», fila `/api/resumen`: «tareas hechas y totales» pasa a «tareas hechas y totales y el estado de cada tarea, en el orden del issue de seguimiento». En docs/specs/hito-1.tareas.yaml, T-04, criterio 1: añadido «y el estado de cada tarea en el orden del seguimiento» detrás de «tareas hechas y totales».
  **Apoyo:** docs/specs/hito-1.md, «Proyectos» (barra con un tramo por tarea según su estado) y T-04, criterio 3; el contrato tenía que dar lo que la página pinta.
  **Depende de:** ninguno
  **Decidido por:** solucionador
  **Revisión completa:** no
  **Mirar:** sin revisión completa
  **Estado:** resuelto
- **V1-R-07** · `docs/specs/hito-1.tareas.yaml` § T-04
  **Clase:** refuerza
  **Bloqueante:** B1
  **Qué pasa:** (B1) T-04 debe devolver y comprobar cuántas cosas le tocan a Pedro por proyecto. Depende de T-01 y T-02, que no reconocen los siete tipos. Puede ejecutarse antes de T-03, que aporta esa interpretación.
  **Cambio:** En docs/specs/hito-1.tareas.yaml, T-04, `depende_de: [T-01, T-02]` pasa a `depende_de: [T-01, T-02, T-03]`. Así T-04 usa la interpretación de los siete tipos que hace T-03 y las dos no tocan /api/resumen a la vez. No cambia el alcance ni qué tareas son críticas (no hay ninguna marcada).
  **Apoyo:** T-04, criterio 1 (cuántas cosas le tocan a Pedro) depende de T-03, criterio 1 (los siete tipos de docs/diseno.md, «Intérprete de Menairos 3.2.1»).
  **Depende de:** ninguno
  **Decidido por:** solucionador
  **Revisión completa:** no
  **Mirar:** sin revisión completa
  **Estado:** resuelto
- **V1-R-08** · `docs/specs/hito-1.md` § Estados del detalle de un proyecto
  **Clase:** refuerza
  **Bloqueante:** B1
  **Qué pasa:** (B1) Falta el evento de recarga del resumen en las tablas del detalle y del documento. «Recargar» solo pide el resumen. No se determina qué ocurre con el detalle abierto, el documento visible o sus peticiones pendientes si cambia el hito o desaparece el repo de la lista. La pantalla puede mezclar lecturas distintas tras la recarga de CU-09.
  **Cambio:** En docs/specs/hito-1.md he añadido la columna «Llega un resumen nuevo» a las dos tablas, sin celdas vacías. En «Estados del detalle de un proyecto»: Vacía, si hay proyectos pide el del primero y pasa a Cargando, y si no sigue en Vacía. Cargando descarta la respuesta anterior; pide otra vez el mismo proyecto si sigue en la lista o, si no, el primero, y sigue en Cargando (sin proyectos pasa a Vacía). Con datos y Con error piden otra vez el mismo proyecto o, si ya no está, el primero, y pasan a Cargando (sin proyectos, a Vacía). En «Estados de un documento»: Vacía lo ignora y sigue en Vacía. Cargando, si su proyecto ya no está, lo quita y pasa a Vacía; si está, lo pide otra vez, descarta la respuesta anterior y sigue en Cargando. Con datos y Con error, si su proyecto ya no está, lo quitan y pasan a Vacía; si está, lo piden otra vez y pasan a Cargando. Bajo esa tabla he añadido: "Un documento que ya no existe tras el resumen nuevo lo cubre «Llega sin documento»." Un cambio pequeño frente a lo clasificado: en Cargando, cuando el proyecto ya no está, también descarta la respuesta anterior, para que la pantalla no mezcle lecturas.
  **Apoyo:** Regla de contenido 4 (tabla de estados sin celdas vacías: faltaba un evento) y «Estados de la pantalla» de docs/specs/hito-1.md («Recargar» sustituye lo que se ve).
  **Depende de:** ninguno
  **Decidido por:** solucionador
  **Revisión completa:** no
  **Mirar:** sin revisión completa
  **Estado:** resuelto
- **V1-R-05** · `docs/diseno.md` § Intérprete de Menairos 3.2.1
  **Clase:** refuerza
  **Bloqueante:** B3
  **Qué pasa:** (B3) La orden `cd RUTA && claude --continue` incorpora una carpeta de la lista sin exigir que se trate como un valor literal. Una ruta con espacios puede fallar y una con metacaracteres del terminal puede ejecutar otra orden al pegarla.
  **Cambio:** En docs/diseno.md, «Intérprete de Menairos 3.2.1», fila «El director pregunta», la orden dice ahora: "`cd RUTA && claude --continue` si la lista da la carpeta del proyecto, con la ruta citada como un único argumento literal, aunque lleve espacios, comillas o caracteres especiales del terminal; si no, …". En docs/specs/hito-1.tareas.yaml, T-03, criterio 3, se añade "la ruta de «El director pregunta» va como un único argumento literal; con tests, también de rutas con espacios, comillas y metacaracteres" (sin añadir criterios, T-03 sigue con 8).
  **Apoyo:** producto.md «Criterios de éxito» («Órdenes que se pegan tal cual») y diseno.md «Riesgos» (orden copiada con un valor equivocado); regla 2, B3, que refuerza una regla ya escrita.
  **Depende de:** V1-R-04
  **Decidido por:** solucionador
  **Revisión completa:** no
  **Mirar:** B3, sin revisión completa
  **Estado:** resuelto
- **V1-R-23** · `docs/specs/hito-1.tareas.yaml` § T-06
  **Clase:** refuerza
  **Bloqueante:** no
  **Qué pasa:** El nuevo contraste exige contar omisiones y falsos, pero no determina cómo afectan al resultado de la prueba. Se podría dar por superada con omisiones registradas como hallazgos bajos.
  **Cambio:** En docs/specs/hito-1.tareas.yaml, T-06, el criterio queda así, junto con la decisión V1-R-25: "Prueba de usuario y de romper sin hallazgos altos ni medios abiertos; con todos los repos de la lista de Pedro al empezar la prueba, lo que le toca a Pedro se contrasta repo a repo con GitHub y con el director y debe dar 0 omisiones y 0 falsos; si un repo no se puede verificar, su contraste queda pendiente; el anexo anota el contraste de cada repo".
  **Apoyo:** hitos.md, Hito 1, «Criterios de salida», y producto.md, «Criterios de éxito» («Nada se escapa»: 0 omisiones y 0 falsos en la «Prueba del director»).
  **Depende de:** V1-R-25
  **Decidido por:** solucionador
  **Revisión completa:** no
  **Mirar:** sin revisión completa
  **Estado:** resuelto

### contradiccion-interna

- **V1-R-14** · `docs/producto.md` § Criterios de éxito
  **Clase:** contradiccion-interna
  **Bloqueante:** no
  **Qué pasa:** Se espera una recarga en menos de un segundo dentro de los minutos de caché, pero `diseno.md` § Servidor local obliga a «Recargar» a descartarla y volver a GitHub. ¿A qué operación se aplica el límite de un segundo? Contexto: La CLI te lo pasa: el revisor lo planteó como pregunta para Pedro.
  **Cambio:** Decisión de Pedro (responde): opción a) En docs/producto.md, «Criterios de éxito», «Rápido», cambiaría el final por: "con 5 repos en la lista, la primera lectura y cada «Recargar» (que vuelve a leer GitHub) tardan menos de 10 s, y volver a abrir el panel dentro de los minutos de caché, menos de 1 s".
  **Opciones:**
  - **a)** En docs/producto.md, «Criterios de éxito», «Rápido», cambiaría el final por: "con 5 repos en la lista, la primera lectura y cada «Recargar» (que vuelve a leer GitHub) tardan menos de 10 s, y volver a abrir el panel dentro de los minutos de caché, menos de 1 s". **Consecuencia:** Se escribe en la pasada, como propone el solucionador.
  - **b)** Dejar los documentos como están **Consecuencia:** No cambia nada: lo que señala el hallazgo sigue como está.
  **Recomendación:** a), es lo que propone el solucionador: diseno.md «Servidor local» («Recargar» descarta la caché y lee de nuevo). Es la única lectura del supuesto que encaja con la caché, y no cambia el comportamiento.
  **Apoyo:** Respuesta de Pedro al informe de la validación.
  **Depende de:** ninguno
  **Decidido por:** pedro
  **Estado:** resuelto
- **V1-R-15** · `docs/specs/hito-1.tareas.yaml` § T-03
  **Clase:** contradiccion-interna
  **Bloqueante:** no
  **Qué pasa:** El segundo criterio solo admite lo publicado por `menairos-agente[bot]`. `diseno.md` § Intérprete de Menairos 3.2.1 admite también los documentos de la rama `director`. ¿Debe aparecer una pregunta de `siguiente.md` cuyo autor no sea la App? Contexto: La CLI te lo pasa: el revisor lo planteó como pregunta para Pedro.
  **Cambio:** Decisión de Pedro (responde): opción a) En docs/specs/hito-1.tareas.yaml, T-03, criterio 2, cambiaría «Solo cuenta lo publicado por menairos-agente[bot] de tipo Bot» por «Solo cuenta lo publicado por menairos-agente[bot] de tipo Bot y, en la rama director, lo de docs/director/, sea cual sea su autor». En docs/specs/hito-1.md, «Formatos de Menairos 3.2.1», primer párrafo, añadiría «, salvo `docs/director/` en la rama `director`» detrás de «Solo vale lo de la App».
  **Opciones:**
  - **a)** En docs/specs/hito-1.tareas.yaml, T-03, criterio 2, cambiaría «Solo cuenta lo publicado por menairos-agente[bot] de tipo Bot» por «Solo cuenta lo publicado por menairos-agente[bot] de tipo Bot y, en la rama director, lo de docs/director/, sea cual sea su autor». En docs/specs/hito-1.md, «Formatos de Menairos 3.2.1», primer párrafo, añadiría «, salvo `docs/director/` en la rama `director`» detrás de «Solo vale lo de la App». **Consecuencia:** Se escribe en la pasada, como propone el solucionador.
  - **b)** Dejar los documentos como están **Consecuencia:** No cambia nada: lo que señala el hallazgo sigue como está.
  **Recomendación:** a), es lo que propone el solucionador: diseno.md «Intérprete de Menairos 3.2.1» (cree lo de la App y lo de docs/director/), el tipo «El director pregunta» y CU-01 de producto.md. Leído al pie de la letra, el criterio haría imposible ese tipo.
  **Apoyo:** Respuesta de Pedro al informe de la validación.
  **Depende de:** ninguno
  **Decidido por:** pedro
  **Estado:** resuelto
- **V1-R-16** · `docs/diseno.md` § Riesgos
  **Clase:** contradiccion-interna
  **Bloqueante:** no
  **Qué pasa:** Se prevén tests sobre respuestas reales de 3.2.1, mientras que `hito-1.md` § Objetivo y T-01 piden datos inventados. ¿Se exige contrastar los formatos con respuestas reales antes de dar por buena la interpretación? Contexto: La CLI te lo pasa: el revisor lo planteó como pregunta para Pedro.
  **Cambio:** Decisión de Pedro (responde): opción a) En docs/diseno.md, «Riesgos», fila «Menairos cambia sus etiquetas o marcas», cambiaría «con tests sobre respuestas reales de 3.2.1» por «con tests sobre respuestas grabadas e inventadas con la forma de 3.2.1 (ver «Datos»), contrastadas con los repos reales en la «Prueba del director»».
  **Opciones:**
  - **a)** En docs/diseno.md, «Riesgos», fila «Menairos cambia sus etiquetas o marcas», cambiaría «con tests sobre respuestas reales de 3.2.1» por «con tests sobre respuestas grabadas e inventadas con la forma de 3.2.1 (ver «Datos»), contrastadas con los repos reales en la «Prueba del director»». **Consecuencia:** Se escribe en la pasada, como propone el solucionador.
  - **b)** Dejar los documentos como están **Consecuencia:** No cambia nada: lo que señala el hallazgo sigue como está.
  **Recomendación:** a), es lo que propone el solucionador: diseno.md «Datos» (nada de Pedro va al repositorio; los datos de prueba son inventados), y hito-1.md «Objetivo» y T-01, que piden datos inventados.
  **Apoyo:** Respuesta de Pedro al informe de la validación.
  **Depende de:** ninguno
  **Decidido por:** pedro
  **Estado:** resuelto
- **V1-R-06** · `docs/specs/hito-1.tareas.yaml` § T-03
  **Clase:** contradiccion-interna
  **Bloqueante:** B4
  **Qué pasa:** (B4) El tercer criterio exige número, `-R DUEÑO/REPO` y SHA reales en cada orden. La tabla de diseño deja el SHA del PR retenido en la nota, la orden de parada no lleva número y la del director no lleva ninguno de esos valores.
  **Cambio:** En docs/specs/hito-1.tareas.yaml, T-03, criterio 3, «Cada orden es la de la tabla de diseno.md, con número, -R DUEÑO/REPO y SHA reales de la misma lectura» pasa a "Cada orden y su nota son las de la tabla de diseno.md, con los valores reales que esa tabla pide para su tipo (número, -R DUEÑO/REPO y, en la nota del PR retenido, el SHA de la cabeza), de la misma lectura". El resto del criterio no cambia.
  **Apoyo:** diseno.md «Intérprete de Menairos 3.2.1» (tabla de tipos y órdenes): el criterio se ajusta a la tabla, que es la que fija las órdenes. Regla 2, B4.
  **Depende de:** V1-R-11, V1-R-15
  **Decidido por:** solucionador
  **Revisión completa:** no
  **Mirar:** sin revisión completa
  **Estado:** resuelto

### jurisprudencia

- **V1-R-30** · `docs/specs/hito-1.tareas.yaml` § T-03
  **Clase:** jurisprudencia
  **Bloqueante:** no
  **Qué pasa:** (grande) La tarea incorpora dos piezas nuevas con estados propios, el filtro y el botón «Copiar», con sus respectivas tablas y pruebas de Playwright.
  **Cambio:** No se parte T-03 en esta vuelta y no cambio nada. Es la primera vez que se marca como grande, y la regla 5 solo pide partirla si se marca dos vueltas seguidas (este hallazgo, además, no trae la marca «tarea_grande»). Pedro ya decidió en V1-R-11 que las tablas «Estados del filtro» y «Estados del botón «Copiar»» van en hito-1.md, «Lo que le toca a Pedro», y que los criterios 5 y 7 de T-03 las citan sin añadir criterios. Así está escrito, y T-03 sigue con 8 criterios. Si vuelve a marcarse en la vuelta siguiente, se parte; T-03 no es crítica (V1-R-31), así que partirla no cambia qué tareas son críticas.
  **Apoyo:** Decisión de Pedro V1-R-11 (docs/specs/hito-1.md, Decisiones de Pedro); regla de contenido 5; V1-R-31.
  **Depende de:** V1-R-31
  **Decidido por:** solucionador
  **Revisión completa:** no
  **Mirar:** sin revisión completa
  **Estado:** descartado: No se parte T-03 en esta vuelta y no cambio nada. Es la primera vez que se marca como grande, y la regla 5 solo pide partirla si se marca dos vueltas seguidas (este hallazgo, además, no trae la marca «tarea_grande»). Pedro ya decidió en V1-R-11 que las tablas «Estados del filtro» y «Estados del botón «Copiar»» van en hito-1.md, «Lo que le toca a Pedro», y que los criterios 5 y 7 de T-03 las citan sin añadir criterios. Así está escrito, y T-03 sigue con 8 criterios. Si vuelve a marcarse en la vuelta siguiente, se parte; T-03 no es crítica (V1-R-31), así que partirla no cambia qué tareas son críticas.

### mejora

- **V1-R-13** · `docs/specs/hito-1.tareas.yaml` § T-06
  **Clase:** mejora
  **Bloqueante:** no
  **Qué pasa:** Su único criterio exige cerrar los hallazgos altos y medios, pero no exige comprobar los dos recuentos de salida. Sin contrastar la lista con GitHub y el director, una omisión puede pasar inadvertida.
  **Cambio:** En docs/specs/hito-1.tareas.yaml, T-06, criterio único, añadido al final: "; con los repos reales, se contrasta repo a repo lo que le toca a Pedro con GitHub y con el director, y el anexo anota cuántas omisiones y cuántos falsos hubo". Es la mejora 1 de 2 de esta vuelta.
  **Apoyo:** Regla de contenido 3 (un criterio que evita un fallo probable); docs/specs/hito-1.md, «Validación funcional» («Pedro ve todo lo que le espera y nada ya resuelto»).
  **Depende de:** ninguno
  **Decidido por:** solucionador
  **Revisión completa:** no
  **Mirar:** sin revisión completa
  **Estado:** resuelto
- **V1-R-18** · `docs/specs/hito-1.md` § Documentos, especificación y decisiones
  **Clase:** mejora
  **Bloqueante:** no
  **Qué pasa:** T-05 debe extraer tipo, autor de la decisión y fecha de las líneas de metadatos de los ADR. El encargo no da sus etiquetas, formato de fecha ni un ejemplo, y el juego de respuestas de T-01 tampoco exige un ADR.
  **Cambio:** En docs/specs/hito-1.md, «Formatos de Menairos 3.2.1», añadida la viñeta: "**ADR:** `docs/decisiones/NNNN-titulo.md`, con las líneas de metadatos de la plantilla de ADR de Menairos 3.2.1 (sirve de ejemplo `docs/decisiones/0001-typescript-react-y-hono.md` de este repositorio); un ADR sin esas líneas da el aviso de formato no reconocido." En «Respuestas grabadas» de hito-1.md y en T-01, criterio 7, del YAML, añadido «un ADR» a lo que cubre el juego de respuestas. Es la mejora 2 de 2 de esta vuelta.
  **Apoyo:** Regla de contenido 3; docs/specs/hito-1.md, «Documentos, especificación y decisiones» (los ADR se leen de sus líneas de metadatos) y T-05, criterio 4.
  **Depende de:** ninguno
  **Decidido por:** solucionador
  **Revisión completa:** no
  **Mirar:** sin revisión completa
  **Estado:** resuelto
- **V1-R-21** · `docs/specs/hito-1.md` § Estados de un documento
  **Clase:** mejora
  **Bloqueante:** no
  **Qué pasa:** En «Cargando × Llega un resumen nuevo», si desaparece el proyecto, se quita el documento pero no se indica que se descarte la respuesta pendiente. Si se abre otro documento antes de que llegue, la respuesta antigua puede mostrarse en el nuevo estado Cargando.
  **Cambio:** En docs/specs/hito-1.md, «Estados de un documento», la celda Cargando × «Llega un resumen nuevo» dice ahora: "Descarta la respuesta pendiente; si su proyecto ya no está en la lista, lo quita y pasa a Vacía; si está, lo pide de nuevo y sigue en Cargando". La respuesta antigua se descarta en los dos casos, así que no puede aparecer en un documento que se abra después.
  **Apoyo:** Regla de contenido 3. Cuesta una frase y evita un fallo probable (que se muestre una respuesta antigua). Es la única mejora de esta vuelta.
  **Depende de:** ninguno
  **Decidido por:** solucionador
  **Revisión completa:** no
  **Mirar:** sin revisión completa
  **Estado:** resuelto
- **V1-R-27** · `docs/specs/hito-1.tareas.yaml` § T-05
  **Clase:** mejora
  **Bloqueante:** no
  **Qué pasa:** El nuevo criterio excluye las celdas «Se ignora». En «Estados de un documento», si el proyecto desaparece durante la carga, una respuesta tardía llega en Vacía y se ignora. La prueba de esa transición podría terminar al pasar a Vacía sin comprobar el descarte que acaba de añadirse.
  **Cambio:** En docs/specs/hito-1.tareas.yaml, T-05, criterio 7, se añade al final: "; en las celdas que descartan una respuesta, el test hace llegar después la respuesta descartada y comprueba que no cambia lo que se ve (con el proyecto quitado, el documento sigue ausente)". T-05 sigue con 8 criterios. Es la única mejora de esta vuelta (1 de 5).
  **Apoyo:** Regla 3 (una frase que evita un fallo probable) y hito-1.md «Estados de un documento».
  **Depende de:** V1-R-10
  **Decidido por:** solucionador
  **Revisión completa:** no
  **Mirar:** sin revisión completa
  **Estado:** resuelto
- **V1-R-34** · `docs/specs/hito-1.tareas.yaml` § T-03
  **Clase:** mejora
  **Bloqueante:** no
  **Qué pasa:** El nuevo caso de pausa ilegible distingue las paradas de tareas pendientes de las de tareas en curso. El criterio de un caso negativo por tipo permite comprobar «Parada» sin verificar esa distinción.
  **Cambio:** Añadido en docs/specs/hito-1.tareas.yaml, T-03, criterio 1, detrás de «con un caso en que no debe aparecer»: "y, para «Parada», un caso con la pausa ilegible que comprueba el aviso «No se pudo leer la pausa», que no sale la parada de una tarea pendiente y que sí sale la de una tarea en curso que cumple las demás condiciones". T-03 sigue con 8 criterios.
  **Apoyo:** Decisión de Pedro V1-R-17 (docs/specs/hito-1.md, Decisiones de Pedro) y fila «Parada» de docs/diseno.md, «Intérprete de Menairos 3.2.1»; regla de contenido 3 (una frase, sin criterio nuevo).
  **Depende de:** V1-R-31
  **Decidido por:** solucionador
  **Revisión completa:** no
  **Mirar:** sin revisión completa
  **Estado:** resuelto

### alcance-coste-autonomia

- **V1-R-31** · `docs/specs/hito-1.tareas.yaml` § T-03
  **Clase:** alcance-coste-autonomia
  **Bloqueante:** no
  **Qué pasa:** La tarea carece de `critica` y ahora debe garantizar que una ruta con comillas y metacaracteres se pueda pegar en el terminal como argumento literal. Un fallo puede ejecutar órdenes adicionales con los permisos de Pedro. Contexto: El criterio 3 de T-03 ya exige que la ruta vaya como un único argumento literal, con tests de espacios, comillas y metacaracteres. La ruta sale del fichero de repos de Pedro (~/.config/panel-menairos/repos), no de GitHub, y Pedro ve la orden antes de pegarla.
  **Cambio:** Decisión de Pedro (responde): opción a) Dejar T-03 sin marcar
  **Opciones:**
  - **a)** Dejar T-03 sin marcar **Consecuencia:** Se queda como está. El riesgo lo cubren el criterio 3 con sus tests y la comprobación de Pedro en la Validación funcional («una orden copiada funciona en el terminal sin editarla»).
  - **b)** Marcar T-03 como `critica` en hito-1.tareas.yaml, con el motivo «Una ruta mal citada en la orden copiada puede ejecutar órdenes con los permisos de Pedro» **Consecuencia:** T-03 pasa por Pedro antes de fusionarse. Más seguridad, pero el hito es menos autónomo.
  **Recomendación:** a), porque la ruta la escribe el propio Pedro en su fichero local, el criterio 3 ya obliga a probar los casos peligrosos y es coherente con V1-R-10 (T-05 sin marcar).
  **Apoyo:** Respuesta de Pedro al informe de la validación.
  **Depende de:** ninguno
  **Decidido por:** pedro
  **Estado:** resuelto
- **V1-R-36** · `docs/specs/hito-1.tareas.yaml` § T-06
  **Clase:** alcance-coste-autonomia
  **Bloqueante:** no
  **Qué pasa:** El contraste ahora abarca todos los repos de la lista inicial. Si uno resulta inaccesible, su contraste queda pendiente, pero el criterio no dice si Pedro puede dar por terminada la prueba con ese pendiente. Contexto: El criterio de T-06 pide el contraste de todos los repos de la lista inicial, con 0 omisiones y 0 falsos, y deja pendiente el de un repo que no se puede verificar. No dice si con un contraste pendiente T-06 se puede cerrar.
  **Cambio:** Decisión de Pedro (responde): la a, solo para un repo que el panel sí puede leer pero del que no se ha podido verificar algún dato del contraste. Si el repo no se puede leer, manda V1-R-25.
  **Opciones:**
  - **a)** Se puede cerrar: en T-06 añadiría "un contraste pendiente no impide cerrar la prueba; el anexo anota el repo, por qué no se pudo verificar y que queda pendiente" **Consecuencia:** Un repo que no se puede verificar por causas ajenas al panel (sin acceso, borrado) no bloquea el hito, y el pendiente queda anotado.
  - **b)** No se puede cerrar: en T-06 añadiría "la prueba no se cierra mientras quede algún contraste pendiente" **Consecuencia:** Es más exigente, pero el criterio puede volverse imposible de cumplir si un repo no se puede verificar nunca, y el hito queda parado.
  **Recomendación:** a), porque es la lectura literal de V1-R-25 («queda pendiente») y evita un criterio que podría no cumplirse nunca.
  **Apoyo:** Respuesta de Pedro al informe de la validación.
  **Depende de:** ninguno
  **Decidido por:** pedro
  **Estado:** resuelto
- **V1-R-09** · `docs/specs/hito-1.tareas.yaml` § T-01
  **Clase:** alcance-coste-autonomia
  **Bloqueante:** no
  **Qué pasa:** Falta `critica` en la tarea que limita la exposición del servidor, controla el acceso por `Host` y restringe las operaciones de `gh` con la sesión de Pedro. Contexto: T-01 pone las barreras del producto: solo 127.0.0.1, la comprobación del `Host` y `gh` solo con lecturas, usando la sesión de Pedro, que puede escribir. Hoy no hay ninguna tarea marcada como crítica.
  **Cambio:** Decisión de Pedro (responde): opción a) Marcar T-01 como `critica` en hito-1.tareas.yaml
  **Opciones:**
  - **a)** Marcar T-01 como `critica` en hito-1.tareas.yaml **Consecuencia:** Más revisión de Pedro en esa tarea; el fallo que más daño haría («Solo lee», producto.md) pasa por sus ojos.
  - **b)** Dejarla sin marcar **Consecuencia:** Menos trabajo para Pedro; la protección depende solo de los tests de sus criterios 2 y 3.
  **Recomendación:** a), porque la sesión de gh de Pedro puede escribir en todos sus repos, y T-01 es lo único que lo impide.
  **Apoyo:** Respuesta de Pedro al informe de la validación.
  **Depende de:** ninguno
  **Decidido por:** pedro
  **Estado:** resuelto
- **V1-R-10** · `docs/specs/hito-1.tareas.yaml` § T-05
  **Clase:** alcance-coste-autonomia
  **Bloqueante:** no
  **Qué pasa:** Falta `critica` en la tarea que autoriza rutas de documentos y muestra Markdown procedente de GitHub, incluidos los casos de HTML y enlaces maliciosos que sus propios criterios contemplan. Contexto: T-05 decide qué rutas se pueden leer y muestra Markdown de GitHub sin HTML; sus criterios 1 y 5 ya prueban `..`, rutas absolutas, `<script>` y enlaces `javascript:`. diseno.md «Riesgos» da a ese riesgo impacto Medio, y los repos son públicos.
  **Cambio:** Decisión de Pedro (responde): opción b) Dejarla sin marcar
  **Opciones:**
  - **a)** Marcar T-05 como `critica` **Consecuencia:** Más revisión de Pedro en otra tarea más.
  - **b)** Dejarla sin marcar **Consecuencia:** La protección queda en los tests de los criterios 1 y 5; un fallo dejaría ver contenido de repos públicos.
  **Recomendación:** b), porque el impacto es Medio, los datos son de repos públicos y los criterios ya prueban los ataques típicos.
  **Apoyo:** Respuesta de Pedro al informe de la validación.
  **Depende de:** ninguno
  **Decidido por:** pedro
  **Estado:** resuelto

### opciones

- **V1-R-35** · `docs/specs/hito-1.md` § Estados del botón «Copiar»
  **Clase:** opciones
  **Bloqueante:** no
  **Qué pasa:** La nueva tabla da un botón a cada elemento y exige copiar la orden exacta. La fila «Otro» de `docs/diseno.md` exige que no haya orden, al igual que los elementos sin valores reales. T-03 pide mostrar «Copiar» en cada elemento. Contexto: La tabla del botón dice «Cada elemento de la lista tiene su botón», pero «Otro» nunca tiene orden y otros elementos pueden quedarse sin ella. «Lo que le toca a Pedro» ya dice «Sin orden, la nota dice por qué».
  **Cambio:** Decisión de Pedro (responde): opción a) Sin orden no hay ni orden ni botón, solo la nota. En hito-1.md, «Estados del botón «Copiar»», cambiaría la primera frase por "Cada elemento con orden tiene su botón, con su propio estado; sin orden no hay botón y la nota dice por qué". En T-03, criterio 4, cambiaría «orden, «Copiar» y nota» por «orden y «Copiar» (si hay orden) y nota».
  **Opciones:**
  - **a)** Sin orden no hay ni orden ni botón, solo la nota. En hito-1.md, «Estados del botón «Copiar»», cambiaría la primera frase por "Cada elemento con orden tiene su botón, con su propio estado; sin orden no hay botón y la nota dice por qué". En T-03, criterio 4, cambiaría «orden, «Copiar» y nota» por «orden y «Copiar» (si hay orden) y nota». **Consecuencia:** La lista es más limpia y no hay botones que no hacen nada. Los elementos sin orden quedan algo más cortos.
  - **b)** El botón «Copiar» sale desactivado y la nota dice por qué. Se añade a la tabla del botón un estado «Desactivado» (sin eventos que lo cambien) y se cambia el criterio 4 de T-03. **Consecuencia:** Todos los elementos tienen la misma forma, pero hay un botón que no se puede usar, con su estado y sus tests de accesibilidad.
  **Recomendación:** a), porque un botón que nunca copia nada no le sirve a Pedro y la nota ya explica por qué no hay orden.
  **Apoyo:** Respuesta de Pedro al informe de la validación.
  **Depende de:** ninguno
  **Decidido por:** pedro
  **Estado:** resuelto
- **V1-R-03** · `docs/specs/hito-1.md` § Formatos de Menairos 3.2.1
  **Clase:** opciones
  **Bloqueante:** B1
  **Qué pasa:** (B1) No se identifica dónde se leen las dependencias de una tarea ni qué ejecuciones cuentan como vivas. La tabla de seguimiento solo da tarea, estado, paso, sesiones y tiempo. T-03 necesita ambos datos para reconocer una parada y decidir si recomienda relanzar el orquestador. Contexto: La tabla de seguimiento solo da tarea, estado, paso, sesiones y tiempo. hito-1.md dice que el paso `lista` es el de una tarea que podría empezar. No se dice qué ejecuciones cuentan ni qué fecha abre los 10 minutos.
  **Cambio:** Decisión de Pedro (responde): opción a) En hito-1.md «Formatos de Menairos 3.2.1» y en la fila Parada de diseno.md: dependencias hechas = paso `lista` en el seguimiento. Ejecución viva = cualquier ejecución de Actions del repo en cola o en curso. Los 10 minutos cuentan desde lo más reciente entre el fin de la última ejecución y el último comentario de la App en el issue (el de la tarea en curso o el de seguimiento).
  **Opciones:**
  - **a)** En hito-1.md «Formatos de Menairos 3.2.1» y en la fila Parada de diseno.md: dependencias hechas = paso `lista` en el seguimiento. Ejecución viva = cualquier ejecución de Actions del repo en cola o en curso. Los 10 minutos cuentan desde lo más reciente entre el fin de la última ejecución y el último comentario de la App en el issue (el de la tarea en curso o el de seguimiento). **Consecuencia:** Todo sale de lo que ya se lee; una ejecución ajena al orquestador, como la de CI, retrasa el aviso de parada.
  - **b)** Las dependencias salen de `depende_de` en docs/specs/hito-N.tareas.yaml, cruzado con las filas `hecha` del seguimiento, y solo cuentan las ejecuciones de orquestador.yml. **Consecuencia:** Más fiel, pero es una lectura más por repo y un formato más que el intérprete tiene que reconocer.
  **Recomendación:** a), porque hito-1.md ya da `lista` como señal de que la tarea puede empezar y no añade lecturas.
  **Apoyo:** Respuesta de Pedro al informe de la validación.
  **Depende de:** ninguno
  **Decidido por:** pedro
  **Estado:** resuelto
- **V1-R-04** · `docs/diseno.md` § Intérprete de Menairos 3.2.1
  **Clase:** opciones
  **Bloqueante:** B1
  **Qué pasa:** (B1) «Otro» exige la última actividad de una fila y «Prueba del director» exige cuándo se hizo la última tarea. El formato de seguimiento de `hito-1.md` solo contiene una duración por fila. La fecha de actualización del issue puede corresponder a otra tarea. Contexto: La tabla de seguimiento no tiene fechas por fila y la última actualización del issue puede venir de otra tarea. Sin una fuente fijada, cada implementación pondrá una hora distinta.
  **Cambio:** Decisión de Pedro (responde): opción a) En la columna Desde de diseno.md: «Prueba del director», desde la fusión más reciente de los PR de las demás tareas del hito; «Otro», desde el último comentario de la App con la marca de esa tarea. Si no hay ninguna de las dos fechas, se usa la última actualización del issue de seguimiento y la nota lo dice («desde aproximado»).
  **Opciones:**
  - **a)** En la columna Desde de diseno.md: «Prueba del director», desde la fusión más reciente de los PR de las demás tareas del hito; «Otro», desde el último comentario de la App con la marca de esa tarea. Si no hay ninguna de las dos fechas, se usa la última actualización del issue de seguimiento y la nota lo dice («desde aproximado»). **Consecuencia:** El tiempo es el de esa tarea; cuesta leer los PR y los comentarios del hito, que ya se leen para otros tipos.
  - **b)** Los dos tipos usan la última actualización del issue de seguimiento. **Consecuencia:** Más simple, pero lo que espera puede parecer más reciente de lo que es y quedar más abajo en la lista.
  **Recomendación:** a), porque el orden de la lista depende de esa fecha y b) puede esconder lo que más lleva esperando.
  **Apoyo:** Respuesta de Pedro al informe de la validación.
  **Depende de:** ninguno
  **Decidido por:** pedro
  **Estado:** resuelto
- **V1-R-17** · `docs/specs/hito-1.md` § Formatos de Menairos 3.2.1
  **Clase:** opciones
  **Bloqueante:** no
  **Qué pasa:** T-03 necesita distinguir una parada de una pausa. Se menciona la variable de Actions `MENAIROS_PAUSA`, pero no se establece qué hacer si la sesión de Pedro permite leer el repo y no sus variables. Contexto: La parada de tareas pendientes depende de saber si hay pausa; el contrato solo prevé que falle el repo entero. Las paradas de issues `en-curso` no dependen de la pausa.
  **Cambio:** Decisión de Pedro (responde): opción a) El proyecto lleva el aviso «No se pudo leer la pausa» y no muestra paradas de tareas pendientes; lo demás del proyecto se ve igual.
  **Opciones:**
  - **a)** El proyecto lleva el aviso «No se pudo leer la pausa» y no muestra paradas de tareas pendientes; lo demás del proyecto se ve igual. **Consecuencia:** No hay falsos; una parada real de pendientes puede quedar oculta, pero con el aviso a la vista.
  - **b)** Suponer que no hay pausa y mostrar las paradas. **Consecuencia:** No se escapa ninguna parada, pero un proyecto en pausa sale como parado.
  - **c)** Tratar el repo entero como no leído, con github-no-responde. **Consecuencia:** Más simple, pero Pedro pierde todo lo demás de ese proyecto.
  **Recomendación:** a), porque producto.md pide que el panel diga lo que no sabe en vez de mostrar algo falso.
  **Apoyo:** Respuesta de Pedro al informe de la validación.
  **Depende de:** ninguno
  **Decidido por:** pedro
  **Estado:** resuelto

### duda

- **V1-R-28** · `docs/specs/hito-1.md` § Formatos de Menairos 3.2.1
  **Clase:** duda
  **Bloqueante:** B1
  **Qué pasa:** (B1) La corrección comparte el número N con el hito cerrado. El milestone distingue sus issues de tarea, pero falta indicar de dónde salen sus filas de seguimiento. La marca del seguimiento lleva `hito=N` y `tarea=cierre`, sin identificar la corrección. T-04 necesita esas filas para mostrar los estados y las sesiones de las tareas de la corrección. Contexto: La corrección comparte el número N con el hito, y la marca del issue de seguimiento solo lleva hito=N y tarea=cierre. Hoy «Formatos de Menairos 3.2.1» no dice de dónde salen las filas de la corrección, así que T-04 no puede enseñar sus tareas.
  **Cambio:** Decisión de Pedro (responde): la b, y además: el issue de seguimiento del hito N se cierra al fusionar su PR de cierre, y Menairos lo sigue usando cerrado para las tareas de la corrección. El panel tiene que leerlo también cerrado, y las respuestas grabadas incluyen ese caso.
  **Opciones:**
  - **a)** La corrección tiene su propio issue de seguimiento, con la misma marca, dentro del milestone «Hito N.1 — Corrección», y se reconoce por ese milestone. En hito-1.md, «Formatos de Menairos 3.2.1», viñeta «Corrección del hito N», añadiría: "Su issue de seguimiento lleva la misma marca (hito=N, tarea=cierre) y es el que está en su milestone; sus filas son las tareas de la corrección", y su ejemplo tendría una línea «Seguimiento:». **Consecuencia:** Sigue la regla que ya está escrita: lo que separa la corrección del hito es el milestone. El panel lee las filas igual que en un hito normal.
  - **b)** Reutiliza el issue de seguimiento del hito N, que suma las filas de las tareas de la corrección; el panel solo cuenta las filas cuyo issue está en el milestone «Hito N.1 — Corrección». Lo escribiría en la misma viñeta, con su ejemplo. **Consecuencia:** El panel tiene que cruzar cada fila con el milestone de su issue, y además leer un seguimiento que puede estar cerrado con el hito N.
  - **c)** La corrección no tiene seguimiento: el estado de cada tarea sale de su issue y de su PR, y las sesiones y el tiempo quedan vacíos (null). Lo escribiría en la misma viñeta. **Consecuencia:** El detalle de la corrección muestra menos información (sin sesiones, tiempo ni paso), y «Parada» y «Otro» no pueden salir para sus tareas.
  **Recomendación:** a), porque mantiene la regla de que el milestone separa la corrección del hito, siempre que 3.2.1 lo haga así. Si no, la opción que coincida con el formato real.
  **Apoyo:** Respuesta de Pedro al informe de la validación.
  **Depende de:** ninguno
  **Decidido por:** pedro
  **Estado:** resuelto
- **V1-R-11** · `docs/specs/hito-1.tareas.yaml` § T-03
  **Clase:** duda
  **Bloqueante:** no
  **Qué pasa:** (grande) Introduce dos piezas con estados propios, el filtro persistente en la dirección y el botón que pasa de «Copiar» a «Copiada» y vuelve. Ninguna tiene tabla para cambios de selección, navegación o fallo del portapapeles. Contexto: El filtro (Todos o un proyecto, en la dirección) y el botón («Copiar» y «Copiada») tienen estados, pero ninguno tiene tabla. Es la primera vez que T-03 sale como grande: queda registrada y no se parte.
  **Cambio:** Decisión de Pedro (responde): opción a) Añadir ahora, en hito-1.md «Lo que le toca a Pedro», dos tablas sin celdas vacías. Filtro: Todos y Un proyecto, con los eventos elegir, volver atrás en el navegador, abrir una dirección con un proyecto sin pendientes o fuera de la lista (vuelve a Todos) y llegar un resumen sin ese proyecto. Botón: Copiar y Copiada, con los eventos pulsar, pasa el momento y falla el portapapeles (avisa y sigue en Copiar). Los criterios 5 y 7 de T-03 las citarían sin añadir criterios.
  **Opciones:**
  - **a)** Añadir ahora, en hito-1.md «Lo que le toca a Pedro», dos tablas sin celdas vacías. Filtro: Todos y Un proyecto, con los eventos elegir, volver atrás en el navegador, abrir una dirección con un proyecto sin pendientes o fuera de la lista (vuelve a Todos) y llegar un resumen sin ese proyecto. Botón: Copiar y Copiada, con los eventos pulsar, pasa el momento y falla el portapapeles (avisa y sigue en Copiar). Los criterios 5 y 7 de T-03 las citarían sin añadir criterios. **Consecuencia:** Se cumple la regla 4 ya, y la tarea no crece en criterios.
  - **b)** Esperar a la vuelta siguiente: si el revisor vuelve a marcarla, se parte y cada parte lleva su tabla. **Consecuencia:** No se toca nada ahora, pero T-03 sigue sin decir qué pasa si falla el portapapeles o si el proyecto filtrado desaparece.
  **Recomendación:** a), porque la regla 4 se aplica con o sin partición, y las tablas no cambian el alcance.
  **Apoyo:** Respuesta de Pedro al informe de la validación.
  **Depende de:** ninguno
  **Decidido por:** pedro
  **Estado:** resuelto
- **V1-R-19** · `docs/specs/hito-1.md` § Formatos de Menairos 3.2.1
  **Clase:** duda
  **Bloqueante:** no
  **Qué pasa:** T-04 y T-05 deben admitir `Hito N.1 — Corrección`, pero las marcas, la rama de cierre y el fichero de especificación solo se ejemplifican con `N`. No queda claro cómo distinguir los datos de la corrección de los del hito original. Contexto: Los ejemplos solo usan `N`; sin el formato real, los datos de una corrección se pueden mezclar con los del hito original. Afecta a T-04 y T-05.
  **Cambio:** Decisión de Pedro (responde): el formato real de 3.2.1. El milestone se llama «Hito N.1 — Corrección»; sus issues llevan la marca tarea=T-xx hito=N (el mismo N del hito, con ids que no repiten los del hito); sus tareas están en docs/specs/hito-N/correccion.tareas.yaml. No tiene PR de cierre propio: se publica después de fusionar el del hito N, así que puede haber tareas de corrección pendientes con el hito N ya cerrado, y el panel tiene que enseñarlas. Escríbelo en «Formatos de Menairos 3.2.1» con un ejemplo y que entre en las respuestas grabadas.
  **Opciones:**
  - **a)** Pedro da los identificadores reales de 3.2.1, y se escribe en «Formatos» un ejemplo completo de un hito y su corrección (marca, seguimiento, cierre y ruta de la especificación) que también entra en las respuestas grabadas. **Consecuencia:** Queda fijado y se puede probar; Pedro tiene que dar ese dato.
  - **b)** La tarea los saca del código de Menairos 3.2.1 y los deja en su anexo. **Consecuencia:** Pedro no hace nada ahora, pero la especificación no los fija y el revisor no puede comprobarlos.
  - **c)** El hito 1 no admite correcciones: con un «Hito N.1» en curso, el proyecto muestra el aviso de formato no reconocido. **Consecuencia:** Más simple, pero Pedro no ve el estado de los proyectos que estén en una corrección.
  **Recomendación:** a), porque solo Pedro sabe con certeza el formato, y así se puede probar con las respuestas grabadas.
  **Apoyo:** Respuesta de Pedro al informe de la validación.
  **Depende de:** ninguno
  **Decidido por:** pedro
  **Estado:** resuelto

### no-converge

- **V1-R-24** · `docs/specs/hito-1.md` § Estados del detalle de un proyecto
  **Clase:** no-converge
  **Bloqueante:** no
  **Qué pasa:** La nueva celda «Vacía × Llega un resumen nuevo» pide el primer proyecto, mientras que T-04 exige que abrir `/proyecto/DUEÑO/REPO/tareas` muestre el proyecto de la dirección. Si el primer resumen llega con el detalle vacío y la dirección apunta a otro proyecto, falta decidir cuál prevalece. Contexto: La CLI te lo pasa: el revisor lo planteó como pregunta para Pedro.
  **Cambio:** Decisión de Pedro (responde): opción a) En vez de parchear otra celda, propongo definir una sola vez cuál es el proyecto elegido y que la tabla lo use. En docs/specs/hito-1.md, «Proyectos», justo antes de «Estados del detalle de un proyecto», añadiría: "El proyecto elegido es el de la dirección (`/proyecto/DUEÑO/REPO/…`) si está en la lista; si no hay ninguno o ya no está, el primero de la lista." En la columna «Llega un resumen nuevo», las celdas quedarían así. Vacía: "Si hay proyectos, pide el del elegido y pasa a Cargando; si no, sigue en Vacía". Cargando: "Descarta la respuesta anterior y pide el del elegido; sigue en Cargando (sin proyectos, pasa a Vacía)". Con datos y Con error: "Pide el del elegido; pasa a Cargando (sin proyectos, pasa a Vacía)". No cambia lo que ve el usuario respecto de lo que ya está escrito: solo quita la contradicción con el texto y con T-04.
  **Opciones:**
  - **a)** En vez de parchear otra celda, propongo definir una sola vez cuál es el proyecto elegido y que la tabla lo use. En docs/specs/hito-1.md, «Proyectos», justo antes de «Estados del detalle de un proyecto», añadiría: "El proyecto elegido es el de la dirección (`/proyecto/DUEÑO/REPO/…`) si está en la lista; si no hay ninguno o ya no está, el primero de la lista." En la columna «Llega un resumen nuevo», las celdas quedarían así. Vacía: "Si hay proyectos, pide el del elegido y pasa a Cargando; si no, sigue en Vacía". Cargando: "Descarta la respuesta anterior y pide el del elegido; sigue en Cargando (sin proyectos, pasa a Vacía)". Con datos y Con error: "Pide el del elegido; pasa a Cargando (sin proyectos, pasa a Vacía)". No cambia lo que ve el usuario respecto de lo que ya está escrito: solo quita la contradicción con el texto y con T-04. **Consecuencia:** Se escribe en la pasada, como propone el solucionador.
  - **b)** Dejar los documentos como están **Consecuencia:** No cambia nada: lo que señala el hallazgo sigue como está.
  **Recomendación:** a), es lo que propone el solucionador: docs/specs/hito-1.md, «Proyectos» ("el detalle del elegido (el primero, si no se ha elegido ninguno)"), «Página base» (rutas /proyecto/DUEÑO/REPO/PESTAÑA) y el criterio de T-04 "abrir esa dirección muestra ese proyecto".
  **Apoyo:** Respuesta de Pedro al informe de la validación.
  **Depende de:** ninguno
  **Decidido por:** pedro
  **Estado:** resuelto
- **V1-R-25** · `docs/specs/hito-1.tareas.yaml` § T-06
  **Clase:** no-converge
  **Bloqueante:** no
  **Qué pasa:** El nuevo contraste requiere consultar GitHub y el director de cada repo real. El juego de respuestas inventadas de T-01 no permite completarlo y no se identifica qué repos reales forman la muestra de aceptación. Contexto: hitos.md pide el contraste con los repos reales de Pedro y producto.md, con un proyecto real; nada dice qué pasa si un repo no se puede leer. T-06 es manual: la hacen Pedro y el director con su gh real, no con las respuestas grabadas.
  **Cambio:** Decisión de Pedro (responde): opción a) Todos los repos de su lista al empezar; si alguno no se puede verificar, el contraste queda pendiente
  **Opciones:**
  - **a)** Todos los repos de su lista al empezar; si alguno no se puede verificar, el contraste queda pendiente **Consecuencia:** Es la garantía más fuerte de «Nada se escapa»; un repo caído retrasa el cierre del hito.
  - **b)** Todos los repos que se puedan leer; los que no, se anotan en el anexo y no bloquean **Consecuencia:** El hito se cierra antes; un repo sin contrastar puede esconder omisiones.
  - **c)** Basta con un proyecto real de su lista, como dice producto.md **Consecuencia:** La prueba es más corta; la garantía de 0 omisiones queda probada en un solo repo.
  **Recomendación:** a), porque el criterio de salida del hito habla de los repos reales de Pedro y el riesgo que se quiere evitar es justo una omisión.
  **Apoyo:** Respuesta de Pedro al informe de la validación.
  **Depende de:** ninguno
  **Decidido por:** pedro
  **Estado:** resuelto
- **V1-R-20** · `docs/diseno.md` § Contrato de la API
  **Clase:** no-converge
  **Bloqueante:** B1
  **Qué pasa:** (B1) El cambio exige definir una sola vez los campos y tipos de cada respuesta, pero el contrato sigue describiendo las respuestas de éxito en prosa. No determina, por ejemplo, si los estados de las tareas son una lista de cadenas o de objetos. T-01 deja esa decisión a quien implemente el servidor.
  **Cambio:** Cambiada en docs/diseno.md, «Contrato de la API», la frase sobre la forma de las respuestas por: "La tabla fija qué datos lleva cada respuesta. Los nombres de los campos y su estructura los fija la tarea que crea la ruta, en una sola definición que comparten el servidor y la página; las tareas que amplían una ruta la amplían en esa misma definición. Cada elemento de una lista (repo, elemento de lo que le toca, proyecto, tarea, documento, ADR, hito cerrado) es un objeto con los datos que dice la tabla." La frase de las fechas ISO 8601 y el `null` sigue detrás, sin cambios. Así cada estado de tarea es un objeto de la lista de tareas, y el cómo lo decide T-01, que ya tiene el criterio de una sola definición de la forma de las respuestas.
  **Apoyo:** Regla de contenido 1 (el qué, no el cómo; los nombres internos no van en ningún sitio). Es una simplificación en vez de un esquema campo a campo, porque el hallazgo trae no_converge y la pieza ya tuvo hallazgos en la vuelta anterior. No cambia nada que vea el usuario.
  **Depende de:** ninguno
  **Decidido por:** solucionador
  **Revisión completa:** no
  **Mirar:** sin revisión completa
  **Estado:** resuelto
- **V1-R-22** · `docs/specs/hito-1.tareas.yaml` § T-04
  **Clase:** no-converge
  **Bloqueante:** no
  **Qué pasa:** El criterio de un test por fila permite cubrir las cuatro filas sin comprobar ninguna de las transiciones de la nueva columna «Llega un resumen nuevo».
  **Cambio:** En docs/specs/hito-1.tareas.yaml, cambiado "con un test por fila" por "con un test por cada celda que no sea «Se ignora» y por cada caso «si…» de esas celdas" en los criterios de tabla de T-01 («Estados de una lectura»), T-02 («Estados de la pantalla»), T-04 («Estados del detalle de un proyecto») y T-05 («Estados de un documento»). Ninguna tarea cambia su número de criterios.
  **Apoyo:** Regla de contenido 4 (tablas de estados) y criterios comprobables (regla 1). Una regla común simplifica en vez de añadir casos sueltos en T-04, porque el hallazgo trae no_converge. No cambia el alcance ni qué tareas son críticas.
  **Depende de:** ninguno
  **Decidido por:** solucionador
  **Revisión completa:** no
  **Mirar:** sin revisión completa
  **Estado:** resuelto

## Sin resolver

- **V1-R-26** · `docs/diseno.md` § Contrato de la API
  **Clase:** no-converge
  **Bloqueante:** B1
  **Qué pasa:** (B1) La nueva regla exige que cada documento y ADR sea un objeto con los datos de la tabla, pero la respuesta de `/api/proyectos/REPO` no incluye la ruta de ninguno. T-05 exige abrir el documento elegido y la ruta de lectura requiere `RUTA`. Ni el número ni el título de un ADR determinan su ruta según el contrato.
  **Cambio:** El «Contrato de la API» vuelve a tener hallazgos, así que en vez de añadirle otra regla general propongo completar la tabla, que es la que manda («La tabla fija qué datos lleva cada respuesta»). En docs/diseno.md, «Contrato de la API», fila `/api/proyectos/REPO`, cambiaría «los documentos del director que existan» por «los documentos del director que existan (la ruta de cada uno)» y «los ADR (número, título, tipo, quién decidió, fecha)» por «los ADR (ruta, número, título, tipo, quién decidió, fecha)». Debajo de la tabla, al final del párrafo, añadiría esta frase: «La ruta de un documento o de un ADR es la que admite `/api/proyectos/REPO/documento?ruta=RUTA` tal cual». No toco la regla de los objetos por elemento ni las Decisiones de Pedro. Así T-05 puede abrir el documento elegido sin tener que deducir la ruta.
  **Apoyo:** Regla de contenido 2 (B1: sin la ruta, T-05 no puede abrir el documento elegido); docs/diseno.md, «Contrato de la API» («La tabla fija qué datos lleva cada respuesta»); docs/specs/hito-1.md, «Documentos, especificación y decisiones». No cambia lo que ve el usuario, ni el alcance, ni el coste, ni ninguna decisión de Pedro.
  **Depende de:** ninguno
  **Decidido por:** sin-decidir
  **Estado:** sin-resolver
- **V1-R-29** · `docs/diseno.md` § Intérprete de Menairos 3.2.1
  **Clase:** refuerza
  **Bloqueante:** B1
  **Qué pasa:** (B1) El nuevo cálculo de los 10 minutos de «Parada» carece de referencia si el repo todavía no tiene ejecuciones terminadas ni comentarios de la App en el issue correspondiente. Una tarea pendiente con paso `lista` puede cumplir las demás condiciones y no se puede determinar cuándo debe aparecer.
  **Cambio:** En docs/diseno.md, «Intérprete de Menairos 3.2.1», fila «Parada», columna «Desde», detrás de «(el de la tarea en curso o el de seguimiento)» añadiría: "; si solo hay una de las dos fechas, esa; si no hay ninguna, la creación de ese issue, y la nota lo dice («desde aproximado»)". En docs/specs/hito-1.md, «Formatos de Menairos 3.2.1», viñeta «Ejecución viva», añadiría al final la misma frase: "Si solo hay una de las dos fechas, cuenta esa; si no hay ninguna, la creación de ese issue, y la nota lo dice («desde aproximado»)".
  **Apoyo:** Rellena un hueco de la decisión de Pedro V1-R-03 (referencia de los 10 minutos) sin cambiarla: «lo más reciente entre» las fechas que haya. Para el caso sin ninguna fecha sigue la convención de V1-R-04 («desde aproximado» en la nota). Sigue también la regla de diseno.md «Formato que no reconoce»: no se inventa nada.
  **Depende de:** ninguno
  **Decidido por:** sin-decidir
  **Estado:** sin-resolver
- **V1-R-32** · `docs/specs/hito-1.md` § Estados del filtro
  **Clase:** contradiccion-interna
  **Bloqueante:** no
  **Qué pasa:** En ambas filas, «Se vuelve atrás en el navegador» permite pasar a Todos dejando en la dirección un proyecto que ya no se puede filtrar. Abrir esa misma dirección exige quitar el filtro.
  **Cambio:** En docs/specs/hito-1.md, «Estados del filtro», columna «Se vuelve atrás en el navegador», dejaría las celdas así. Fila Todos: "Aplica el filtro de la dirección anterior: si nombra un proyecto que se puede filtrar, pasa a Un proyecto; si no, quita el filtro de la dirección y sigue en Todos". Fila Un proyecto: "Aplica el filtro de la dirección anterior: si nombra un proyecto que se puede filtrar, sigue en Un proyecto con ese; si no, quita el filtro de la dirección y pasa a Todos".
  **Apoyo:** La misma dirección se trataba de dos formas en dos celdas: la columna «Se abre una dirección con ?proyecto=…» ya quita el filtro y la de volver atrás no. Elijo la versión de la columna que ya lo hace. No contradice la decisión V1-R-11, que no dice nada sobre la dirección al volver atrás. La tabla sigue sin celdas vacías (regla 4).
  **Depende de:** ninguno
  **Decidido por:** sin-decidir
  **Estado:** sin-resolver
- **V1-R-33** · `docs/specs/hito-1.tareas.yaml` § T-04
  **Clase:** refuerza
  **Bloqueante:** no
  **Qué pasa:** T-01 incorpora las respuestas de una corrección pendiente con el hito original cerrado, pero ningún criterio de T-04 exige comprobar ese caso. Los tests podrían pasar mostrando las tareas del hito cerrado.
  **Cambio:** En docs/specs/hito-1.tareas.yaml, T-04, criterio 6, lo cambiaría por: "Sin hito en curso el detalle lo dice y muestra los hitos cerrados; con un formato no reconocido muestra el aviso; y con la corrección «Hito N.1 — Corrección» pendiente y el hito N ya cerrado de las respuestas grabadas, el resumen y el detalle la muestran como hito en curso, con solo sus tareas, y el hito N entre los hitos cerrados; con tests". Se amplía un criterio existente, sin añadir otro, así que T-04 sigue en 8. El texto vale sea cual sea la respuesta a V1-R-28.
  **Apoyo:** Decisión de Pedro V1-R-19 («el panel tiene que enseñarlas» y «que entre en las respuestas grabadas»). El criterio 7 de T-01 ya pide esas respuestas, pero ningún criterio de T-04 comprueba lo que se ve.
  **Depende de:** ninguno
  **Decidido por:** sin-decidir
  **Estado:** sin-resolver
- **V1-R-37** · `docs/specs/hito-1.tareas.yaml` § T-03
  **Clase:** mejora
  **Bloqueante:** no
  **Qué pasa:** El nuevo caso de pausa ilegible exige que no aparezca la parada de una tarea pendiente, pero solo exige que la tarea en curso cumpla las demás condiciones. La prueba podría pasar aunque la pendiente se descarte por otro motivo.
  **Cambio:** En docs/specs/hito-1.tareas.yaml, T-03, criterio 1, cambiaría «que no sale la parada de una tarea pendiente» por «que no sale la parada de una tarea pendiente que cumple las demás condiciones». El resto del criterio queda igual, y T-03 sigue con 8 criterios. Las condiciones ya están en la fila «Parada» de docs/diseno.md: paso `lista`, nada en curso ni en revisión y sin ejecuciones vivas desde hace 10 minutos o más. Es una de las 2 mejoras de esta vuelta.
  **Apoyo:** Regla de contenido 3: cuesta media frase y evita que la prueba pase porque la parada se descarta por otro motivo. La decisión de Pedro V1-R-17 (hito-1.md, Decisiones de Pedro) fija qué se comprueba, y la fila «Parada» de docs/diseno.md, «Intérprete de Menairos 3.2.1», da las condiciones.
  **Depende de:** ninguno
  **Decidido por:** sin-decidir
  **Estado:** abierto
- **V1-R-38** · `docs/specs/hito-1.tareas.yaml` § T-01
  **Clase:** mejora
  **Bloqueante:** no
  **Qué pasa:** El nuevo ejemplo de seguimiento cerrado no exige que convivan en la tabla filas del hito N y de su corrección. Con solo filas de la corrección, leer la tabla entera daría el mismo resultado que seleccionar las filas por milestone.
  **Cambio:** En docs/specs/hito-1.tareas.yaml, T-01, criterio 7, cambiaría «el hito N ya cerrado y su issue de seguimiento cerrado» por «el hito N ya cerrado y su issue de seguimiento cerrado, con filas del hito N y de la corrección, cada una con su issue en su milestone». En docs/specs/hito-1.md, «Servidor y lectura de GitHub», párrafo «Respuestas grabadas», añadiría lo mismo detrás de «y su issue de seguimiento cerrado»: «, con filas del hito N y de la corrección, cada una con su issue en su milestone». Así el criterio y la sección dicen lo mismo, y T-01 sigue con 8 criterios. Es una de las 2 mejoras de esta vuelta.
  **Apoyo:** Regla de contenido 3: cuesta una frase y evita que pase una lectura que no separa las filas por milestone. Desarrolla la decisión de Pedro V1-R-28 («las respuestas grabadas incluyen ese caso») y la regla de hito-1.md, «Formatos de Menairos 3.2.1»: lo que separa una tarea de la corrección es el milestone de su issue.
  **Depende de:** ninguno
  **Decidido por:** sin-decidir
  **Estado:** abierto
