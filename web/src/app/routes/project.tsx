import { type LoaderFunctionArgs, redirect } from "react-router";
import { isTab } from "../tabs.ts";

/** A tab that does not exist leads to `/`, with the same query (the filter lives in it). */
export function clientLoader({ params, request }: LoaderFunctionArgs) {
  return isTab(params.tab) ? null : redirect(`/${new URL(request.url).search}`);
}

/**
 * `/proyecto/DUEÑO/REPO/PESTAÑA`: the same screen as `/` (drawn by its parent route, `screen.tsx`), with
 * the project and the tab of the address.
 */
export default function Project() {
  return null;
}
