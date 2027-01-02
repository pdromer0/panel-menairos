# Decisiones

## 2027-01-02 · Presupuesto al 100 %: pausa puesta (director)

- **Qué:** la revisión de `dde86e5` llevó el hito 1 a 28 de 28 sesiones (27 de Menairos, 1 del director). Pausa puesta (`MENAIROS_PAUSA=1`, 07:47 UTC), como manda `seguimiento.md`: el cierre sigue; no se lanza nada nuevo. La quita Pedro cuando quiera.

## 2027-01-02 · Cierre del hito 1: A1 rechazado, límite 28 (Pedro)

- **Qué:** Pedro rechaza A1 (`max_turnos.implementacion` 470): el tope de turnos se decide al preparar el hito 2. El límite de sesiones del hito 1 se queda en 28. Subió sus marcas en un solo commit (`dde86e5`): versión 0.1.0, cinco veredictos `aceptada` y T-09-D3 `corregir` (issue de Backlog = H-16), las 4 👁 en `[x]` y cinco lecciones del método.
- **Después:** con el `cierre-listo` de `dde86e5`, darle la orden de `aprobado-pedro`; al llegar a 28 sesiones, la pausa.

## 2027-01-02 · Cierre del hito 1: versión 0.1.0 y los bajos al hito 2 (Pedro)

- **Qué:** Pedro fusionó el PR #22 (`3221406`, 07:20 UTC), que cierra #7 y arranca el cierre. La versión del hito 1 será la **0.1.0** (etiqueta `v0.1.0`, que no existe; `package.json` ya dice 0.1.0 y `--aprobar` no lo compara). No se corrige ningún bajo ahora: H-01, H-02, H-07, H-11, H-14 y H-16 quedan apuntados para el hito 2.
- **Después:** guiar a Pedro paso a paso por `cierre.md` con cada `cierre-listo`.

## 2027-01-01 · Pedro fusiona el PR #25 (T-09) con --admin (excepción suya)

- **Qué:** T-09 escaló por `fusion` tras sus 2 rondas automáticas. Pedro no eligió A ni B: probó el PR #25 con sus repos y lo fusionó él con `--admin` (`5e1b416`, 22:06 UTC), como excepción suya, porque lo que faltaba era solo documentación (los rechazos de `load-document.ts:57` y `load-project.ts:37` en el anexo).
- **T-09-D3:** `hito` es obligatorio (así queda). `limite_sesiones` en `null` debería valer como si faltara, como en `vigil/config.py`; hoy el panel avisa: bajo para el hito 2 (H-16), no se corrige ahora.
- **Después:** añadir esos dos rechazos a la nota del PR #22, abrir en la página el detalle y las cinco pestañas de los cuatro repos reales, corregir la nota y avisar a Pedro.

## 2027-01-01 · T-09: hito 0 y releases de parche (decidido por Pedro)

- **Qué:** Pedro no fusiona el PR #22 porque encontró H-15 (alto): el hito 0 rompe el detalle de `pdromer0/menairos`. Pide una T-09 pequeña, en un PR de especificación como los anteriores y con T-06 dependiendo de ella: (1) el hito 0 vale en todas partes, con tests en la página y en el servidor; (2) H-13, las releases de parche no dan aviso; (3) buscar otros datos válidos de Menairos 3.2.1 que la página rechace.
- **Después:** repetir la prueba abriendo el detalle y las cinco pestañas de cada uno de sus cuatro repos reales y corregir la nota del PR #22.
- **Por qué fuera de las rondas:** lo decide Pedro; las dos rondas del probador ya estaban hechas.

## 2027-01-01 · PR #19 de la ronda 2

- «Formatos» de hito-1.md reescritos desde el código de Menairos 3.2.1, con fichero y función; respuestas reales de los dos repos públicos en `web/respuestas-reales/`; T-08 antes de T-06.
- Decidido por el director y confirmado por Pedro al fusionar el PR #19 (`4763ec6`): en el móvil, elegir un proyecto lleva la página hasta su detalle (H-05). La rama de la especificación es `docs/h1-formatos-reales`, porque `fix/h1-formatos-reales` es la de T-08.

