// Espaço em disco da pasta de dados (CA-16.2, DISK-301). O medidor aceita um statfs injetado,
// para o teste não depender do disco de verdade. O alerta aparece só na saúde do painel (DISK-301), não na central da Rosa.
import fs from 'node:fs';
import path from 'node:path';

/** CA-16.2: abaixo de 1 GB (1024³ bytes) aparece o aviso. Padrão da spec; o superuser pode ajustar (admin-settings). */
export const DISK_LOW_BYTES = 1024 ** 3;

/**
 * Mede o disco onde mora a pasta. Devolve bytes livres (do usuário, `bavail`), total e percentual livre
 * inteiro (0 a 100).
 * @param {string} folder pasta de dados (ou qualquer pasta do mesmo disco)
 * @param {(folder: string) => {bsize: number, blocks: number, bavail: number}} [statfs] injetável nos testes
 */
export function measureDisk(folder, statfs = fs.statfsSync) {
  const stats = statfs(folder);
  const blockSize = Number(stats.bsize);
  const freeBytes = Number(stats.bavail) * blockSize;
  const totalBytes = Number(stats.blocks) * blockSize;
  const freePercent = totalBytes > 0 ? Math.round((freeBytes * 100) / totalBytes) : 0;
  return { free_bytes: freeBytes, total_bytes: totalBytes, free_percent: freePercent };
}

/** true quando o espaço livre está abaixo do limite (estritamente menor que 1 GB). */
export function isDiskLow(freeBytes, thresholdBytes = DISK_LOW_BYTES) {
  return Number(freeBytes) < thresholdBytes;
}

/** Texto do alerta (T-12.11). Os megabytes são arredondados para baixo. */
export function diskAlertTexts(freeBytes) {
  const megabytes = Math.floor(Number(freeBytes) / 1024 ** 2);
  return {
    title: 'Pouco espaço no computador.',
    body: `Restam ${megabytes} MB. Avise o Allan para liberar espaço.`,
  };
}

/**
 * Alertas do disco para a saúde do painel. Abaixo de 1 GB devolve o alerta DISK-301; acima, lista vazia.
 * Não cria aviso na central da Rosa (assunto do servidor).
 * @returns {{code: string, title: string, body: string}[]}
 */
export function checkDiskAlert(disk, thresholdBytes = DISK_LOW_BYTES) {
  if (!isDiskLow(disk.free_bytes, thresholdBytes)) return [];
  return [{ code: 'DISK-301', ...diskAlertTexts(disk.free_bytes) }];
}

/** Pasta onde o banco mora (é ali que o disco importa). Banco em memória (testes) usa a pasta atual. */
export function dataFolder(db) {
  const main = db.prepare('PRAGMA database_list').all().find((row) => row.name === 'main');
  return main?.file ? path.dirname(main.file) : process.cwd();
}
