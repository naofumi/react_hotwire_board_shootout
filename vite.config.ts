import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import ruby from "vite-plugin-ruby";

export default defineConfig({
  plugins: [ruby(), react()],
  resolve: {
    alias: {
      "shared/properties": fileURLToPath(new URL("./frontend/shared/properties", import.meta.url)),
    },
  },
});
