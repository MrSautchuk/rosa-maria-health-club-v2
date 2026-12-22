// Backup diário criptografado no Cloudflare R2 (RF-14, ADR-0014).
// O que sai: o banco inteiro (cópia consistente com VACUUM INTO, conferida) e as fotos dos alunos
// (subpasta uploads/alunos, incremental: cada arquivo novo é enviado uma vez). Fotos de exercícios ficam de fora.
// Cada arquivo é trancado com a chave PÚBLICA antes de sair (crypto.js). Retenção do banco: 30 dias.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { AppError } from '../errors.js';
import { getErrorCode } from '../../../shared/domain/error-codes.js';
import { getSetting, nowIso } from '../../db.js';
import { createNotification, resolveNotification } from '../notifications.js';
import { encryptBackup, loadPublicKey } from './crypto.js';
import { BackupError } from './errors.js';
// node:sqlite pelo createRequire, como em server/db.js (o vitest não resolve o import direto).
const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite');

export const RETENTION_DAYS = 30;
const ALERT_AFTER_MS = 26 * 60 * 60 * 1000;
const DEFAULT_TIME = '03:00';
const DB_PREFIX = 'banco/';
const PHOTO_PREFIX = 'fotos-alunos/';
const DB_KEY = /^banco\/rosamaria-(\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}Z)\.db\.enc$/;
const NOTICE = { kind: 'backup_failed', refType: 'backup', refId: 'diario' };
// Bancos com uma execução em andamento neste processo (uma por vez).
const activeRuns = new WeakSet();

const stampOf = (date) => date.toISOString().replace(/:/g, '-').replace(/\.\d{3}Z$/, 'Z');
const dateOfStamp = (stamp) => new Date(stamp.replace(/T(\d{2})-(\d{2})-(\d{2})Z$/, 'T$1:$2:$3Z'));
const messageOf = (code) => getErrorCode(code).message;

/** Horário diário escolhido (setting backup_time, HH:MM; padrão 03:00). */
export function backupTime(db) {
  const value = getSetting(db, 'backup_time');
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value ?? '') ? value : DEFAULT_TIME;
}

/** Horário de um dia (data local do servidor) no formato HH:MM. */
function scheduledOn(day, time) {
  const [hours, minutes] = time.split(':').map(Number);
  const at = new Date(day);
  at.setHours(hours, minutes, 0, 0);
  return at;
}

/** Próxima execução: hoje no horário, ou amanhã se o horário já passou. */
export function nextRunAt(db, now = new Date()) {
  const next = scheduledOn(now, backupTime(db));
  if (next <= now) next.setDate(next.getDate() + 1);
  return next;
}

/** Destino pronto para enviar: cliente R2 configurado e chave pública válida. */
function destinationReady(deps) {
  if (!deps.client) return false;
  try {
    loadPublicKey(deps.publicKeyPem);
    return true;
  } catch {
    return false;
  }
}

function toBackupRun(row) {
  return {
    id: row.id,
    started_at: row.started_at,
    finished_at: row.finished_at,
    status: row.status,
    trigger: row.trigger,
    error_code: row.error_code,
    size_bytes: row.size_bytes,
    photos_sent: row.photos_sent,
  };
}

function notifyFailure(db, errorCode) {
  try {
    createNotification(db, { ...NOTICE, title: 'O backup não saiu', body: messageOf(errorCode), errorCode });
  } catch {
    // O aviso nunca derruba o backup.
  }
}

// Confere a cópia do banco antes de enviar (PRAGMA integrity_check). Falha: BKP-901.
function checkIntegrity(file) {
  const copy = new DatabaseSync(file);
  try {
    const { integrity_check: result } = copy.prepare('PRAGMA integrity_check').get();
    if (result !== 'ok') throw new BackupError('BKP-901', 'A cópia do banco não passou na conferência.');
  } finally {
    copy.close();
  }
}

// Fotos dos alunos (uploads/alunos). Pasta ausente conta como vazia (ainda sem fotos).
function listPhotoFiles(root) {
  if (!fs.existsSync(root)) return [];
  const found = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) found.push(path.relative(root, full).split(path.sep).join('/'));
    }
  };
  walk(root);
  return found.sort();
}

// Envia só as fotos que ainda não foram enviadas (cada uma uma vez).
async function sendNewPhotos(db, deps) {
  if (!deps.uploadsDir) return 0;
  const root = path.join(deps.uploadsDir, 'alunos');
  const sent = new Set(db.prepare('SELECT rel_path FROM backup_photos').all().map((row) => row.rel_path));
  let count = 0;
  for (const rel of listPhotoFiles(root)) {
    if (sent.has(rel)) continue;
    const plain = fs.readFileSync(path.join(root, rel));
    await deps.client.putObject(`${PHOTO_PREFIX}${rel}.enc`, encryptBackup(plain, deps.publicKeyPem));
    db.prepare('INSERT INTO backup_photos (rel_path, sent_at, size_bytes) VALUES (?, ?, ?)')
      .run(rel, nowIso(), plain.length);
    count += 1;
  }
  return count;
}

// Apaga cópias do banco com mais de RETENTION_DAYS dias (pela data no nome do arquivo).
async function applyRetention(client, now) {
  const cutoff = now.getTime() - RETENTION_DAYS * 24 * 60 * 60 * 1000;
  let removed = 0;
  for (const key of await client.listKeys(DB_PREFIX)) {
    const match = key.match(DB_KEY);
    if (match && dateOfStamp(match[1]).getTime() < cutoff) {
      await client.deleteObject(key);
      removed += 1;
    }
  }
  return removed;
}

