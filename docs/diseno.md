# panel-menairos — diseño

> **Estado:** borrador (2026-12-30). Lo escribe `/crear-spec` (fases 4 a 6); los encabezados son
> fijos.

## Arquitectura

Un solo programa en el PC de Pedro, con dos piezas en el mismo puerto, solo en `127.0.0.1`:

```text
navegador de Pedro ──HTTP──▶ servidor local (Node) ──gh api, solo lecturas──▶ GitHub
   (la página)                 │  sirve la página ya construida
                               │  y una API JSON de solo lectura
                               └─ lee la lista de repos (fichero fuera del repositorio)
```

- **La página** (React, en el navegador): pinta lo que le toca a Pedro y los proyectos. No habla
  con GitHub: solo con la API del servidor.
- **El servidor local**: lee GitHub con la sesión de `gh` de Pedro, interpreta lo que deja
  Menairos 3.2.1 y lo sirve ya interpretado. Guarda las lecturas en memoria unos minutos.
- **El intérprete de Menairos**: la única parte que conoce etiquetas, marcas de la App, issue de
  seguimiento, ramas y la rama `director`. Si Menairos cambia, solo cambia esta parte.

## Componentes

### Servidor local

- Escucha solo en `127.0.0.1`, en el puerto 4317 o en el de la variable `PANEL_PUERTO`. Si el
  puerto está ocupado, termina con un mensaje que lo dice; no elige otro.
- Sirve la página ya construida y la API de abajo. Solo acepta `GET`: cualquier otro método
  recibe 405.
- Rechaza con 403 las peticiones cuyo `Host` no sea `127.0.0.1:PUERTO` o `localhost:PUERTO`
  (evita que una web externa lo lea a través del navegador).
- Lee GitHub ejecutando `gh api` con métodos de lectura y nada más; nunca pide ni guarda tokens.
- **Caché:** cada lectura de un repo vale 5 minutos. «Recargar» la descarta y lee de nuevo.
- Lee la lista de repos en cada lectura (ver «Datos»).
- Lee los repos de la lista en paralelo; el fallo de uno no impide mostrar los demás.

### Intérprete de Menairos 3.2.1

Convierte lo que hay en GitHub en «lo que le toca a Pedro» y en el estado de cada proyecto. Solo
cree lo que cree Menairos 3.2.1 (`is_trusted`): lo de la App de Menairos (autor
`menairos-agente[bot]`, de tipo `Bot`) y lo del dueño del repo (su login, de tipo `User`), que es
quien publica los issues de tarea y los milestones con `menairos spec publicar`; y, en la rama
`director`, lo que hay en `docs/director/`.

**Hitos activos, cerrados y en curso:** como los define `docs/specs/hito-1.md`, «Formatos de
Menairos 3.2.1» («Hitos y milestones», «Corrección del hito N» y «Hito en curso»), copiados del
código de Menairos 3.2.1. En resumen: un hito es activo si tiene su fichero de tareas en la rama
por defecto y su seguimiento abierto o sin terminar, o un issue de tarea abierto; está cerrado
cuando su PR `chore/hN-cierre` está fusionado (Menairos nunca cierra su milestone); el hito en
curso es el activo sin cerrar de número más bajo, y un hito cerrado con su corrección publicada
y pendiente cuenta como su corrección. Lo que le toca a Pedro sale de **todos** los hitos
activos, no solo del hito en curso.

**Lo que le toca a Pedro.** Cada elemento tiene tipo, proyecto, referencia, qué hacer, desde
cuándo espera, enlace, orden y nota. La orden es la de `ordenes-pedro.md` del director, con valores
reales (número, `-R DUEÑO/REPO`, SHA); si no puede tener valores reales, no hay orden y la nota dice
por qué.

