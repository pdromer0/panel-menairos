import { index, type RouteConfig, route } from "@react-router/dev/routes";

// hito-1.md «Página base»: `/` y `/proyecto/DUEÑO/REPO/PESTAÑA`; lo que no existe lleva a `/`.
export default [
  index("./routes/home.tsx"),
  route("proyecto/:owner/:repo/:tab", "./routes/project.tsx"),
  route("*", "./routes/unknown.tsx"),
] satisfies RouteConfig;
