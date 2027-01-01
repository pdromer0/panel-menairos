# Acuerdo

## Hito 1

Aprobado por Pedro el 2026-12-30.

**Objetivo:** un panel web local (solo `localhost`), de solo lectura, que con la sesión de `gh` de
Pedro lee los repos de su lista y muestra en una sola pantalla:
- arriba, lo que le toca: PRs que esperan `aprobado-pedro`, escalados abiertos, paradas y cierres
  listos, cada uno con su enlace;
- debajo, cada proyecto: hito en curso, tareas y su estado, documentos del director, resumen de la
  especificación, decisiones y enlaces a sus issues y PRs.

**Stack:** TypeScript (plantilla `typescript-node`): página con Vite y React; servidor Node pequeño
que llama a `gh`.

**Fuera:**
- Consumos, errores y recomendaciones para Menairos: hito 2.
- Acceso desde el móvil o desde internet.
- Descubrimiento automático de repos.

**⚠ No entra, aunque se espera:**
- Actuar desde el panel (aprobar, fusionar, responder un escalado): solo enlaces.
- No avisa de nada: se pone al día al recargar.
- El «resumen de la especificación» es un extracto del documento (objetivo y criterios), no un
  texto redactado por un modelo.

**Riesgos:**
- Etiquetas y marcas de Menairos que cambian entre versiones → leídas en un solo módulo, con tests
  sobre ejemplos reales de Menairos 3.2.1.
- Límites de la API de GitHub → caché de unos minutos y botón de recargar.
- La lista de repos en un repo público → en un fichero fuera del repo.
- Seguridad → el servidor solo escucha en 127.0.0.1 y no guarda tokens (usa `gh`).
- Dependencias de npm → pocas, fijadas en el lockfile, sin servicios de pago.

**Tamaño del hito:** mediano, unas 5 tareas más la «Prueba del director»:
1. Servidor Node, lista de repos y lectura de GitHub con caché.
2. Página base con Vite y React y el diseño visual elegido en la especificación.
3. Lo que le toca a Pedro.
4. Proyectos: hitos, tareas, issues y PRs.
5. Documentos, especificación y decisiones.

**Límite de sesiones del hito:** 20 (3 × 5 + 3 del cierre + 2 del director).

**Niveles:** especificación medio · stack medio · construcción alto.

**Cambio del 2026-12-30 (D-01, Pedro):** el aspecto se elige en la especificación con dos
maquetas en HTML que hace el director; T-02 ya no escala. El límite baja de 21 a 20 sesiones.

**Cambio del 2027-01-01 (Pedro):** el límite sube de 20 a 24 sesiones por la tarea de corrección
T-07 (H-03 a H-06), que no estaba prevista.

**Cambio del 2027-01-01 (Pedro), otra vez:** el límite sube de 24 a 28 sesiones por la ronda 2 de
correcciones (T-08).
