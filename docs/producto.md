# panel-menairos — producto

> **Estado:** borrador (2026-12-30). Lo escribe `/crear-spec` (fase 2); los encabezados son fijos.

## Visión

Un panel web en el PC de Pedro que reúne en una sola pantalla lo que Menairos y su director
esperan de él y cómo va cada uno de sus proyectos. Arriba, lo que le toca, con la orden lista para
copiar; debajo, cada proyecto con su hito, sus tareas, sus documentos y sus decisiones. Pedro deja
de recorrer issues, PRs y ramas de varios repos para saber qué hacer y cómo va todo.

El panel solo lee: lo que haya que hacer se hace en GitHub o en el terminal, con el enlace o con
la orden que da el panel.

## Problema

Pedro lleva varios proyectos con Menairos a la vez. Lo que le toca hacer (responder un escalado,
aprobar un PR retenido, cerrar la «Prueba del director», revisar un cierre, ver una parada,
contestar al director) está repartido entre etiquetas, checks, comentarios de la App, issues de
seguimiento y la rama `director` de cada repo.

Hoy se entera por los avisos del vigilante o abriendo GitHub repo a repo, y para actuar tiene que
componer él cada orden (número, repo, SHA). Lo que no ha llegado como aviso, o llegó con la sesión
cerrada, se queda esperando sin que nadie lo vea. Tampoco hay un sitio donde leer de un vistazo
la especificación, los documentos del director y las decisiones de cada proyecto.

## Usuarios

- **Pedro**, el único usuario: dirige sus proyectos con Menairos y el director, en su PC, con su
  sesión de `gh` ya iniciada. Necesita saber en segundos qué le toca, en qué proyecto y desde
  cuándo, y actuar sin componer órdenes a mano. Conoce Menairos y GitHub; no quiere configurar
  nada más que la lista de sus repos.

## Casos de uso

- **CU-01 · Ver lo que le toca.** Pedro abre el panel y ve, de todos los repos de su lista, cada
  cosa que le espera: escalados abiertos, PRs retenidos esperando `aprobado-pedro`, cierres
  listos, paradas, la «Prueba del director» abierta y lo que el director le pregunta en su
  `siguiente.md`. Cada una dice qué hay que hacer en una línea, el proyecto, cuánto lleva
  esperando y su enlace. Van de la que más lleva esperando a la que menos, y una escala de tiempo
  las sitúa por lo que llevan esperando.
- **CU-02 · Filtrar por proyecto.** Pedro elige un proyecto (o «Todos») y la escala de tiempo y la
  lista de debajo muestran solo lo de ese proyecto, con la cuenta de cada uno en el filtro.
- **CU-03 · Copiar la orden.** Cada cosa que le toca trae la orden completa para lanzarla en su
  terminal, con valores reales (número, repo, SHA) y sin huecos; un botón la copia. Si la orden
  necesita algo que solo Pedro sabe (la respuesta a un escalado), el panel lo dice junto a la
  orden.
- **CU-04 · Ver cómo va un proyecto.** Pedro elige un proyecto y ve su hito en curso (número,
  título, tareas hechas de las totales, sesiones gastadas frente al límite) y la lista de tareas
  con su estado, su paso, sus sesiones, su tiempo y los enlaces a su issue y su PR.
- **CU-05 · Leer los documentos del director.** Dentro del panel, formateados y con su enlace a
  GitHub: acuerdo, niveles, decisiones, siguiente paso y hallazgos.
- **CU-06 · Leer el extracto de la especificación.** Del hito en curso: el objetivo, los criterios
  de salida y la validación funcional, con el enlace a la especificación completa.
- **CU-07 · Ver las decisiones.** Los ADR del proyecto (número, título, tipo, quién decidió,
  fecha), cada uno legible dentro del panel y con su enlace.
- **CU-08 · Ver los hitos cerrados.** Una lista corta con cada hito cerrado: número, título,
  versión, fecha y enlace a su release.
- **CU-09 · Ponerse al día.** Pedro pulsa «Recargar» y el panel vuelve a leer GitHub; siempre dice
  cuándo leyó por última vez.
- **CU-10 · Elegir sus repos.** Pedro edita un fichero con la lista de sus repos, fuera de este
  repositorio; el panel la usa en la siguiente lectura.

## Alcance

**Entra en el hito 1** (el mínimo útil de cada día):

- Lo que le toca a Pedro, con escala de tiempo, filtro por proyecto, enlace y orden para copiar
  (CU-01 a CU-03).
- El estado de cada proyecto: hito en curso, tareas, issues y PRs (CU-04).
- Documentos del director, extracto de la especificación, ADR e hitos cerrados (CU-05 a CU-08).
- Recargar a mano y la lista de repos en un fichero (CU-09, CU-10).
- Tema claro y oscuro según el sistema, con el aspecto de la propuesta A («Instrumento»,
  `docs/maquetas/propuesta-a.html`).

**Fuera, y por qué:**

- **Actuar desde el panel** (aprobar, fusionar, comentar, cerrar): el panel nunca escribe en
  GitHub, para que un fallo suyo no pueda cambiar nada. Se actúa con el enlace o la orden.
- **Consumos, errores y recomendaciones para mejorar Menairos:** hito 2; el hito 1 se centra en lo
  de cada día.
- **Avisos y actualización sola:** ya los da el vigilante; el panel se pone al día al recargar.
- **Acceso desde el móvil o desde internet:** solo en el PC de Pedro, sin exponer nada.
- **Descubrir los repos solo:** la lista la decide Pedro, para no colar repos de prueba.
- **Resúmenes redactados por un modelo:** el extracto de la especificación sale del documento tal
  cual.

## Restricciones

- **Solo lectura:** el panel solo hace lecturas a GitHub, con la sesión de `gh` de Pedro; no guarda
  tokens ni pide cuentas nuevas.
- **Solo local:** escucha únicamente en `127.0.0.1`; nadie más en la red puede abrirlo.
- **Sin coste:** nada de servicios de pago; dependencias de npm pocas y fijadas.
- **Repositorio público:** ni la lista de repos ni ningún dato de Pedro van en el repositorio; la
  lista vive en un fichero fuera de él.
- **Menairos 3.2.1:** lo que el panel reconoce (etiquetas, marcas de la App, issue de seguimiento,
  rama `director`) es lo de esa versión; si cambia, el panel debe decirlo en vez de mostrar algo
  falso.
- **Plataforma:** el PC de Pedro (Linux en WSL, navegador de Windows), con Node instalado.

## Criterios de éxito

- **Nada se escapa:** con un proyecto real de su lista, cada cosa que Menairos o el director tienen
  esperando a Pedro aparece en el panel, y nada de lo que aparece está resuelto ya (0 omisiones y
  0 falsos en la «Prueba del director»).
- **Órdenes que se pegan tal cual:** cada orden copiada funciona sin editarla, con valores reales.
- **Rápido:** Supuesto del director: con 5 repos en la lista, la primera lectura y cada «Recargar»
  (que vuelve a leer GitHub) tardan menos de 10 s, y volver a abrir el panel dentro de los minutos
  de caché, menos de 1 s.
- **Solo lee:** ninguna petición del panel a GitHub cambia nada (comprobado con tests).
- **Útil de verdad:** Pedro sabe qué le toca y cómo va cada proyecto sin abrir GitHub (juicio de
  Pedro en la «Prueba del director»).