async function executeBackup(db, deps, now) {
  loadPublicKey(deps.publicKeyPem);
  if (!deps.client) throw new BackupError('BKP-101', 'Hospedagem de backup não configurada.');
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'rosa-backup-'));
  try {
    const copy = path.join(work, 'rosamaria.db');
    db.exec(`VACUUM INTO '${copy.replace(/'/g, "''")}'`);
    checkIntegrity(copy);
    const encrypted = encryptBackup(fs.readFileSync(copy), deps.publicKeyPem);
    await deps.client.putObject(`${DB_PREFIX}rosamaria-${stampOf(now)}.db.enc`, encrypted);
    const photosSent = await sendNewPhotos(db, deps);
    await applyRetention(deps.client, now);
    return { status: 'ok', sizeBytes: encrypted.length, photosSent, errorCode: null };
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
}

/**
 * Roda um backup agora (cron ou botão do superuser). Nunca lança por falha de envio: grava o resultado
 * em backup_runs e, se falhar, cria o aviso BKP-xxx na central. Devolve a execução.
 * @param {DatabaseSync} db
 * @param {{ client?: object|null, publicKeyPem?: string, uploadsDir?: string }} deps
 * @param {{ trigger?: 'schedule'|'catch_up'|'manual', now?: Date }} [options]
 */
export async function runBackupNow(db, deps = {}, { trigger = 'manual', now = new Date() } = {}) {
  if (activeRuns.has(db)) throw new AppError(409, 'Já há um backup em andamento.');
  activeRuns.add(db);
  const runId = Number(db.prepare('INSERT INTO backup_runs (started_at, status, trigger) VALUES (?, ?, ?)')
    .run(now.toISOString(), 'running', trigger).lastInsertRowid);
  let outcome;
  try {
    outcome = await executeBackup(db, deps, now);
  } catch (err) {
    outcome = { status: 'failed', sizeBytes: null, photosSent: 0, errorCode: err instanceof BackupError ? err.code : 'BKP-901' };
  } finally {
    activeRuns.delete(db);
  }
  db.prepare('UPDATE backup_runs SET finished_at = ?, status = ?, error_code = ?, size_bytes = ?, photos_sent = ? WHERE id = ?')
    .run(nowIso(), outcome.status, outcome.errorCode, outcome.sizeBytes, outcome.photosSent, runId);
  if (outcome.status === 'ok') {
    resolveNotification(db, NOTICE.kind, NOTICE.refType, NOTICE.refId);
  } else {
    notifyFailure(db, outcome.errorCode);
  }
  return toBackupRun(db.prepare('SELECT * FROM backup_runs WHERE id = ?').get(runId));
}

/** Na subida do servidor: execução que ficou "running" (servidor caiu no meio) vira failed com BKP-901. */
export function recoverInterruptedRuns(db) {
  const result = db.prepare("UPDATE backup_runs SET status = 'failed', error_code = 'BKP-901', finished_at = ? WHERE status = 'running'")
    .run(nowIso());
  if (result.changes > 0) notifyFailure(db, 'BKP-901');
  return result.changes;
}

function alertOf(last, lastOk, now) {
  if (!last) return null;
  if (last.status === 'failed') return { message: messageOf(last.error_code), error_code: last.error_code };
  if (!lastOk || now.getTime() - Date.parse(lastOk.finished_at) > ALERT_AFTER_MS) {
    return { message: 'Faz mais de 26 horas que o último backup deu certo.', error_code: 'BKP-901' };
  }
  return null;
}

/**
 * Situação do backup (GET /backup e painel do Allan): último backup, resultado, tamanho, próximo e alerta.
 * @param {DatabaseSync} db
 * @param {{ client?: object|null, publicKeyPem?: string }} [deps]
 * @param {Date} [now]
 */
export function getBackupStatus(db, deps = {}, now = new Date()) {
  const last = db.prepare("SELECT * FROM backup_runs WHERE status <> 'running' ORDER BY id DESC LIMIT 1").get() ?? null;
  const lastOk = db.prepare("SELECT * FROM backup_runs WHERE status = 'ok' ORDER BY id DESC LIMIT 1").get() ?? null;
  return {
    last_run_at: last ? last.started_at : null,
    last_ok: last ? last.status === 'ok' : null,
    last_size_bytes: last ? last.size_bytes : null,
    destination_configured: destinationReady(deps),
    retention_days: RETENTION_DAYS,
    next_run_at: nextRunAt(db, now).toISOString(),
    alert: alertOf(last, lastOk, now),
  };
}

/**
 * Job diário: a cada minuto confere se o horário já chegou e se hoje ainda não houve execução.
 * Se o computador estava desligado no horário, roda ao ligar (catch_up). Devolve { tick, stop }.
 */
export function startBackupScheduler(db, deps = {}, { intervalMs = 60_000, now = () => new Date() } = {}) {
  let stopped = false;
  const tick = () => {
    if (stopped) return;
    try {
      const current = now();
      const scheduled = scheduledOn(current, backupTime(db));
      if (current < scheduled) return;
      const last = db.prepare('SELECT started_at FROM backup_runs ORDER BY id DESC LIMIT 1').get();
      if (last && Date.parse(last.started_at) >= scheduled.getTime()) return;
      const late = current.getTime() - scheduled.getTime();
      const trigger = late <= 10 * 60 * 1000 ? 'schedule' : 'catch_up';
      runBackupNow(db, deps, { trigger, now: current }).catch(() => {});
    } catch {
      // O job nunca derruba o servidor; a próxima conferência tenta de novo.
    }
  };
  const timer = setInterval(tick, intervalMs);
  timer.unref?.();
  return {
    tick,
    stop() {
      stopped = true;
      clearInterval(timer);
    },
  };
}
