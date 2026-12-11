import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      // Updates install in the background and apply the next time the app opens.
      registerType: "autoUpdate",
      includeAssets: ["favicon.png", "icon-180.png"],
      manifest: {
        name: "GiftPixie",
        short_name: "GiftPixie",
        description: "Your little gift-giving assistant: budgets, gift ideas and purchases for everyone on your list.",
        start_url: "/",
        display: "standalone",
        background_color: "#ffffff",
        theme_color: "#006B80",
        icons: [
          { src: "icon-180.png", sizes: "180x180", type: "image/png" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          // Android crops icons to a circle or squircle; this copy keeps the pixie inside that safe area.
          { src: "icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,svg,png,webp,woff2}"],
        navigateFallback: "/index.html",
        // Never serve the app shell for API calls: they must always reach the server.
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.origin === "https://fonts.googleapis.com" || url.origin === "https://fonts.gstatic.com",
            handler: "StaleWhileRevalidate",
            options: { cacheName: "fonts", expiration: { maxEntries: 20, maxAgeSeconds: 60 * 60 * 24 * 365 } },
          },
        ],
      },
    }),
  ],
  test: { environment: "node", include: ["test/**/*.test.{ts,mjs}"] },
});
