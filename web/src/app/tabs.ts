// The tabs of a project and their addresses: `/proyecto/DUEÑO/REPO/PESTAÑA` (hito-1.md «Página base»).

export const TABS = [
  { slug: "tareas", label: "Tareas" },
  { slug: "documentos", label: "Documentos" },
  { slug: "especificacion", label: "Especificación" },
  { slug: "decisiones", label: "Decisiones" },
  { slug: "cerrados", label: "Hitos cerrados" },
] as const;

export type TabSlug = (typeof TABS)[number]["slug"];

export function isTab(value: string | undefined): value is TabSlug {
  return TABS.some((tab) => tab.slug === value);
}

/** The address of a tab of a project. `repo` is `owner/repo`. */
export function projectPath(repo: string, tab: TabSlug = "tareas"): string {
  return `/proyecto/${repo}/${tab}`;
}
