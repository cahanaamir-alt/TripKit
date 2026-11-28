import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { fileURLToPath } from "node:url";

/* Content-Security-Policy is injected only into the production build:
   the dev server needs inline scripts and a websocket for hot reload. */
const CSP = [
  "default-src 'self'",
  "script-src 'self' https://accounts.google.com/gsi/",
  "style-src 'self' 'unsafe-inline' https://accounts.google.com",
  "font-src 'self'",
  "img-src 'self' data: https://*.googleusercontent.com https://*.tile.openstreetmap.org",
  "connect-src 'self' https://nominatim.openstreetmap.org https://api.open-meteo.com https://routing.openstreetmap.de https://generativelanguage.googleapis.com https://firestore.googleapis.com https://*.firebaseio.com https://www.googleapis.com https://securetoken.googleapis.com https://identitytoolkit.googleapis.com https://oauth2.googleapis.com https://accounts.google.com https://places.googleapis.com https://*.tile.openstreetmap.org",
  "frame-src https://accounts.google.com",
  "worker-src 'self'",
  "manifest-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
].join("; ");

const cspPlugin = () => ({
  name: "tripkit-csp",
  apply: "build",
  transformIndexHtml: () => [{ tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content: CSP }, injectTo: "head-prepend" }],
});

export default defineConfig(({ mode }) => ({
  /* Relative base so the build works both at a domain root and under /TripKit/ on GitHub Pages */
  base: "./",
  plugins: [
    react(),
    cspPlugin(),
    VitePWA({
      registerType: "autoUpdate",
      includeAssets: ["icon-192.png", "icon-512.png"],
      manifest: {
        name: "TripKit - מנהל הטיולים",
        short_name: "TripKit",
        lang: "he",
        dir: "rtl",
        start_url: ".",
        scope: ".",
        display: "standalone",
        orientation: "portrait",
        background_color: "#0f1117",
        theme_color: "#0f1117",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "icon-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        /* App shell is precached so the app opens with no network; trip data comes from Firestore's own offline cache */
        globPatterns: ["**/*.{js,css,html,png,woff2}"],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/[abc]\.tile\.openstreetmap\.org\//,
            handler: "CacheFirst",
            options: { cacheName: "osm-tiles", expiration: { maxEntries: 300, maxAgeSeconds: 30 * 86400 }, cacheableResponse: { statuses: [200] } },
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      /* `npm run dev:stub` swaps Firebase for an in-memory backend so the app runs locally without signing in */
      "@backend": fileURLToPath(new URL(mode === "stub" ? "./dev/backend-stub.js" : "./src/backend.js", import.meta.url)),
    },
  },
  server: { port: 5173 },
}));
