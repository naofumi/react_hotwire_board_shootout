import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import ruby from "vite-plugin-ruby";

export default defineConfig({
  plugins: [ruby(), react()],
});
