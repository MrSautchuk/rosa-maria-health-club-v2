// Configuração por variáveis de ambiente (mesmo código no computador e na VPS).
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = path.resolve(process.env.DATA_DIR ?? path.join(root, 'data'));

export const config = {
  root,
  dataDir,
  dbFile: path.join(dataDir, 'rosamaria.db'),
  uploadsDir: path.join(dataDir, 'uploads'),
  certDir: path.join(dataDir, 'certs'),
  apkFile: path.join(dataDir, 'rosa-maria-mobile.apk'),
  distDir: path.join(root, 'dist'),
  // '::' escuta IPv4 e IPv6 (localhost pode resolver para ::1 no Windows).
  host: process.env.HOST ?? '::',
  port: Number(process.env.PORT ?? 3000),
  // HTTPS local para o celular (PWA exige contexto seguro). Na VPS, deixe
  // HTTPS_PORT=0 e use um proxy (Caddy/Nginx) com certificado Let's Encrypt.
  httpsPort: Number(process.env.HTTPS_PORT ?? 3443),
};
