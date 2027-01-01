import { type LoaderFunctionArgs, redirect } from "react-router";
import { isTab } from "../tabs.ts";

/** A tab that does not exist leads to `/`, whatever state the screen is in. */
export function clientLoader({ params }: LoaderFunctionArgs) {
  return isTab(params.tab) ? null : redirect("/");
}

/**
 * `/proyecto/DUEÑO/REPO/PESTAÑA`: the same screen as `/` (drawn by its parent route, `screen.tsx`), with
 * the project and the tab of the address.
 */
export default function Project() {
  return null;
}
