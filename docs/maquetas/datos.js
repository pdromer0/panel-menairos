// Datos de ejemplo, inventados, compartidos por las dos maquetas.
const DATOS = {
  leido: "hace 2 min",
  toca: [
    { tipo: "escalado", etiqueta: "Escalado", proyecto: "reservas-pista", ref: "T-03 · #34",
      que: "Responde qué hacer con una reserva que se paga dos veces",
      espera: "2 d", minutos: 2880, url: "#",
      orden: "gh issue edit 34 --repo ejemplo/reservas-pista --remove-label necesita-pedro",
      nota: "Después de contestar en el issue" },
    { tipo: "director", etiqueta: "El director pregunta", proyecto: "agenda-coro", ref: "siguiente.md",
      que: "¿Aceptas que la semana del calendario empiece en lunes?",
      espera: "1 d", minutos: 1440, url: "#",
      orden: "cd ~/proyectos/agenda-coro && claude --continue",
      nota: "Contesta en la sesión del director" },
    { tipo: "retenido", etiqueta: "PR retenido", proyecto: "agenda-coro", ref: "PR #12 · T-03",
      que: "Aprueba o rechaza: el PR toca menairos.toml",
      espera: "5 h", minutos: 300, url: "#",
      orden: "gh pr edit 12 --repo ejemplo/agenda-coro --add-label aprobado-pedro",
      nota: "Cabeza 4be1c9a, checks en verde" },
    { tipo: "prueba", etiqueta: "Prueba del director", proyecto: "huerto-comun", ref: "T-05 · #18",
      que: "Prueba el hito 1 y cierra la tarea si está bien",
      espera: "3 h", minutos: 180, url: "#",
      orden: "gh issue close 18 --repo ejemplo/huerto-comun",
      nota: "Cuando la hayas probado" },
    { tipo: "cierre", etiqueta: "Cierre listo", proyecto: "biblioteca-barrio", ref: "PR #61",
      que: "Revisa el informe del hito 3, marca y aprueba",
      espera: "1 h", minutos: 60, url: "#",
      orden: "gh pr view 61 --repo ejemplo/biblioteca-barrio --web",
      nota: "Después: /menairos:cerrar-hito 3 --aprobar" },
    { tipo: "parada", etiqueta: "Parada", proyecto: "agenda-coro", ref: "T-02 · #9",
      que: "En curso sin PR ni ejecución viva desde hace 40 min",
      espera: "40 min", minutos: 40, url: "#",
      orden: "gh workflow run orquestador.yml --repo ejemplo/agenda-coro",
      nota: "Relanza el orquestador" }
  ],
  proyectos: [
    { nombre: "reservas-pista", repo: "ejemplo/reservas-pista", hito: 2, titulo: "Reservas con pago",
      version: "v0.1.0", sesiones: [11, 20], toca: 1,
      tareas: [
        ["T-01", "Alta de pistas y horarios", "hecha", "PR #31 fusionado", 3, "0:21"],
        ["T-02", "Pago con tarjeta de prueba", "hecha", "PR #33 fusionado", 3, "0:34"],
        ["T-03", "Pagos duplicados", "esperando a Pedro", "escalado", 2, "0:12"],
        ["T-04", "Recibo por correo", "en revisión", "PR #38 en revisión", 2, "0:18"],
        ["T-05", "Cancelar con devolución", "pendiente", "depende de T-03", 0, "—"],
        ["T-06", "Prueba del director", "pendiente", "depende de todas", 0, "—"]
      ],
      cerrados: [["Hito 1", "Pistas y horarios", "v0.1.0", "12 dic 2026"]] },
    { nombre: "agenda-coro", repo: "ejemplo/agenda-coro", hito: 1, titulo: "Calendario de ensayos",
      version: "—", sesiones: [8, 17], toca: 3,
      tareas: [
        ["T-01", "Lista de ensayos", "hecha", "PR #7 fusionado", 3, "0:15"],
        ["T-02", "Avisos por semana", "en curso", "parada: sin ejecución viva", 2, "0:22"],
        ["T-03", "Ajustes del coro", "esperando a Pedro", "PR #12 retenido por politica", 2, "0:19"],
        ["T-04", "Prueba del director", "pendiente", "depende de todas", 0, "—"]
      ],
      cerrados: [] },
    { nombre: "biblioteca-barrio", repo: "ejemplo/biblioteca-barrio", hito: 3, titulo: "Préstamos y avisos",
      version: "v0.2.0", sesiones: [17, 21], toca: 1,
      tareas: [
        ["T-01", "Préstamo de un libro", "hecha", "PR #52 fusionado", 3, "0:28"],
        ["T-02", "Devoluciones", "hecha", "PR #54 fusionado", 3, "0:25"],
        ["T-03", "Aviso de retraso", "hecha", "PR #57 fusionado", 4, "0:41"],
        ["T-04", "Prueba del director", "hecha", "cerrada por Pedro", 0, "—"]
      ],
      cerrados: [["Hito 2", "Catálogo", "v0.2.0", "2 dic 2026"], ["Hito 1", "Socios", "v0.1.0", "18 nov 2026"]] },
    { nombre: "huerto-comun", repo: "ejemplo/huerto-comun", hito: 1, titulo: "Turnos de riego",
      version: "—", sesiones: [13, 16], toca: 1,
      tareas: [
        ["T-01", "Parcelas", "hecha", "PR #4 fusionado", 3, "0:17"],
        ["T-02", "Turnos", "hecha", "PR #8 fusionado", 3, "0:22"],
        ["T-03", "Intercambio de turnos", "hecha", "PR #11 fusionado", 4, "0:30"],
        ["T-04", "Vista semanal", "hecha", "PR #15 fusionado", 3, "0:19"],
        ["T-05", "Prueba del director", "esperando a Pedro", "modo manual", 0, "—"]
      ],
      cerrados: [] }
  ],
  docs: {
    "Acuerdo": `## Hito 2\n\n**Objetivo:** reservar una pista y pagarla en la misma página.\n\n**Fuera:** abonos y descuentos (hito 3).\n\n**Límite de sesiones del hito:** 20.`,
    "Niveles": `| Ámbito | Nivel | Desde |\n| --- | --- | --- |\n| Especificación | medio | 2026-12-10 |\n| Stack | medio | 2026-12-10 |\n| Construcción | alto | 2026-12-10 |`,
    "Decisiones": `## 2026-12-22 · Pagos en modo de prueba\n\n- **Qué:** el hito usa la tarjeta de prueba del proveedor; nada real.\n- **Quién:** Pedro\n- **Peso:** importante\n\n## 2026-12-18 · Recibo en PDF\n\n- **Qué:** el recibo va adjunto en PDF.\n- **Quién:** director\n- **Peso:** menor`,
    "Siguiente": `# Siguiente paso\n\n- **Qué:** responder el escalado de T-03.\n- **Quién:** Pedro\n- **Cómo:** comentar en el issue #34 y quitar necesita-pedro.`,
    "Hallazgos": `### H-01 · medio · usabilidad\n\n- **Caso:** reservar la última hora del día.\n- **Observado:** el botón queda tapado en el móvil.\n- **Estado:** abierto`
  },
  spec: {
    objetivo: "Reservar una pista y pagarla en la misma página, con recibo por correo.",
    criterios: ["Una reserva pagada aparece como confirmada en menos de 5 s", "Un pago duplicado nunca cobra dos veces", "El recibo llega con el importe y la hora"],
    validacion: [["✅", "La suite de pagos pasa", "npm test -- pagos"], ["👁", "Reservar desde el móvil se entiende sin ayuda", ""]]
  },
  adrs: [["0001", "Stack: TypeScript con React", "stack", "pedro", "2026-11-28"], ["0002", "Pagos con el proveedor en modo de prueba", "producto", "pedro", "2026-12-10"], ["0003", "Correo con un servicio sin coste", "infra", "director", "2026-12-12"]]
};

