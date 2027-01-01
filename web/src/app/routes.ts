import { index, layout, type RouteConfig, route } from "@react-router/dev/routes";

// hito-1.md «Página base»: `/` and `/proyecto/OWNER/REPO/TAB`; what does not exist leads to `/`. Both
// show the same screen, so it is the layout they are children of, and it stays when going from one to
// the other.
export default [
  layout("./routes/screen.tsx", [
    index("./routes/home.tsx"),
    route("proyecto/:owner/:repo/:tab", "./routes/project.tsx"),
    route("*", "./routes/unknown.tsx"),
  ]),
] satisfies RouteConfig;
