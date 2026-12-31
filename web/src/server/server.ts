// Starts the local server: only on 127.0.0.1, on a fixed port; an occupied port is an error, never
// a reason to pick another one (diseno.md, «Servidor local»).
import type { AddressInfo } from "node:net";
import { createAdaptorServer } from "@hono/node-server";

/** The only address the panel listens on. */
export const LISTEN_ADDRESS = "127.0.0.1";
export const DEFAULT_PORT = 4317;

export class PortInUseError extends Error {
  override name = "PortInUseError";
  readonly port: number;

  constructor(port: number) {
    super(`El puerto ${port} está ocupado`);
    this.port = port;
  }
}

export interface RunningServer {
  /** `http://127.0.0.1:PORT/`. */
  url: string;
  address: AddressInfo;
  close(): Promise<void>;
}

/** The port of `PANEL_PUERTO`: 1 to 65535, digits only, no leading zero. Unset or empty: 4317. */
export function parsePort(value: string | undefined): number | null {
  if (value === undefined || value === "") {
    return DEFAULT_PORT;
  }
  if (!/^[1-9][0-9]{0,4}$/.test(value)) {
    return null;
  }
  const port = Number(value);
  return port <= 65535 ? port : null;
}

export function startServer(
  fetch: (request: Request) => Response | Promise<Response>,
  port: number,
): Promise<RunningServer> {
  const server = createAdaptorServer({ fetch });
  return new Promise((resolve, reject) => {
    const failToStart = (error: NodeJS.ErrnoException) => {
      reject(error.code === "EADDRINUSE" ? new PortInUseError(port) : error);
    };
    server.once("error", failToStart);
    server.listen(port, LISTEN_ADDRESS, () => {
      // Once listening, a server error is reported, not swallowed by a settled promise.
      server.off("error", failToStart);
      server.on("error", (error) => {
        console.error("Error del servidor del panel:", error);
      });
      const address = server.address() as AddressInfo;
      resolve({
        url: `http://${LISTEN_ADDRESS}:${address.port}/`,
        address,
        close: () =>
          new Promise((done, fail) => {
            server.close((error) => (error ? fail(error) : done()));
          }),
      });
    });
  });
}