// Markdown mínimo para las maquetas: títulos, negritas, listas, tablas, código.
function md(t) {
  const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const inl = s => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/`(.+?)`/g, "<code>$1</code>");
  const out = []; const lines = t.split("\n"); let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (/^#{1,3} /.test(l)) { const n = l.match(/^#+/)[0].length; out.push(`<h${n + 2}>${inl(l.slice(n + 1))}</h${n + 2}>`); i++; }
    else if (l.startsWith("|")) {
      const rows = []; while (i < lines.length && lines[i].startsWith("|")) { rows.push(lines[i]); i++; }
      const cells = r => r.split("|").slice(1, -1).map(c => c.trim());
      out.push(`<div class="scroll"><table><thead><tr>${cells(rows[0]).map(c => `<th>${inl(c)}</th>`).join("")}</tr></thead><tbody>${rows.slice(2).map(r => `<tr>${cells(r).map(c => `<td>${inl(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
    }
    else if (l.startsWith("- ")) { const it = []; while (i < lines.length && lines[i].startsWith("- ")) { it.push(`<li>${inl(lines[i].slice(2))}</li>`); i++; } out.push(`<ul>${it.join("")}</ul>`); }
    else if (l.trim()) { out.push(`<p>${inl(l)}</p>`); i++; }
    else i++;
  }
  return out.join("");
}
