/// <reference types="vitest" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

// BASE_PATH permite desplegar en un subdirectorio (p. ej. GitHub Pages: BASE_PATH=/canon-tracker/).
const base = process.env.BASE_PATH ?? "/";

export default defineConfig({
  base,
  plugins: [
    react(),
    VitePWA({
      // "prompt": cuando hay una versión nueva (p. ej. tras importar episodios) se avisa al usuario
      // en lugar de recargar por sorpresa en mitad del uso.
      registerType: "prompt",
      includeAssets: ["icon.svg", "apple-touch-icon.png"],
      manifest: {
        name: "Canon Tracker",
        short_name: "Canon Tracker",
        description: "Seguimiento de series por episodios: canon, mixto, relleno y por qué.",
        lang: "es",
        start_url: base,
        scope: base,
        display: "standalone",
        orientation: "any",
        background_color: "#020617",
        theme_color: "#020617",
        categories: ["entertainment", "productivity"],
        icons: [
          { src: "pwa-192x192.png", sizes: "192x192", type: "image/png" },
          { src: "pwa-512x512.png", sizes: "512x512", type: "image/png" },
          { src: "maskable-512x512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        // Precachea la app y los datasets de todas las series (son chunks JS generados por import.meta.glob),
        // así la app completa funciona sin conexión tras la primera visita.
        globPatterns: ["**/*.{js,css,html,svg,png,webmanifest}"],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        navigateFallback: "index.html",
        cleanupOutdatedCaches: true,
        // Imágenes de onepace.net: se guardan al verlas para que la app siga bonita sin conexión.
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/onepace\.net\/_next\/image/,
            handler: "CacheFirst",
            options: {
              cacheName: "onepace-images",
              expiration: { maxEntries: 600, maxAgeSeconds: 60 * 24 * 3600 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  // El chunk del dataset de One Piece (~0,5 MB sin comprimir, ~20 KB gzip) es datos, no código.
  build: { chunkSizeWarningLimit: 1024 },
  test: { globals: true, environment: "node", include: ["tests/**/*.test.ts"] },
});
