import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { voiceosBridge } from "./bridge/voiceosBridge.ts";

export default defineConfig({
  plugins: [react(), tailwindcss(), voiceosBridge()],
  // MapLibre 6 loads its web worker relative to its own module; pre-bundling would break that path.
  optimizeDeps: { exclude: ["maplibre-gl"] },
  // MapLibre creates its worker as a module worker.
  worker: { format: "es" },
  server: { port: 5173, strictPort: true, host: "127.0.0.1" },
  preview: { port: 5173, strictPort: true, host: "127.0.0.1" },
});
