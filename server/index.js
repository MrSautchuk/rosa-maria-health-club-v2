// Inicia o servidor em HTTP simples na porta configurada. Em produção, o HTTPS fica
// por conta do Caddy na frente (certificado Let's Encrypt); o Node não faz TLS.
import http from 'node:http';
import { config } from './config.js';
import { openDb } from './db.js';
import { createApp } from './app.js';
import { seedDemo } from './seed.js';
import { ensureDefaultUser } from './services/auth.js';
import { purgeOldLogs } from './services/admin-logs.js';

const db = openDb(config.dbFile);
// Conta inicial: a senha gerada aparece uma vez aqui (nunca é gravada em arquivo).
let defaultUser;
try {
  defaultUser = ensureDefaultUser(db);
} catch (err) {
  console.error(err.message);
  process.exit(1);
}
if (defaultUser.created) {
  // A senha gerada só aparece num terminal de verdade: o lançador do Windows grava a saída
  // em data\servidor.log, e senha nunca vai para arquivo de log.
  const password = defaultUser.generatedPassword
    ? (process.stdout.isTTY
      ? `Senha: ${defaultUser.generatedPassword} (anote agora; ela não será mostrada de novo)`
      : 'Senha não exibida (saída sem terminal). Defina uma com: npm run users -- passwd <usuário> <senha>.')
    : 'Senha: a definida em AUTH_DEFAULT_PASSWORD.';
  console.log(`Conta inicial criada. Usuário: ${defaultUser.username}. ${password}`);
}

// Primeira execução: carrega a demonstração para a apresentação.
const empty = db.prepare('SELECT COUNT(*) AS n FROM students').get().n === 0
  && db.prepare("SELECT value FROM settings WHERE key = 'initialized'").get() == null;
if (empty) {
  seedDemo(db, config.uploadsDir);
  console.log('Banco novo: dados de demonstração carregados.');
}
db.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('initialized', '1')").run();

// Retenção dos logs do painel (180 dias): apaga ao subir e depois a cada 24 h. O timer não segura o processo.
const purgeLogs = () => purgeOldLogs(db, new Date());
purgeLogs();
setInterval(purgeLogs, 24 * 60 * 60 * 1000).unref();

const app = createApp(db, {
  uploadsDir: config.uploadsDir,
  distDir: config.distDir,
  apkFile: config.apkFile,
});

/** Escuta no host configurado; sem IPv6 na máquina, recua para 0.0.0.0. */
function listen(server, port, onReady) {
  server.once('error', (err) => {
    if (config.host === '::' && ['EAFNOSUPPORT', 'EADDRNOTAVAIL'].includes(err.code)) {
      server.listen(port, '0.0.0.0', onReady);
    } else {
      console.error(err.code === 'EADDRINUSE' ? `A porta ${port} já está em uso (o sistema já está aberto?).` : err);
      process.exit(1);
    }
  });
  server.listen(port, config.host, onReady);
}

listen(http.createServer(app), config.port, () => {
  console.log(`\nRosa Maria Health Club`);
  console.log(`  Computador:  http://localhost:${config.port}`);
});

const shutdown = () => { try { db.close(); } catch { /* */ } process.exit(0); };
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