| Tipo | Cuándo aparece | Desde | Orden |
| --- | --- | --- | --- |
| Escalado | Issue o PR abierto con `necesita-pedro` | Cuando se puso la etiqueta | `gh issue edit N -R REPO --remove-label necesita-pedro`, con la nota «Antes, contesta en el issue» |
| PR retenido | PR abierto de la App, que no es el de cierre, con el último check `politica` en `failure` y título que empieza por «Retenido», y `ci`, `revision` y CodeQL (si lo hay) terminados en verde | Cuando terminó ese check | `gh pr edit N -R REPO --add-label aprobado-pedro`; si la etiqueta ya está, antes la orden que la quita, en la línea de arriba. La nota da el SHA de la cabeza |
| Cierre listo | PR abierto de la rama `chore/hN-cierre` con todos sus checks terminados | Cuando terminó el último | `gh pr view N -R REPO --web`, con la nota «Marca el informe; después, `/menairos:cerrar-hito N --aprobar`» |
| Prueba del director | Issue abierta de la tarea «Prueba del director» con todas las demás tareas del hito hechas | La fusión más reciente de los PR de las demás tareas del hito; si no la hay, la última actualización del issue de seguimiento, y la nota lo dice («desde aproximado») | `gh issue close N -R REPO`, con la nota «Cuando la hayas probado» |
| Parada | De una tarea en curso: issue abierto con `en-curso` de una tarea lanzable (modo automático, ni local ni de Codex; «Formatos», «Orquestador y repaso»), sin PR abierto de su rama, sin `necesita-pedro` y sin ejecución viva desde hace 10 minutos o más. De una tarea pendiente: una fila `pendiente` con paso `lista` de una tarea lanzable, con menos tareas lanzables `en curso` que `autonomia.paralelismo` (1 si falta), sin pausa (ni ilegible ni sin leer), sin «Presupuesto del día agotado» de hoy en los avisos del seguimiento y sin ejecuciones vivas desde hace 10 minutos o más. Ejecución viva: cualquier ejecución de Actions del repo en cola o en curso | Lo más reciente entre el fin de la última ejecución del repo y el último comentario de la App en el issue (el de la tarea en curso o el de seguimiento); si solo hay una de las dos fechas, esa; si no hay ninguna, la creación de ese issue, y la nota lo dice («desde aproximado»); de ahí cuentan los 10 minutos | De una tarea en curso, `gh workflow run repaso.yml -R REPO` (la recupera el repaso); de una pendiente, `gh workflow run orquestador.yml -R REPO` |
| El director pregunta | `docs/director/siguiente.md` de la rama `director` tiene «Esperando a Pedro» | El último commit que cambió ese fichero | `cd RUTA && claude --continue` si la lista da la carpeta del proyecto, con la ruta citada como un único argumento literal, aunque lleve espacios, comillas o caracteres especiales del terminal; si no, `claude --continue` con la nota «En la carpeta del proyecto» |
| Otro | Fila «esperando a Pedro» o «local pendiente» del issue de seguimiento de un hito activo que no es ninguna de las de arriba | El último comentario de la App con la marca de esa tarea; si no lo hay, la última actualización del issue de seguimiento, y la nota lo dice («desde aproximado») | Sin orden; la nota es el «Paso» de la fila (en «local pendiente», «Lánzala con `/implementar N` en local») y el enlace va al issue de seguimiento |

**Formato que no reconoce.** Si algo de Menairos no tiene la forma de la versión 3.2.1 (una marca
o una tabla de seguimiento que no se puede leer), el proyecto lleva el aviso «Formato de Menairos
no reconocido» con lo que falló, y no se inventa nada a partir de ello.

### Contrato de la API

Todas las rutas son `GET`, devuelven JSON y solo las puede llamar la página servida desde
`127.0.0.1` (ver «Servidor local»). `REPO` es `dueño/repo` y tiene que estar en la lista; si no,
404 `repo-fuera-de-la-lista`.

