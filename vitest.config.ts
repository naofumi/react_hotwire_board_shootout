import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: [
      "frontend/**/*.test.ts",
      "frontend/**/*.test.js",
      "app/javascript/controllers/canvas/**/*.test.js",
    ],
  },
});
