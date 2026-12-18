// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { VitePWA } from "vite-plugin-pwa";
import type { Plugin } from "vite";

// Emit a public, data-free shell with hashed JS/CSS, not a cached authenticated page.
const offlineShell: Plugin = {
  name: "djibouti-offline-shell",
  apply: "build",
  applyToEnvironment: (environment) => environment.name === "client",
  buildStart() { this.emitFile({ type: "chunk", id: "src/offline-entry.tsx", name: "offline" }); },
  generateBundle: { order: "pre", handler(_, bundle) {
    const entry = Object.values(bundle).find((file) => file.type === "chunk" && file.name === "offline");
    if (!entry || entry.type !== "chunk") throw new Error("Offline entry missing");
    // This standalone shell is not a second TanStack hydration entry.
    entry.isEntry = false;
    const css = Object.values(bundle).filter((file) => file.type === "asset" && file.fileName.endsWith(".css")).map((file) => `<link rel="stylesheet" href="/${file.fileName}">`).join("");
    this.emitFile({ type: "asset", fileName: "offline.html", source: `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Révisions hors ligne — DjibEduc</title><meta name="description" content="Vos cours et QCM enregistrés sur cet appareil."><meta property="og:title" content="Révisions hors ligne — DjibEduc"><meta property="og:description" content="Réviser sans réseau avec DjibEduc."><meta property="og:type" content="website"><meta name="twitter:card" content="summary"><link rel="icon" href="/favicon.png">${css}</head><body><div id="offline-root"></div><script type="module" src="/${entry.fileName}"></script></body></html>` });
  } },
};

export default defineConfig({
  vite: {
    server: {
      host: "0.0.0.0",
      port: 3000,
      allowedHosts: true,
    },
  },
  nitro: {
    preset: "vercel",
  },
  plugins: [offlineShell, VitePWA({
    strategies: "generateSW", filename: "sw.js", outDir: ".vercel/output/static",
    manifest: false, injectRegister: null, registerType: "autoUpdate", devOptions: { enabled: false },
    workbox: {
      globDirectory: ".vercel/output/static",
      globPatterns: ["assets/**/*.{js,css,woff,woff2}", "offline.html", "icon-192.png", "favicon.png"],
      maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
      navigateFallback: null,
      cleanupOutdatedCaches: true,
      runtimeCaching: [{
        urlPattern: ({ request, url }) => request.mode === "navigate" && url.origin === self.location.origin && !/^\/(?:~oauth|api|lovable|auth|reset-password)(?:\/|$)/.test(url.pathname),
        handler: "NetworkFirst",
        options: { cacheName: "djibouti-navigation", networkTimeoutSeconds: 4, plugins: [
          { cacheWillUpdate: async () => null },
        ], precacheFallback: { fallbackURL: "/offline.html" } },
      }, {
        urlPattern: ({ url }) => url.origin === self.location.origin && /^\/assets\/.+-[\w-]+\.(?:js|css|woff2?)$/.test(url.pathname),
        handler: "CacheFirst", options: { cacheName: "djibouti-hashed-assets", expiration: { maxEntries: 150, maxAgeSeconds: 2592000 } },
      }],
    },
  })],
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});
