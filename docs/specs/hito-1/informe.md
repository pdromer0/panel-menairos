# Informe del hito 1

<!-- Lo genera `menairos informe 1`. Marca tus veredictos aquí mismo (6.2); `menairos cierre --aprobar` los lee. -->

Cambia `Versión: pendiente` por la versión que se publica (`X.Y.Z`): la etiqueta y la Release serán `vX.Y.Z`.

Versión: 0.1.0

## Decisiones marcadas

69 decisiones en el hito (0 de Pedro, 69 del agente); 6 marcadas, difíciles de revertir o de impacto alto o señaladas por el revisor (6).

Cambia cada `Veredicto: pendiente` por `aceptada`, `corregir` o `elevar-a-adr`.

### T-03-D2

- Tarea: T-03 · Decidida por: agente · Reversibilidad: reversible · Impacto: bajo · Marcada por el revisor

> **Decisión:** Las marcas de hito (menairos:publicado) se aceptan por su marca y su título sin comprobar quién creó el milestone: las grabaciones de GitHub de milestones no traen creator. Todo lo demás (issues, PR, comentarios) solo cuenta si lo publica menairos-agente[bot] de tipo Bot; el resto es dato ignorado. Lo de docs/director/ de la rama director cuenta sea quien sea su autor.
>
> **Motivo:** La especificación pide el filtro de autor sobre lo que se publica en issues y comentarios y no dice qué hacer con los milestones; exigirlo contradiría las grabaciones de la propia especificación.
>
> **Alternativas:**
> - Exigir creator = App en los milestones
> - Ignorar los milestones y sacar el hito de los issues

Veredicto: aceptada

### T-04-D2

- Tarea: T-04 · Decidida por: agente · Reversibilidad: reversible · Impacto: bajo · Marcada por el revisor

> **Decisión:** Las sesiones gastadas son la suma de la columna Sesiones de las filas del hito en curso. El límite solo sale de docs/director/seguimiento.json (limite_sesiones, entero mayor que 0) y solo vale si su campo hito falta o es el del hito en curso; sin límite el detalle dice «Sesiones N». Un seguimiento.json mal formado da un aviso de formato y deja el límite sin dato.
>
> **Motivo:** La tabla de seguimiento no trae límite y el del director es de un hito concreto: mostrar el de otro hito daría un «6 / 20» falso. Un aviso es mejor que adivinar.
>
> **Alternativas:**
> - Usar el límite aunque sea de otro hito
> - Poner un límite por defecto
> - No enseñar sesiones

Veredicto: aceptada

### T-05-D1

- Tarea: T-05 · Decidida por: agente · Reversibilidad: reversible · Impacto: bajo · Marcada por el revisor

> **Decisión:** Los documentos del director, el extracto de la especificación y los ADR se leen aparte de la lectura del repo (read-docs.ts), con su propia caché de 5 minutos que «Recargar» (/api/resumen?recargar=1) vacía. Si esa lectura falla, el detalle del proyecto da el 502 con el código del error, igual que cuando falla la del repo.
>
> **Motivo:** Así /api/resumen no hace lecturas que solo necesita el detalle y los tests de T-03 y T-04 no cambian. Que un fallo tumbe el detalle entero sigue la regla de la lectura del repo: nada se enseña a medias.
>
> **Alternativas:**
> - Leerlos dentro de readRepo, con el resto del repo
> - Degradar: dar las tareas y un campo de error de documentos que las tres pestañas enseñan

Veredicto: aceptada

### T-07-D2

- Tarea: T-07 · Decidida por: agente · Reversibilidad: reversible · Impacto: bajo · Marcada por el revisor

> **Decisión:** El hito en curso es el activo más bajo (o su corrección publicada, si el hito N está cerrado). La «Prueba del director» y «Otro» se calculan con todos los hitos activos; la «Parada» de tareas pendientes sigue siendo solo la del hito en curso. Un hito cuyo seguimiento está cerrado es activo solo si alguna fila no es «hecha» (los estados son la lista cerrada de 3.2.1: no hay otro final), y lo que no se lee de la tabla de un hito que no es activo no se avisa.
>
> **Motivo:** El issue pide «esperando a Pedro» de un hito activo que no es el en curso; una parada de tarea pendiente sin ese hito en curso no tiene a quién enseñar su milestone.
>
> **Alternativas:**
> - Calcularlo todo con todos los hitos activos
> - Mirar solo el hito en curso

Veredicto: aceptada

### T-08-D3

