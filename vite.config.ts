import { reactRouter } from "@react-router/dev/vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
  root: "web",
  plugins: process.env.VITEST ? [] : [reactRouter()],
  test: {
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
