import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

const repositoryRoot = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  root: fileURLToPath(new URL("./cloudflare", import.meta.url)),
  publicDir: fileURLToPath(new URL("./public", import.meta.url)),
  plugins: [react()],
  resolve: {
    alias: [
      { find: "next/link", replacement: fileURLToPath(new URL("./cloudflare/link.ts", import.meta.url)) },
      { find: "next/navigation", replacement: fileURLToPath(new URL("./cloudflare/navigation.ts", import.meta.url)) },
      { find: "next/image", replacement: fileURLToPath(new URL("./src/ui/static-image.tsx", import.meta.url)) },
      { find: "@", replacement: repositoryRoot },
    ],
  },
  build: {
    outDir: fileURLToPath(new URL("./dist/client", import.meta.url)),
    emptyOutDir: true,
  },
});