- Tarea: T-08 · Decidida por: agente · Reversibilidad: reversible · Impacto: bajo · Marcada por el revisor

> **Decisión:** La fecha de «hoy» del presupuesto («Presupuesto del día agotado (AAAA-MM-DD)» bajo «### Avisos» del seguimiento) es la de UTC del instante de lectura; un día distinto no cuenta.
>
> **Motivo:** Las horas de GitHub son UTC (Z) y los runners de Actions, donde Menairos escribe el aviso, también; con la hora local del servidor el mismo repo daría una Parada u otra según dónde corra el panel. El código de budget_notice no está en este repo y no se ha podido comprobar: queda dicho en el anexo.
>
> **Alternativas:**
> - Usar la hora local del servidor
> - Comparar solo el mes y el día

Veredicto: aceptada

### T-09-D3

- Tarea: T-09 · Decidida por: agente · Reversibilidad: reversible · Impacto: bajo · Marcada por el revisor

> **Decisión:** seguimiento.json se lee como dice la especificación (hito-1.md, «Rama director»): hito es obligatorio, un entero desde 0; limite_sesiones es opcional (sin él, el límite es null y las sesiones salen sin límite y sin aviso) y, si está, un entero desde 1. Un fichero sin hito, o con limite_sesiones o hito en null (que no son un entero), da el aviso de formato; solo la ausencia de la clave limite_sesiones vale.
>
> **Motivo:** H-15 y el criterio 3: el lector exigía limite_sesiones y rechazaba hito 0. La revisión de la ronda 1 señaló que dejar hito opcional contradecía la letra de la especificación, que solo marca como opcional limite_sesiones.
>
> **Alternativas:**
> - Dejar hito opcional, como había antes (contradice la letra de la especificación)
> - Tratar limite_sesiones null como ausente (la especificación dice «entero desde 1»: null no lo es)

Veredicto: corregir

## Validación funcional

El agente ha ejecutado cada ✅: `[x]` es que su orden pasó. Las 👁 son tuyas: marca `[x]` lo que funciona (con un matiz, añade `nota: …` detrás), o cambia `[ ]` por `[!]` y añade `fallo: …` con lo que has visto.

En el PR de cierre de Actions, marca cada ✅ por su id en tu «Request changes»: `V2: al siguiente hito` para una que falla, y `V3: relanzar`, `V3: pasa` o `V3: falla` para una no-ejecutada.

- [x] ✅ Lint sin avisos — `npm run lint`
  Comprobación `V1`: pasa <!-- menairos:comprobacion id=V1 resultado=pasa -->
- [x] ✅ Tipos correctos — `npm run typecheck`
  Comprobación `V2`: pasa <!-- menairos:comprobacion id=V2 resultado=pasa -->
- [x] ✅ Tests unitarios con respuestas grabadas, sin red ni `gh` — `npm test`
  Comprobación `V3`: pasa <!-- menairos:comprobacion id=V3 resultado=pasa -->
- [x] ✅ La página se construye — `npm run build`
  Comprobación `V4`: pasa <!-- menairos:comprobacion id=V4 resultado=pasa -->
- [x] ✅ Recorrido en el navegador con respuestas grabadas: lo que le toca, filtro, copiar, proyectos y pestañas — `npm run test:e2e`
  Comprobación `V5`: pasa <!-- menairos:comprobacion id=V5 resultado=pasa -->
- [x] 👁 Con su lista real, Pedro ve todo lo que le espera y nada ya resuelto.
- [x] 👁 Una orden copiada del panel funciona en el terminal sin editarla.
- [x] 👁 «Recargar» refleja un cambio hecho en GitHub.
- [x] 👁 El aspecto es el de la maqueta A en claro y en oscuro, también en una ventana estrecha.

## Capturas

Las hacen los tests de navegador al cerrar el hito, con datos de prueba (`menairos informe N --capturas`). Están en `capturas/`, junto a este informe.

![documentos](capturas/documentos.png)

![estrecha](capturas/estrecha.png)

![inicio](capturas/inicio.png)

![lo-que-te-toca](capturas/lo-que-te-toca.png)

![tema-oscuro](capturas/tema-oscuro.png)

## Métricas

9 tareas; 9 con PR, de ellos 9 fusionados. PR descartados por su autor o su rama: 0.

| Tarea | PR | Estado | Abierto → fusionado | Plan aprobado | N3 | Rondas | Ajustes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| T-01 | [#10](https://github.com/pdromer0/panel-menairos/pull/10) | fusionado | 2:02:12 | 2026-12-31T13:18:10Z | 10 s | 0 | no |
| T-02 | [#12](https://github.com/pdromer0/panel-menairos/pull/12) | fusionado | 0:24:23 | 2026-12-31T15:52:24Z | 14 s | 0 | sí |
| T-03 | [#13](https://github.com/pdromer0/panel-menairos/pull/13) | fusionado | 0:08:04 | 2026-12-31T16:45:14Z | 13 s | 0 | no |
| T-04 | [#14](https://github.com/pdromer0/panel-menairos/pull/14) | fusionado | 0:06:05 | 2026-12-31T17:33:50Z | 26 s | 0 | no |
| T-05 | [#15](https://github.com/pdromer0/panel-menairos/pull/15) | fusionado | 0:22:49 | 2026-12-31T18:13:17Z | sin dato | 0 | sí |
| T-07 | [#18](https://github.com/pdromer0/panel-menairos/pull/18) | fusionado | 0:06:02 | 2027-01-01T17:00:45Z | 16 s | 0 | no |
| T-08 | [#21](https://github.com/pdromer0/panel-menairos/pull/21) | fusionado | 0:07:15 | 2027-01-01T18:37:00Z | 27 s | 0 | no |
| T-09 | [#25](https://github.com/pdromer0/panel-menairos/pull/25) | fusionado | 2:05:41 | 2027-01-01T19:46:11Z | 28 s | 0 | sí |
| T-06 | [#22](https://github.com/pdromer0/panel-menairos/pull/22) | fusionado | 11:54:26 | ilegible | ilegible | 0 | no |

## Métricas de la especificación

Salen del Resumen de `docs/specs/revision-hito-1.md`. El tiempo de Pedro se mide con marcas de hora y es una cota superior; se corrige en ese informe. Sin un informe de formato 2, todo sale como «sin dato».

- **Tiempo de Pedro:** 931 min (medido: cota superior)
- **Vueltas:** 3
- **Pasadas:** 3
- **Hallazgos:** 40 (detalle 1, refuerza 8, contradiccion-interna 5, jurisprudencia 1, mejora 9, alcance-coste-autonomia 4, opciones 4, duda 3, no-converge 5)
- **Hallazgos que le llegaron a Pedro:** 20
- **Revocado por Pedro:** 0 de 20 (0 %)

## Consumo y guardarraíles

24 sesiones con métricas (24 de las tareas); duración 5:08:26 y 2817 turnos, sin dato en 0 y 0.

| Tarea | Papel | Intento | Ejecución | Duración | Turnos |
| --- | --- | --- | --- | --- | --- |
| T-01 | implementar | 1 | 52969182707 | 0:39:06 | 278 |
| T-01 | revisar | 1 | 52975219863 | 0:04:05 | 11 |
| T-02 | implementar | 1 | 52993201179 | 0:21:35 | 205 |
| T-02 | revisar | 1 | 52996897507 | 0:03:31 | 10 |
| T-02 | corregir | 1 | 52997696151 | 0:08:55 | 139 |
| T-02 | revisar | 1 | 52999428240 | 0:03:59 | 12 |
| T-03 | implementar | 1 | 53000568838 | 0:38:50 | 360 |
| T-03 | revisar | 1 | 53006788946 | 0:05:58 | 10 |
| T-04 | implementar | 1 | 53007964756 | 0:29:43 | 310 |
| T-04 | revisar | 1 | 53012918460 | 0:04:17 | 11 |
| T-05 | implementar | 1 | 53013821901 | 0:23:32 | 237 |
| T-05 | revisar | 1 | 53017779917 | 0:03:29 | 10 |
| T-05 | corregir | 1 | 53018540199 | 0:09:16 | 132 |
| T-05 | revisar | 1 | 53020135340 | 0:04:00 | 13 |
| T-07 | implementar | 1 | 53168994922 | 0:29:26 | 298 |
| T-07 | revisar | 1 | 53172994223 | 0:04:01 | 11 |
| T-08 | implementar | 1 | 53180824248 | 0:33:07 | 412 |
| T-08 | revisar | 1 | 53185286051 | 0:05:11 | 11 |
| T-09 | implementar | 1 | 53189394958 | 0:16:15 | 196 |
| T-09 | revisar | 1 | 53191770698 | 0:03:15 | 13 |
| T-09 | corregir | 1 | 53192346857 | 0:03:06 | 33 |
| T-09 | revisar | 1 | 53192975287 | 0:03:27 | 13 |
| T-09 | corregir | 1 | 53193580530 | 0:05:44 | 81 |
| T-09 | revisar | 1 | 53194563864 | 0:04:27 | 11 |

**Tokens por modelo**

| Modelo | Entrada | Salida | Caché leída | Caché creada |
| --- | --- | --- | --- | --- |
| `claude-opus-5-5` | 1046 | 497935 | 44156772 | 2279637 |
| `claude-sonnet-5-5` | 18296 | 1448803 | 233389108 | 3756326 |

**Disparos de las sesiones**

- T-01 · implementar · intento 1: `tope-turnos` · 278 de 275
- T-01 · implementar · intento 1: `sesion-turnos` · 278 de 275
- T-03 · implementar · intento 1: `tope-turnos` · 360 de 275
- T-03 · implementar · intento 1: `sesion-turnos` · 360 de 275
- T-04 · implementar · intento 1: `tope-turnos` · 310 de 275
- T-04 · implementar · intento 1: `sesion-turnos` · 310 de 275
- T-05 · implementar · intento 1: `sesion-turnos` · 237 de 275
- T-07 · implementar · intento 1: `tope-turnos` · 298 de 275
- T-07 · implementar · intento 1: `sesion-turnos` · 298 de 275
- T-08 · implementar · intento 1: `tope-turnos` · 412 de 275
- T-08 · implementar · intento 1: `sesion-turnos` · 412 de 275

**Denegaciones**

`Bash` 233

**Órdenes denegadas, por programa**

`cd` (44) · `cat` (19) · `otro` (17) · `grep` (15) · `menairos` (15) · `node` (13) · `uv` (13) · `sed` (10) · `git` (9) · `npm` (9) · `ls` (8) · `date` (7) · `npx` (6) · `printf` (6) · `python3` (6) · `rm` (6) · `mkdir` (5) · `for` (4) · `find` (3) · `jq` (3) · `n1.sh` (3) · `n3.sh` (3) · `cp` (2) · `env` (2) · `awk` (1) · `echo` (1) · `mv` (1) · `test` (1) · `timeout` (1)

**Avisos de las sesiones**

6 en total: `n3-sin-dato` 1, `tope-con-entrega` 5.

- T-01 · implementar · intento 1: `tope-con-entrega`
- T-03 · implementar · intento 1: `tope-con-entrega`
- T-04 · implementar · intento 1: `tope-con-entrega`
- T-05 · corregir · intento 1: `n3-sin-dato`
- T-07 · implementar · intento 1: `tope-con-entrega`
- T-08 · implementar · intento 1: `tope-con-entrega`

**Presupuesto del día**

Ningún aviso.

**Hito**

Sin disparo: 24 sesiones de las tareas.

## Desviaciones y pendientes

Ninguna.

## Disparadores del método

Estado de cada módulo en `menairos.toml` y su disparador escrito. Los disparadores se evalúan a mano.

| Módulo | Estado | Disparador | Evaluación |
| --- | --- | --- | --- |
| revisor_plan | activo | sin disparador definido | a mano |
| mutante | inactivo | más de 2 versiones incorrectas por tarea, o el árbol se ensucia (5.7) | a mano |
| orquestador | sin efecto | sin disparador definido | a mano |
| auto_merge | sin efecto | sin disparador definido | a mano |

## Ajustes propuestos

Los propone un script sin modelo. Acepta o rechaza cada uno en tu «Request changes» del PR de cierre (`A1: acepto`, `A2: rechazo`): el que no cites queda rechazado, y los aceptados se escriben en `menairos.toml`.

- `A1` · `guardarrailes.max_turnos.implementacion` = 470 <!-- menairos:ajuste id=A1 clave=guardarrailes.max_turnos.implementacion valor=470 -->

## Lecciones del método

Cambia «Ninguna.» por una lista, con un elemento `- …` por lección sobre Menairos: `menairos cierre --aprobar` abre un issue por cada una en el repo de Menairos.

- /preparar-entorno no instala las librerías que fija el ADR del stack, y la especificación da por hecho que sí.
- La validación compara los documentos entre sí, pero no con datos reales: no vio los formatos, los volúmenes ni el hito 0 que rompían el producto.
- Los formatos que Menairos deja en GitHub (seguimiento, marcas, milestones y cierre) no están documentados para quien los lea desde fuera.
- El revisor bloquea un PR por faltas solo de documentación, y eso agota las rondas de corrección.
- El tope de 275 turnos de implementación se queda corto: 5 de 8 sesiones lo pasaron y todas entregaron.
