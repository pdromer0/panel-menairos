import type { ProjectDetail } from "../shared/api.ts";
import { Markdown } from "./markdown.tsx";

function Section({
  title,
  text,
  missing,
}: {
  title: string;
  text: string | null;
  missing: string;
}) {
  return (
    <section className="spec-section">
      <h3 className="list-title">{title}</h3>
      {text === null ? <p className="empty">{missing}</p> : <Markdown source={text} />}
    </section>
  );
}

/**
 * The excerpt of the specification of the hito in progress, each part as it is written, with the link to the
 * whole; a section that is missing says so in its place (hito-1.md «Documentos, especificación y decisiones»).
 */
export function SpecificationTab({ detail }: { detail: ProjectDetail }) {
  const spec = detail.specification;
  if (spec === null) {
    return (
      <p className="empty">
        Este proyecto no tiene hito en curso: no hay especificación que enseñar.
      </p>
    );
  }
  return (
    <div className="spec">
      <p className="doc-link">
        Especificación completa del hito {spec.hito}:{" "}
        <a className="ref" href={spec.url} target="_blank" rel="noopener noreferrer">
          Ver en GitHub
        </a>
      </p>
      <Section
        title="Objetivo"
        text={spec.objective}
        missing={`No se encontró la sección «## Objetivo» en ${spec.path}.`}
      />
      <Section
        title="Criterios de salida"
        text={spec.exitCriteria}
        missing={`No se encontró la sección «### Criterios de salida» del hito ${spec.hito} en docs/hitos.md.`}
      />
      <Section
        title="Validación funcional"
        text={spec.validation}
        missing={`No se encontró la sección «## Validación funcional» en ${spec.path}.`}
      />
    </div>
  );
}
