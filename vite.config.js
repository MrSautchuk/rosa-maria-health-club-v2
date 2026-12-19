import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const API = 'http://localhost:3000';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'icons/*.png'],
      manifest: {
        id: '/',
        name: 'Rosa Maria Health Club',
        short_name: 'Rosa Maria',
        description: 'Gestão de treinos da personal trainer',
        lang: 'pt-BR',
        start_url: '/',
        scope: '/',
        // standalone: abre em janela própria, sem barra de endereços
        display: 'standalone',
        display_override: ['standalone', 'minimal-ui'],
        orientation: 'any',
        background_color: '#09090B',
        theme_color: '#09090B',
        categories: ['health', 'fitness', 'productivity'],
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'Atendimento', short_name: 'Atendimento', url: '/atendimento', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
          { name: 'Agenda', url: '/agenda', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,woff2,png,ico,svg}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//, /^\/uploads\//, /^\/certificado/, /\.apk$/],
        runtimeCaching: [
          {
            // Leitura da API: rede primeiro; sem conexão, usa a última resposta salva (exceto /api/auth).
            urlPattern: ({ url, request }) =>
              url.pathname.startsWith('/api/') && !url.pathname.startsWith('/api/auth/') && request.method === 'GET',
            handler: 'NetworkFirst',
            options: {
              cacheName: 'api',
              networkTimeoutSeconds: 5,
              cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 200, maxAgeSeconds: 7 * 24 * 3600 },
            },
          },
          {
            urlPattern: ({ url }) => url.pathname.startsWith('/uploads/'),
            handler: 'CacheFirst',
            options: { cacheName: 'fotos', expiration: { maxEntries: 300, maxAgeSeconds: 90 * 24 * 3600 } },
          },
        ],
      },
    }),
  ],
  server: {
    host: true,
    port: 5173,
    proxy: { '/api': API, '/uploads': API, '/certificado.crt': API, '/rosa-maria-mobile.apk': API },
  },
  build: { outDir: 'dist', sourcemap: false, assetsInlineLimit: 0 },
});