| Ruta | Devuelve | Errores |
| --- | --- | --- |
| `/api/resumen` (con `?recargar=1`, descarta la caché) | Cuándo se leyó; por repo, si se pudo leer y, si no, el código del error; lo que le toca a Pedro (tabla de arriba), de lo que más espera a lo que menos; por proyecto, nombre, hito en curso (número y título), tareas hechas y totales y el estado de cada tarea, en el orden del issue de seguimiento, sesiones gastadas y límite (si lo hay) y cuántas cosas le tocan | 500 `lista-no-legible` si el fichero de la lista existe pero no se entiende; `gh-no-instalado` y `gh-sin-sesion` como error de todos los repos |
| `/api/proyectos/REPO` | El hito en curso con sus tareas (id, título, estado, paso, sesiones, tiempo, issue y PR); los documentos del director que existan, cada uno con su ruta; el extracto de la especificación (objetivo, criterios de salida, validación funcional); los ADR (número, título, tipo, quién decidió, fecha y ruta); cada ruta, tal como la admite `/api/proyectos/REPO/documento`; los hitos cerrados (número, título, versión, fecha, release); los enlaces a issues y PRs del repo | 404 `repo-fuera-de-la-lista`; 502 `github-no-responde`, `repo-no-encontrado` |
| `/api/proyectos/REPO/documento?ruta=RUTA` | Título, Markdown y enlace a GitHub del documento | 400 `ruta-no-permitida` si `RUTA` no es de `docs/director/` en la rama `director`, de `docs/decisiones/` o de `docs/specs/`; 404 `documento-no-encontrado` |

Los errores llevan `{ "error": "código", "detalle": "texto para Pedro" }`.

La tabla fija qué datos lleva cada respuesta. Los nombres de los campos y su estructura los fija la
tarea que crea la ruta, en una sola definición que comparten el servidor y la página; las tareas que
amplían una ruta la amplían en esa misma definición. Cada elemento de una lista (repo, elemento de lo
que le toca, proyecto, tarea, documento, ADR, hito cerrado) es un objeto con los datos que dice la
tabla. Las fechas van en ISO 8601 con zona, y un dato que falta va como `null`; no se omite.

### Aspecto

El de la maqueta A, «Instrumento» (`docs/maquetas/propuesta-a.html`), que eligió Pedro; la
maqueta B queda solo como registro.

- **Colores:** fondo aluminio `#e9eaec` y tinta casi negra en claro; fondo `#141517` y tinta clara
  en oscuro; un solo acento naranja `#ff4f00` para lo que espera a Pedro.
- **Tipografía:** Geist y Geist Mono, servidas en local con Fontsource, sin llamar a Google Fonts
  (con fuentes del sistema de reserva, si no cargan).
- **Tema:** claro u oscuro según el sistema; sin selector en el producto.
- **Pantalla:** arriba, el titular con cuántas cosas le tocan, el filtro por proyecto, la escala
  de tiempo y la lista con la orden y «Copiar»; abajo, la lista de proyectos a la izquierda y el
  detalle con pestañas a la derecha (en pantallas estrechas, uno debajo del otro).
- **Accesibilidad mínima:** contraste legible en los dos temas, foco visible, todo se puede usar
  con el teclado, objetivos de 44 px y sin movimiento si el sistema pide reducirlo.
- **Markdown:** los documentos se muestran formateados, sin HTML incrustado y con enlaces que solo
  pueden ser `http` o `https`.

## Datos

El panel no guarda nada propio: todo sale de GitHub en cada lectura y vive en memoria mientras
dura la caché.

- **La lista de repos:** el fichero `~/.config/panel-menairos/repos`, fuera del repositorio. Una
  línea por repo: `dueño/repo` y, opcional, separada por espacios, la carpeta local del proyecto
  (para la orden de «El director pregunta»). Las líneas vacías y las que empiezan por `#` se
  ignoran. Un repo repetido cuenta una vez.
- **Sin el fichero, o vacío:** el panel lo dice y explica cómo crearlo, con un ejemplo.
- **Nada de Pedro va al repositorio:** ni la lista, ni respuestas de GitHub. Los datos de prueba
  son inventados o sacados de repos públicos de ejemplo.

