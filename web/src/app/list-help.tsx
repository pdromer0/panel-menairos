import { REPO_LIST_PATH } from "../shared/api.ts";
import type { MissingList } from "./panel-state.ts";

const EXAMPLE = `# Un repo por línea: dueño/repo
ejemplo/tienda
# Si quieres, la carpeta del proyecto en tu equipo, tras un espacio
ejemplo/recetas /home/usuario/proyectos/recetas`;

/** What to show when there are no repos in the list: where the file goes and what it holds. */
export function ListHelp({ list }: { list: MissingList }) {
  return (
    <section className="wrap list-help" aria-labelledby="list-help-title">
      <h2 id="list-help-title">Falta la lista de repos</h2>
      <p>
        {list === "missing"
          ? "El panel no encuentra el fichero con tus repos."
          : "El fichero con tus repos existe, pero no tiene ninguno."}
      </p>
      <p>
        Crea <code>{REPO_LIST_PATH}</code> con una línea por repo: <code>dueño/repo</code> y, si
        quieres, separada por espacios, la carpeta local del proyecto. Las líneas vacías y las que
        empiezan por <code>#</code> se ignoran, y un repo repetido cuenta una vez.
      </p>
      <p>Por ejemplo:</p>
      <pre className="example">
        <code>{EXAMPLE}</code>
      </pre>
      <p>Después pulsa «Recargar».</p>
    </section>
  );
}