## 2027-01-01 · Ronda 2: T-08 corrige los altos y los medios, con datos reales
- **Qué:** T-08 corrige H-05 (móvil), H-08, H-09 y H-10; H-11 va a la lista del cierre. Dos
  condiciones de Pedro: (1) respuestas grabadas de datos reales, con `gh api` solo GET, de
  `pdromer0/menairos-prueba` y `pdromer0/panel-menairos` (issues, milestones, PR, comentarios y
  seguimiento), recortadas, revisadas para que no lleven nada privado y dentro del PR de la
  especificación; T-08 lleva un test que las lee y comprueba la prueba #7 de `panel-menairos`,
  el escalado #83 y el #109 de `menairos-prueba` y la corrección T-11; (2) los formatos se
  copian del código de Menairos 3.2.1, citando fichero y función. El límite de sesiones sube a
  28. Pedro ve el PR antes de fusionarlo.
- **Por qué:** decisión de Pedro.
- **Quién:** Pedro
- **Peso:** importante
- **Se puede cambiar hasta:** publicar T-08.

## 2027-01-01 · T-07 publicada
- **Qué:** `menairos spec publicar`: issue #17 (T-07) y T-06 depende de él. Orquestador lanzado.
  Al fusionarse T-07, el director repite el contraste con los repos reales de Pedro y le avisa.
- **Por qué:** OK de Pedro.
- **Quién:** Pedro
- **Peso:** importante
- **Se puede cambiar hasta:** que empiece T-07.

## 2027-01-01 · Límite de sesiones del hito 1: 24
- **Qué:** el límite de sesiones del hito 1 sube de 20 a 24.
- **Por qué:** la tarea de corrección T-07 no estaba prevista.
- **Quién:** Pedro
- **Peso:** importante
- **Se puede cambiar hasta:** cerrar el hito 1.

## 2026-12-31 · Los tres medios de la prueba de usuario, dentro de T-07
- **Qué:** T-07 corrige H-03 y también H-04 (lo que le toca en `/proyecto/…`), H-05 (elegir sin
  saltar) y H-06 (escala legible). PR #16 ampliado antes de publicar.
- **Por qué:** decisión de Pedro (D-06 de la hoja).
- **Quién:** Pedro
- **Peso:** importante
- **Se puede cambiar hasta:** publicar T-07.

