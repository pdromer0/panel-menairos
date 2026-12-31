import "@fontsource/geist/400.css";
import "@fontsource/geist/500.css";
import "@fontsource/geist/600.css";
import "@fontsource/geist-mono/400.css";
import "@fontsource/geist-mono/500.css";
import "./styles.css";
import type { ReactNode } from "react";
import { Links, Outlet, Scripts, ScrollRestoration } from "react-router";
import { Header } from "./header.tsx";
import { ListHelp } from "./list-help.tsx";
import { PanelProvider, usePanel } from "./panel-context.tsx";
import { RepoNotices } from "./repo-notices.tsx";

export function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="color-scheme" content="light dark" />
        <title>Panel Menairos</title>
        <link rel="icon" href="data:," />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

/** What the page shows in each state of «Estados de la pantalla». */
function Screen() {
  const { state, reload } = usePanel();
  switch (state.phase) {
    case "empty":
      return state.list === null ? null : <ListHelp list={state.list} />;
    case "loading":
      return (
        <p className="wrap status" role="status">
          Cargando…
        </p>
      );
    case "error":
      return (
        <section className="wrap error" role="alert">
          <h2>No se pudo leer el panel</h2>
          <p>{state.failure}</p>
          <button type="button" onClick={reload}>
            Reintentar
          </button>
        </section>
      );
    case "data":
    case "reloading":
      return (
        <>
          {state.failure !== null && (
            <p className="wrap notice" role="alert">
              No se pudo recargar. {state.failure} Se ve lo último que se leyó.
            </p>
          )}
          {state.summary !== null && <RepoNotices summary={state.summary} />}
          <Outlet />
        </>
      );
  }
}

export default function Root() {
  return (
    <PanelProvider>
      <Header />
      <main>
        <Screen />
      </main>
    </PanelProvider>
  );
}

export function HydrateFallback() {
  return (
    <p className="wrap status" role="status">
      Cargando…
    </p>
  );
}
