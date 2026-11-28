import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { voiceosBridge } from "./bridge/voiceosBridge";

export default defineConfig({
  plugins: [react(), tailwindcss(), voiceosBridge()],
  server: { port: 5173, strictPort: true, host: "127.0.0.1" },
  preview: { port: 5173, strictPort: true, host: "127.0.0.1" },
});
