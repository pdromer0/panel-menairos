// Helper of the page's tests: the real root and the real routes of `routes.ts`, in a memory router.

import type { ComponentType } from "react";
import type { RouteObject } from "react-router";
import { createMemoryRouter, RouterProvider } from "react-router";
import Root from "./root.tsx";
import routes from "./routes.ts";

interface RouteModule {
  default: ComponentType;
  clientLoader?: RouteObject["loader"];
}

const modules = import.meta.glob<RouteModule>("./routes/*.tsx", { eager: true });

/** A route of `routes.ts`, with its children. */
interface RouteEntry {
  file: string;
  path?: string;
  index?: boolean;
  children?: RouteEntry[];
}

/** The routes of the page, as `routes.ts` lists them (layouts included), with the module each one points to. */
export function pageRoutes(entries: RouteEntry[] = routes): RouteObject[] {
  return entries.map((entry): RouteObject => {
    const module = modules[entry.file];
    if (module === undefined) {
      throw new Error(`routes.ts apunta a ${entry.file}, que no existe`);
    }
    const common = { Component: module.default, loader: module.clientLoader };
    if (entry.index === true) {
      return { index: true, ...common };
    }
    const children = entry.children === undefined ? {} : { children: pageRoutes(entry.children) };
    return { path: entry.path, ...common, ...children };
  });
}

/**
 * The page at `path`: `<Root>` wrapping the routes, like the framework does. `history` starts it with
 * entries behind it, to look at what going back does.
 */
export function createPageRouter(path: string, history?: { entries: string[]; index: number }) {
  const root: RouteObject = { path: "/", Component: Root, children: pageRoutes() };
  const router = createMemoryRouter([root], {
    initialEntries: history?.entries ?? [path],
    initialIndex: history?.index,
  });
  return { router, element: <RouterProvider router={router} /> };
}
