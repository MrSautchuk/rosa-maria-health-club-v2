// Espaço em disco da pasta de dados (CA-16.2, DISK-301). O medidor aceita um statfs injetado,
// para o teste não depender do disco de verdade. O alerta vira aviso na central (kind disk_low).
import fs from 'node:fs';
import path from 'node:path';
import { createNotification, resolveNotification } from './notifications.js';

/** CA-16.2: abaixo de 1 GB (1024³ bytes) aparece o aviso. Limite fechado na spec; não há alerta de 10%. */
export const DISK_LOW_BYTES = 1024 ** 3;

const DISK_KIND = 'disk_low';
const DISK_REF_TYPE = 'disco';
const DISK_REF_ID = 'dados';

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
 * Atualiza o aviso de disco na central e devolve os alertas ativos para a saúde.
 * Abaixo de 1 GB: cria o aviso (sem duplicar) e devolve o alerta DISK-301. Acima: resolve o aviso aberto.
 * @returns {{code: string, title: string, body: string}[]}
 */
export function checkDiskAlert(db, disk) {
  if (!isDiskLow(disk.free_bytes)) {
    resolveNotification(db, DISK_KIND, DISK_REF_TYPE, DISK_REF_ID);
    return [];
  }
  const texts = diskAlertTexts(disk.free_bytes);
  createNotification(db, {
    kind: DISK_KIND,
    refType: DISK_REF_TYPE,
    refId: DISK_REF_ID,
    title: texts.title,
    body: texts.body,
    errorCode: 'DISK-301',
  });
  return [{ code: 'DISK-301', ...texts }];
}

/** Pasta onde o banco mora (é ali que o disco importa). Banco em memória (testes) usa a pasta atual. */
export function dataFolder(db) {
  const main = db.prepare('PRAGMA database_list').all().find((row) => row.name === 'main');
  return main?.file ? path.dirname(main.file) : process.cwd();
}
