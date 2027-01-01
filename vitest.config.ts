import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "shared/properties": fileURLToPath(new URL("./frontend/shared/properties", import.meta.url)),
      "controllers/properties": fileURLToPath(
        new URL("./app/javascript/controllers/properties", import.meta.url),
      ),
    },
  },
  test: {
    environment: "node",
    include: [
      "frontend/**/*.test.ts",
      "frontend/**/*.test.js",
      "app/javascript/controllers/canvas/**/*.test.js",
      "app/javascript/controllers/properties/**/*.test.js",
      "app/javascript/controllers/properties_actions/**/*.test.js",
    ],
  },
});