## 2026-12-31 · Se añade T-07 para corregir H-03
- **Qué:** tarea de corrección T-07 en el hito 1 (PR #16): el panel cree lo del dueño del repo y
  de la App, como `is_trusted` de Menairos 3.2.1, y los hitos activos siguen
  `milestone_status.active`. Cambia la respuesta de V1-R-16 («solo vale lo de la App»).
- **Por qué:** con los repos reales el panel no veía hitos ni tareas (hallazgo alto de la prueba
  del director); unas 2 a 4 sesiones, dentro del límite de 20.
- **Quién:** Pedro
- **Peso:** importante
- **Se puede cambiar hasta:** publicar T-07.

## 2026-12-31 · Avisos al móvil, solo lo de Pedro
- **Qué:** al móvil solo lo que Pedro tiene que aprobar o decidir, y las paradas; lo demás, en el
  resumen del día. El director sigue solo con el hito 1.
- **Por qué:** lo pide Pedro.
- **Quién:** Pedro
- **Peso:** menor
- **Se puede cambiar hasta:** cuando quiera Pedro.

## 2026-12-31 · El panel lee todas las páginas de cada lista de GitHub
- **Qué:** en `hito-1.md`, «Formatos de Menairos 3.2.1» (la leen T-03 y T-04), todas las páginas
  de cada lista con `per_page=100`, solo con `GET`, y un test de más de 100 elementos en T-03 y
  T-04. Sin cambiar los issues publicados (`publicar --seco`: sin cambios). PR #11. Detalles del
  director: `page=N` por lectura, `actions/runs` solo la primera página, `issues/events` hasta
  tener cada `necesita-pedro`, y si falla una página falla la lectura del repo.
- **Por qué:** `menairos` y `menairos-prueba` pasan de 100 issues y PR; con una página el panel
  omitiría cosas que le tocan a Pedro.
- **Quién:** Pedro (los detalles, el director)
- **Peso:** importante
- **Se puede cambiar hasta:** que empiece T-03.

## 2026-12-31 · Especificación del hito 1 aprobada
- **Qué:** un repo de la lista que no se puede leer impide cerrar la «Prueba del director» hasta
  que se pueda leer o Pedro lo quite de la lista. Especificación aprobada; `publicar --seco` da
  `sin-repo`: la publica `/menairos:preparar-entorno` al crear el repo.
- **Por qué:** decisión y OK de Pedro.
- **Quién:** Pedro
- **Peso:** importante
- **Se puede cambiar hasta:** publicar el hito 1.

## 2026-12-31 · Proyecto elegido sin dirección y sin V2
- **Qué:** sin proyecto en la dirección se abre el primero de la columna (el primero con algo que
  le toca a Pedro, si lo hay); aclara «el primero de la lista» de V1-R-24. Sin otra validación:
  D-03, D-04 y el criterio de V1-R-36 se escriben tras cerrar V1, sin revisión.
- **Por qué:** decisión de Pedro.
- **Quién:** Pedro
- **Peso:** importante
- **Se puede cambiar hasta:** publicar el hito 1.

## 2026-12-31 · Informe V1: cuatro respuestas del director por delegación de Pedro
- **Qué:** V1-R-26, la ruta de cada documento y ADR en `/api/proyectos/REPO`. V1-R-29, sin
  fecha de referencia para una parada cuenta la creación del issue, con «desde aproximado».
  V1-R-32, volver atrás trata el filtro igual que abrir la dirección. V1-R-33, T-04 comprueba la
  corrección pendiente con el hito N cerrado. Todas como propuso el solucionador.
- **Por qué:** ninguna toca seguridad, escritura, alcance, tamaño ni límite, ni cambia de forma
  clara lo que ve Pedro; son coherentes con V1-R-03, 04, 11, 19 y 28.
- **Quién:** director, por delegación de Pedro
- **Peso:** menor
- **Se puede cambiar hasta:** publicar el hito 1.

## 2026-12-31 · Tres detalles del panel, decididos por Pedro
- **Qué:** la columna de proyectos pone primero los que tienen algo pendiente para Pedro; la
  pestaña Documentos abre primero el siguiente paso; la pestaña Especificación muestra el
  objetivo, los criterios de salida y la validación funcional del hito en curso.
- **Por qué:** decisiones de Pedro (hoja de comparación, D-03 a D-05).
- **Quién:** Pedro
- **Peso:** importante
- **Se puede cambiar hasta:** publicar el hito 1.
- **Escrito:** en `hito-1.md` y `hito-1.tareas.yaml` tras cerrar V1, sin otra revisión.

## 2026-12-31 · Delegación: el director contesta el informe de V1
- **Qué:** en lo que queda de la validación V1, el director contesta en nombre de Pedro las
  preguntas del informe, tras comprobar el dato en el código de Menairos 3.2.1 si depende de él y
  que no contradiga una respuesta anterior de Pedro. Van a Pedro solo las que afecten a la
  seguridad o a qué puede escribir el panel; cambien el alcance, el tamaño o el límite de
  sesiones; cambien de forma clara lo que ve o puede hacer; o contradigan algo ya decidido.
  Aprobar y publicar siguen siendo de Pedro. Al final, lista de una línea por cada respuesta.
- **Por qué:** lo pide Pedro.
- **Quién:** Pedro
- **Peso:** importante
- **Se puede cambiar hasta:** cuando Pedro quiera.

## 2026-12-31 · Respuestas de Pedro al informe V1 (pasada)
- **Qué:** V1-R-28 b: un solo seguimiento por hito, que añade las tareas de la corrección; se
  cierra al fusionar el PR de cierre y Menairos lo sigue usando cerrado, así que el panel lo lee
  cerrado y las respuestas grabadas lo incluyen. V1-R-31 a: T-03 sin `critica`. V1-R-35 a: sin
  orden no hay botón «Copiar», solo la nota. V1-R-36 a, solo con el repo legible y algún dato sin
  verificar; si no se puede leer, manda V1-R-25. Motivo de crítica de T-01: «Es lo único que
  impide que el panel escriba en GitHub con la sesión de gh de Pedro».
- **Por qué:** respuestas de Pedro.
- **Quién:** Pedro
- **Peso:** importante
- **Se puede cambiar hasta:** publicar el hito 1.

## 2026-12-31 · Respuestas al informe de /validar-spec (V1)
- **Qué:** T-01 pasa a `critica` (su PR espera `aprobado-pedro`); T-05 no. Paradas: dependencias
  hechas = paso `lista`, cualquier ejecución viva cuenta, 10 minutos desde la última actividad.
  «Desde» de la «Prueba del director» y de «Otro», con «desde aproximado» si falta. Sin acceso a la
  pausa, aviso y sin paradas de pendientes. La «Prueba del director» contrasta todos los repos de
  la lista. Formato real de la corrección N.1, incluidas sus tareas con el hito N ya cerrado.
  Tablas del filtro y del botón «Copiar». Cuatro contradicciones menores, como propuso el
  solucionador.
- **Por qué:** respuestas de Pedro (V1-R-03, 04, 09, 10, 11, 14, 15, 16, 17, 19, 24 y 25).
- **Quién:** Pedro
- **Peso:** importante
- **Se puede cambiar hasta:** publicar el hito 1.

## 2026-12-30 · Especificación del hito 1 completa
- **Qué:** repo `pdromer0/panel-menairos` público (Pedro). Seis tareas: T-01 servidor y lectura
  de GitHub, T-02 página base, T-03 lo que le toca, T-04 proyectos, T-05 documentos,
  especificación y decisiones, T-06 «Prueba del director». Ninguna crítica ni escalado previsto.
  Supuestos del director en la fase 8: los formatos de Menairos 3.2.1 van escritos en
  `hito-1.md`; rutas con la pestaña y el filtro en la dirección; textos del titular («Nada te
  espera», singular y plural); formato del tiempo esperando (min, h, d).
- **Por qué:** especificación y stack en nivel alto; la visibilidad la decidió Pedro.
- **Quién:** director (y Pedro, la visibilidad)
- **Peso:** importante
- **Se puede cambiar hasta:** publicar el hito 1.

## 2026-12-30 · Decisiones técnicas de las fases 4 y 5
- **Qué:** React Router 8 en modo SPA (el recomendado de la plantilla); markdown-it sin HTML
  incrustado; las dependencias entran con `/preparar-entorno` (ninguna tarea en modo manual por
  ellas); puerto 4317; caché de 5 minutos; comprobación del `Host` y solo `GET`; lista de repos en
  `~/.config/panel-menairos/repos` con carpeta local opcional; tipo «Otro» para filas «esperando a
  Pedro» que no encajan; respuestas grabadas para tests y CI (`PANEL_RESPUESTAS`).
- **Por qué:** stack en nivel alto; lo que Pedro no nota al usar el panel lo decide el director.
- **Quién:** director
- **Peso:** menor
- **Se puede cambiar hasta:** publicar el hito 1.

## 2026-12-30 · Servidor del panel: Hono 4 con su adaptador de Node
- **Qué:** el servidor Node usa Hono 4 (la 5 aún no tiene 7 días publicada).
- **Por qué:** rutas claras y fáciles de probar con pocas dependencias. Pedro dijo que la pregunta
  sobraba: lo decide el director.
- **Quién:** director
- **Peso:** importante
- **Se puede cambiar hasta:** que empiece T-01.

## 2026-12-30 · Stack en nivel alto y qué se le pregunta a Pedro
- **Qué:** el stack sube a alto para lo que queda del hito 1. Lo técnico que Pedro no notaría al
  usar el panel (librerías del servidor, herramientas, estructura del código) lo decide el
  director y lo avisa en una línea. Solo se le pregunta si cambia lo que ve o puede hacer, cuesta
  dinero, pide una cuenta, afecta a la seguridad o es difícil de deshacer. En la hoja de
  comparación, solo decisiones de producto o de plan.
- **Por qué:** lo pide Pedro.
- **Quién:** Pedro
- **Peso:** importante
- **Se puede cambiar hasta:** en cualquier momento.

## 2026-12-30 · Supuestos del bloque de producto (fases 1 a 3)
- **Qué:** rapidez con 5 repos: primera lectura en menos de 10 s y recarga con caché en menos de
  1 s; si el formato de Menairos cambia, el panel lo dice en vez de mostrar algo falso; en un
  escalado, la orden va con la nota de que antes hay que contestar en el issue; la lista de repos
  se relee en cada lectura.
- **Por qué:** se deducen del acuerdo y de las respuestas P1 a P5; especificación en nivel alto.
- **Quién:** director
- **Peso:** supuesto
- **Se puede cambiar hasta:** publicar el hito 1.

## 2026-12-30 · Aspecto: propuesta A, «Instrumento», con filtro por proyecto
- **Qué:** el panel sigue la maqueta A (`docs/maquetas/propuesta-a.html`): fondo aluminio o casi
  negro, Geist, acento naranja, escala de tiempo con lo que espera y lista con la orden; proyectos
  a la izquierda y detalle con pestañas a la derecha. Añadido: un filtro por proyecto que afecta a
  la escala de tiempo y a la lista de debajo.
- **Por qué:** decisión de Pedro tras ver las dos maquetas.
- **Quién:** Pedro
- **Peso:** importante
- **Se puede cambiar hasta:** cerrar la fase 5 de la especificación.
- **Nota:** en la hoja de comparación, esta decisión está en la hoja `.director` (D-01), no en
  `panel-menairos`.

## 2026-12-30 · El aspecto se elige en la especificación, con dos maquetas
- **Qué:** el director hace dos maquetas en HTML con datos de ejemplo; Pedro las abre en su
  navegador y elige. El aspecto queda en `diseno.md` y T-02 ya no escala. Límite de 21 a 20.
- **Por qué:** decisión de Pedro.
- **Quién:** Pedro
- **Peso:** importante
- **Se puede cambiar hasta:** cerrar la fase 5 de la especificación.

## 2026-12-30 · Especificación: cinco preguntas previas del nivel alto
- **Qué:** P1 «lo que me toca» incluye lo que marca Menairos en GitHub (escalados, PRs retenidos,
  cierres listos, paradas, «Prueba del director» abierta) y el «Esperando a Pedro» del director.
  P2 los documentos se leen dentro del panel, formateados, con su enlace. P3 hito en curso en
  detalle y lista corta de hitos cerrados (fecha, versión, release). P4 cada elemento de «lo que
  me toca» lleva qué hacer, proyecto, tiempo esperando, enlace y la orden lista para copiar.
  P5 tema claro y oscuro según el sistema.
- **Por qué:** respuestas de Pedro.
- **Quién:** Pedro
- **Peso:** importante
- **Se puede cambiar hasta:** cerrar la fase 3 de la especificación.

## 2026-12-30 · Especificación del hito 1 en nivel alto
- **Qué:** la especificación pasa de medio a alto: de 3 a 5 preguntas a Pedro antes del primer
  bloque; el resto lo decide el director, con cada supuesto marcado y avisado. El stack sigue en
  medio (fase 4 con opciones para Pedro).
- **Por qué:** lo pide Pedro.
- **Quién:** Pedro
- **Peso:** importante
- **Se puede cambiar hasta:** en cualquier momento; vale desde que se cambie.

## 2026-12-30 · Stack: TypeScript con Vite y React
- **Qué:** plantilla `typescript-node`; página con Vite y React y servidor Node que llama a `gh`.
- **Por qué:** interfaz más rica y vistosa, y crece bien hacia los gráficos del hito 2. Pedro la
  prefirió a Python con `uv` (la recomendada) y a la página estática.
- **Quién:** Pedro
- **Peso:** importante
- **Se puede cambiar hasta:** cerrar la fase 4 de la especificación.

## 2026-12-30 · Los repos, en una lista que edita Pedro
- **Qué:** el panel lee los repos de un fichero de configuración local, fuera del repo.
- **Por qué:** simple y sin colar repos de prueba; no descubre repos solo.
- **Quién:** Pedro
- **Peso:** importante
- **Se puede cambiar hasta:** publicar el hito 1.

## 2026-12-30 · Alcance partido en dos hitos
- **Qué:** hito 1, la pantalla con lo que le toca a Pedro y el estado de cada proyecto (tareas,
  documentos, decisiones, enlaces); hito 2, consumos, errores y recomendaciones.
- **Por qué:** todo junto pasaba de 8 tareas; así lo de cada día llega antes.
- **Quién:** Pedro
- **Peso:** importante
- **Se puede cambiar hasta:** publicar el hito 1.
