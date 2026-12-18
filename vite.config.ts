import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  server: { port: 8080 },
  build: {
    chunkSizeWarningLimit: 2000,
    rollupOptions: {
      // Two pages: the landing page (index) and the game itself.
      input: { index: "index.html", game: "game.html" },
      output: {
        manualChunks: (id) => (id.includes("node_modules/phaser") ? "phaser" : undefined),
      },
    },
  },
});
