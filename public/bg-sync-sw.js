// Casca do envio em segundo plano (Android com Background Sync; ADR-0016). Script clássico: a regra de envio
// está em src/lib/bg-sync-core.js, empacotada pelo vite.config.js como bg-sync-core.js (global RmBgSync).
// O workbox carrega os dois com importScripts, nesta ordem (vite.config.js, workbox.importScripts).
// Erro de rede ou 5xx rejeita a promessa e o navegador tenta de novo; 401/403 para sem repetir.
self.addEventListener('sync', (event) => {
  if (event.tag !== RmBgSync.BG_SYNC_TAG) return;
  event.waitUntil(RmBgSync.runBackgroundPush({ store: RmBgSync.createBgStore(self.indexedDB) }));
});
