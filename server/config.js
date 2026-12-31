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
  apkFile: path.join(dataDir, 'rosa-maria-mobile.apk'),
  distDir: path.join(root, 'dist'),
  // '::' escuta IPv4 e IPv6 (localhost pode resolver para ::1 no Windows).
  host: process.env.HOST ?? '::',
  port: Number(process.env.PORT ?? 3000),
  // Backup em outra hospedagem (ADR-0014). Valores reais só no .env do servidor; a chave PRIVADA nunca fica aqui.
  backup: {
    endpoint: process.env.BACKUP_R2_ENDPOINT ?? '',
    bucket: process.env.BACKUP_R2_BUCKET ?? '',
    accessKeyId: process.env.BACKUP_R2_ACCESS_KEY_ID ?? '',
    secretAccessKey: process.env.BACKUP_R2_SECRET_ACCESS_KEY ?? '',
    // Caminho do arquivo com a chave PÚBLICA (PEM). Sem ele, o backup não sai (BKP-202).
    publicKeyFile: process.env.BACKUP_CHAVE_PUBLICA_ARQUIVO ?? '',
  },
};

/**
 * M3: em produção o app roda atrás do Caddy. Sem TRUST_PROXY, o IP do cliente e o HTTPS saem errados
 * (limite por IP, cookie seguro). Devolve a mensagem para o terminal, ou null se pode subir.
 */
export function productionConfigError(env = process.env) {
  if (env.NODE_ENV !== 'production') return null;
  if (env.TRUST_PROXY === '1' || env.TRUST_PROXY === 'true') return null;
  return 'Não deu para iniciar: em produção (NODE_ENV=production) o arquivo de configuração precisa de TRUST_PROXY=1, porque o sistema roda atrás do Caddy.';
}
