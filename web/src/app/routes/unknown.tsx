import { redirect } from "react-router";

/** Any address that is not a route of the page leads to `/`, whatever state the screen is in. */
export function clientLoader() {
  return redirect("/");
}

export default function Unknown() {
  return null;
}
