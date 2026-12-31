import { defineConfig, build } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

const API = 'http://localhost:3000';

// Envio em segundo plano (ADR-0016): src/lib/bg-sync-core.js vira um script clássico (IIFE, global RmBgSync)
// em dist/bg-sync-core.js. O service worker do workbox carrega esse arquivo e public/bg-sync-sw.js (casca) com importScripts.
// Assim o código do envio é um só, para o app e para o service worker.
const bgSyncCore = () => ({
  name: 'rm-bg-sync-core',
  apply: 'build',
  async generateBundle() {
    const out = await build({
      configFile: false,
      publicDir: false,
      logLevel: 'warn',
      build: {
        write: false,
        minify: true,
        sourcemap: false,
        lib: { entry: 'src/lib/bg-sync-core.js', name: 'RmBgSync', formats: ['iife'], fileName: () => 'bg-sync-core.js' },
      },
    });
    const result = Array.isArray(out) ? out[0] : out;
    this.emitFile({ type: 'asset', fileName: 'bg-sync-core.js', source: result.output[0].code });
  },
});

export default defineConfig({
  plugins: [
    react(),
    bgSyncCore(),
    VitePWA({
      // autoUpdate: a versão nova assume sozinha (skipWaiting/clientsClaim, abaixo). Quem decide o reload é
      // src/lib/atualizacao-app.js. injectRegister false: o registro é feito lá, sem o reload incondicional do plugin.
      registerType: 'autoUpdate',
      injectRegister: false,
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
        navigateFallbackDenylist: [/^\/api\//, /^\/uploads\//, /\.apk$/],
        // Envio em segundo plano (ADR-0016): núcleo empacotado e casca com o listener de 'sync'.
        importScripts: ['bg-sync-core.js', 'bg-sync-sw.js'],
        // Atualização (ver registerType acima): a versão nova toma a página sem esperar a aba fechar.
        skipWaiting: true,
        clientsClaim: true,
        runtimeCaching: [
          {
            // Leitura da API: rede primeiro; sem conexão, usa a última resposta salva (exceto /api/auth).
            // M7 (auditoria): nunca guardam resposta o admin, o superusuário (sistema e backup), a anamnese pública
            // (o token vai na URL), o painel (dashboard), os conflitos (trazem a avaliação rejeitada) e a saúde do aluno
            // (/students: aluno, anamnese, restrições, avaliações, evolução) nem a busca de alunos da nutricionista
            // (/nutritionist/students: nome, telefone e a ficha). O atendimento offline usa só /day,
            // /appointments/{id}, /exercises e /measurement-types, além do /sync/snapshot (fora desta regra).
            // O workbox converte esta função em texto no service worker: por isso a regra fica aqui, sem import.
            urlPattern: ({ url, request }) =>
              url.pathname.startsWith('/api/') && !url.pathname.startsWith('/api/auth/') && request.method === 'GET' &&
              !/^\/api\/(admin\/|system\/|backup|anamnesis-schema|public\/anamnesis|students(\/|$)|nutritionist\/students(\/|$)|assessments\/|restrictions\/|conflicts(\/|$)|dashboard$)/.test(url.pathname),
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
    // I3 (auditoria): só este computador. O LEIA-ME diz que o celular não usa o servidor de desenvolvimento.
    host: '127.0.0.1',
    port: 5173,
    // changeOrigin false: o Host segue o do navegador (ex.: localhost:5173), igual ao Origin. Com true o Host
    // vira localhost:3000 e a proteção de origem da API (M4) recusaria as escritas em desenvolvimento.
    proxy: {
      '/api': { target: API, changeOrigin: false },
      '/uploads': { target: API, changeOrigin: false },
      '/rosa-maria-mobile.apk': { target: API, changeOrigin: false },
    },
  },
  build: { outDir: 'dist', sourcemap: false, assetsInlineLimit: 0 },
});
