import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const directorioRaiz = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'icons/icon-placeholder-192.svg',
        'icons/icon-placeholder-512.svg',
        'icons/icon-placeholder-maskable.svg',
      ],
      manifest: {
        name: 'PuntoVentas POS Offline-First',
        short_name: 'PuntoVentas',
        description:
          'Punto de Venta comercial generalista de alta velocidad con operacion offline-first.',
        lang: 'es',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'any',
        theme_color: '#0F172A',
        background_color: '#F8FAFC',
        categories: ['business', 'finance', 'productivity'],
        icons: [
          {
            src: '/icons/icon-placeholder-192.svg',
            sizes: '192x192',
            type: 'image/svg+xml',
            purpose: 'any',
          },
          {
            src: '/icons/icon-placeholder-512.svg',
            sizes: '512x512',
            type: 'image/svg+xml',
            purpose: 'any',
          },
          {
            src: '/icons/icon-placeholder-maskable.svg',
            sizes: '512x512',
            type: 'image/svg+xml',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Estrategia inicial: precache solo de activos estaticos de la aplicacion
        globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        // No interceptar rutas de API ni servir fallback HTML para ellas
        navigateFallbackDenylist: [/^\/api\//],
        // Politica explicita: nunca cachear respuestas de API ni datos sensibles
        runtimeCaching: [
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/api/'),
            handler: 'NetworkOnly',
          },
        ],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],
  resolve: {
    alias: {
      '@': path.resolve(directorioRaiz, 'src'),
      '@domain': path.resolve(directorioRaiz, 'src/domain'),
      '@application': path.resolve(directorioRaiz, 'src/application'),
      '@infrastructure': path.resolve(directorioRaiz, 'src/infrastructure'),
      '@modules': path.resolve(directorioRaiz, 'src/modules'),
      '@shared': path.resolve(directorioRaiz, 'src/shared'),
    },
  },
  server: {
    port: 5173,
    strictPort: true,
  },
  preview: {
    port: 4173,
    strictPort: true,
  },
});
