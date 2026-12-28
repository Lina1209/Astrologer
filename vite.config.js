import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  publicDir: "public",
  // Keep the Emscripten ES module out of dependency pre-bundling. Its WASM
  // binary is resolved relative to import.meta.url and must remain adjacent
  // to the original swe3.mjs module in the browser dev server.
  optimizeDeps: {
    exclude: ["swe3wasm"]
  },
  build: { outDir: "dist", emptyOutDir: true, target: "esnext" }
});