## Stack

Decisión y alternativas en [ADR 0001](decisiones/0001-typescript-react-y-hono.md).

- **Plantillas de stack:** `base` y `typescript-node` (Node 26, npm, TypeScript 7, Vite 8, Vitest,
  Playwright y Biome).
- **Página:** React 19 con React Router 8 en modo SPA (`ssr: false`), el framework recomendado de
  la plantilla.
- **Servidor:** Hono 4 con su adaptador de Node (`@hono/node-server`, serie 2.x).
- **Markdown:** markdown-it, con el HTML incrustado desactivado.
- **Fuentes:** Geist y Geist Mono de Fontsource (`@fontsource/geist` y `@fontsource/geist-mono`),
  servidas en local: la página no llama a Google Fonts.
- **GitHub:** la orden `gh` de Pedro (no es una dependencia de npm).
- **Versiones:** ninguna con menos de 7 días publicada (la regla de la plantilla); se fijan en
  `package-lock.json`.
- **Las dependencias de la página y del servidor entran con el entorno** (`/preparar-entorno`),
  antes del primer commit: así ninguna tarea las añade y ninguna tiene que ir en modo manual.

## Entornos

- **Desarrollo y uso:** el PC de Pedro, WSL2 con Node 26 y npm 11 (Node 26.15.1 y npm 11.21.3,
  comprobado el 2026-12-30) y su sesión de `gh`. El navegador es el de Windows, que llega al
  `127.0.0.1` de WSL.
- **Arrancar el panel:** una orden de npm construye la página y arranca el servidor; la dirección
  sale en el terminal.
- **Pruebas y CI (GitHub Actions):** sin red hacia GitHub y sin sesión de `gh`. El servidor puede
  leer respuestas grabadas de una carpeta en lugar de llamar a `gh` (variable
  `PANEL_RESPUESTAS`); los tests y las pruebas de Playwright usan siempre esas respuestas.
- **Repositorio:** `pdromer0/panel-menairos`, público como los demás proyectos de Pedro.
- **Modo de trabajo:** automático en GitHub Actions (construcción en nivel alto: solo para en el
  cierre).

## Coste

- **Construirlo:** 0 €. Repositorio público y Actions gratis para repos públicos; las sesiones de
  Menairos van con la cuota de Pedro, con un límite de 20 sesiones para el hito 1.
- **Mantenerlo:** 0 €. Corre en el PC de Pedro; sin servicios, dominios ni cuentas nuevas.

## Riesgos

| Riesgo | Probabilidad | Impacto | Qué se hace |
| --- | --- | --- | --- |
| Menairos cambia sus etiquetas o marcas | Media | Alto: el panel enseñaría algo falso | Todo en el intérprete, con tests sobre respuestas grabadas e inventadas con la forma de 3.2.1 (ver «Datos»), contrastadas con los repos reales en la «Prueba del director»; lo que no reconoce se avisa, no se inventa |
| Límite de la API de GitHub con varios repos | Baja | Medio: lecturas fallidas | Caché de 5 minutos y lecturas solo de lo necesario; el fallo de un repo no tumba los demás |
| Una web externa lee el panel desde el navegador de Pedro | Baja | Alto: vería datos de sus repos | Solo `127.0.0.1`, comprobación del `Host` y solo `GET` |
| Una orden copiada con un valor equivocado | Media | Medio: Pedro actuaría sobre otro PR | Valores leídos en la misma lectura que el elemento, con el SHA de la cabeza; sin valores reales, no hay orden |
| HTML malicioso en un documento | Baja | Medio | Markdown sin HTML incrustado y enlaces solo `http(s)` |
| La lista de repos acaba en el repositorio | Baja | Medio: datos de Pedro públicos | Vive en `~/.config/panel-menairos/` y no hay nada en el repo que la lea de dentro |
