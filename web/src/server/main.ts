// `npm start` runs this after building the page: the panel on 127.0.0.1, on the port of
// PANEL_PUERTO (4317 by default). With PANEL_RESPUESTAS=FOLDER, the answers come from the recorded
// responses of that folder and `gh` never runs.
import path from "node:path";
import { createApp } from "./app.ts";
import { createGitHub } from "./github.ts";
import { defaultRepoListPath } from "./repo-list.ts";
import { PortInUseError, parsePort, startServer } from "./server.ts";
import { createSite } from "./site.ts";

const port = parsePort(process.env.PANEL_PUERTO);
if (port === null) {
  console.error(
    `PANEL_PUERTO tiene que ser un número del 1 al 65535, y vale «${process.env.PANEL_PUERTO}».`,
  );
  process.exit(1);
}

const recordingsFolder = process.env.PANEL_RESPUESTAS;
const recordings =
  recordingsFolder === undefined || recordingsFolder === ""
    ? undefined
    : path.resolve(recordingsFolder);

const app = createApp({
  port,
  github: createGitHub({ recordings }),
  repoListPath: defaultRepoListPath(),
  // What `vite build` leaves: `web/build/client`.
  site: createSite(path.resolve(import.meta.dirname, "../../build/client")),
});

try {
  const running = await startServer(app.fetch, port);
  console.log(`Panel Menairos en ${running.url}`);
  if (recordings !== undefined) {
    console.log(`Con las respuestas grabadas de ${recordings}: no se llama a GitHub.`);
  }
} catch (error) {
  if (error instanceof PortInUseError) {
    console.error(
      `El puerto ${port} está ocupado. Cierra lo que lo usa o elige otro con PANEL_PUERTO.`,
    );
    process.exit(1);
  }
  throw error;
}
