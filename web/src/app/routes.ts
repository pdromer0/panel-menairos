import { index, type RouteConfig, route } from "@react-router/dev/routes";

// hito-1.md «Página base»: `/` and `/proyecto/OWNER/REPO/TAB`; what does not exist leads to `/`.
export default [
  index("./routes/home.tsx"),
  route("proyecto/:owner/:repo/:tab", "./routes/project.tsx"),
  route("*", "./routes/unknown.tsx"),
] satisfies RouteConfig;
