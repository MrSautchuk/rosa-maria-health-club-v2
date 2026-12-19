// Inicia o servidor: HTTP (computador/localhost e proxy da VPS) e, opcionalmente,
// HTTPS com certificado local (celular na rede local).
import http from 'node:http';
import https from 'node:https';
import path from 'node:path';
import { config } from './config.js';
import { openDb } from './db.js';
import { createApp } from './app.js';
import { seedDemo } from './seed.js';
import { ensureDefaultUser } from './services/auth.js';
import { ensureServerCert, lanAddresses, isPermittedIp } from './certs.js';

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

let tls = null;
if (config.httpsPort) {
  try {
    tls = ensureServerCert(config.certDir);
  } catch (err) {
    console.warn('Não foi possível preparar o HTTPS local:', err.message);
  }
}

const app = createApp(db, {
  uploadsDir: config.uploadsDir,
  distDir: config.distDir,
  caCertFile: tls?.caCertFile ?? path.join(config.certDir, 'ca.crt'),
  apkFile: config.apkFile,
  info: () => ({
    port: config.port,
    https_port: tls ? config.httpsPort : null,
    lan: lanAddresses().filter((ip) => !tls || isPermittedIp(ip)).map((ip) => ({
      ip,
      app_url: tls ? `https://${ip}:${config.httpsPort}` : `http://${ip}:${config.port}`,
      cert_url: tls ? `http://${ip}:${config.port}/certificado.crt` : null,
    })),
  }),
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

if (tls) {
  listen(https.createServer({ key: tls.key, cert: tls.cert }, app), config.httpsPort, () => {
    for (const ip of lanAddresses().filter(isPermittedIp)) {
      console.log(`  Celular:     https://${ip}:${config.httpsPort}`);
      console.log(`  Certificado: http://${ip}:${config.port}/certificado.crt (instalar uma vez no celular)`);
    }
  });
}

const shutdown = () => { try { db.close(); } catch { /* */ } process.exit(0); };
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
