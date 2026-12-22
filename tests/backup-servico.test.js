// Serviço do backup (ADR-0014, RF-14): execução ok, fotos incrementais, retenção de 30 dias, avisos BKP-*,
// situação para o painel, recuperação de execução interrompida e job diário. R2 de mentira em memória.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { describe, it, expect, beforeAll, beforeEach, afterEach } from 'vitest';
import { openDb, setSetting } from '../server/db.js';
import { generateKeyPair, decryptBackup } from '../server/services/backup/crypto.js';
import { BackupError } from '../server/services/backup/errors.js';
import {
  runBackupNow, getBackupStatus, recoverInterruptedRuns, startBackupScheduler, nextRunAt, RETENTION_DAYS,
} from '../server/services/backup/backup.js';
// node:sqlite pelo createRequire, como em server/db.js (o vitest não resolve o import direto).
const { DatabaseSync } = createRequire(import.meta.url)('node:sqlite');

let keys;
let db;
let work;

beforeAll(() => {
  keys = generateKeyPair({ modulusLength: 2048 });
});

beforeEach(() => {
  db = openDb(':memory:');
  setSetting(db, 'marcador', 'cafe-da-tarde-20261222');
  work = fs.mkdtempSync(path.join(os.tmpdir(), 'rosa-teste-backup-'));
  fs.mkdirSync(path.join(work, 'alunos', 'ana'), { recursive: true });
  fs.mkdirSync(path.join(work, 'exercicios'), { recursive: true });
  fs.writeFileSync(path.join(work, 'alunos', 'ana', '1.jpg'), Buffer.from('foto-da-ana'));
  fs.writeFileSync(path.join(work, 'alunos', 'bia.png'), Buffer.from('foto-da-bia'));
  fs.writeFileSync(path.join(work, 'exercicios', 'supino.jpg'), Buffer.from('foto-de-exercicio'));
});

afterEach(() => {
  fs.rmSync(work, { recursive: true, force: true });
});

// R2 de mentira: um Map. failPut/failList fazem a operação lançar o erro dado.
function fakeR2({ failPut = null, slowPut = null } = {}) {
  const objects = new Map();
  const client = {
    async putObject(key, body) {
      if (slowPut) await slowPut;
      if (failPut) throw failPut();
      objects.set(key, Buffer.from(body));
    },
    async getObject(key) {
      if (!objects.has(key)) throw new BackupError('BKP-101', 'não existe');
      return objects.get(key);
    },
    async deleteObject(key) { objects.delete(key); },
    async listKeys(prefix = '') { return [...objects.keys()].filter((k) => k.startsWith(prefix)).sort(); },
  };
  return { client, objects };
}

const deps = (client, extra = {}) => ({
  client, publicKeyPem: keys.publicKeyPem, uploadsDir: work, ...extra,
});

// Data fixa em UTC (evita depender do fuso do computador nas datas dos nomes).
const AT = new Date('2026-12-22T06:00:00.000Z');

function openCopy(plain) {
  const file = path.join(work, `copia-${Math.random().toString(36).slice(2)}.db`);
  fs.writeFileSync(file, plain);
  return new DatabaseSync(file);
}

function notices() {
  return db.prepare("SELECT kind, error_code, resolved_at FROM notifications WHERE kind = 'backup_failed'").all();
}

async function settle() {
  for (let i = 0; i < 400; i += 1) {
    if (db.prepare("SELECT COUNT(*) AS n FROM backup_runs WHERE status = 'running'").get().n === 0) return;
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}

describe('execução do backup (ADR-0014)', () => {
  it('envia o banco trancado, conferível com a chave privada, e as fotos de alunos', async () => {
    const { client, objects } = fakeR2();
    const run = await runBackupNow(db, deps(client), { now: AT });
    expect(run).toMatchObject({ status: 'ok', trigger: 'manual', error_code: null, photos_sent: 2 });
    expect(run.size_bytes).toBeGreaterThan(0);

    const dbKey = 'banco/rosamaria-2026-12-22T06-00-00Z.db.enc';
    expect(objects.has(dbKey)).toBe(true);
    const copy = openCopy(decryptBackup(objects.get(dbKey), keys.privateKeyPem));
    const marcador = copy.prepare("SELECT value FROM settings WHERE key = 'marcador'").get();
    expect(marcador.value).toBe('cafe-da-tarde-20261222');
    expect(copy.prepare('PRAGMA integrity_check').get().integrity_check).toBe('ok');
    copy.close();

    const foto = decryptBackup(objects.get('fotos-alunos/ana/1.jpg.enc'), keys.privateKeyPem);
    expect(foto.toString()).toBe('foto-da-ana');
  });

  it('fotos de exercícios não entram; pasta de alunos ausente conta como vazia', async () => {
    const { client, objects } = fakeR2();
    await runBackupNow(db, deps(client), { now: AT });
    expect([...objects.keys()].some((k) => k.includes('exercicios'))).toBe(false);

    fs.rmSync(path.join(work, 'alunos'), { recursive: true, force: true });
    const empty = fakeR2();
    const run = await runBackupNow(db, deps(empty.client), { now: AT });
    expect(run).toMatchObject({ status: 'ok', photos_sent: 0 });
  });

  it('incremental: foto já enviada não sai de novo; foto nova sai uma vez', async () => {
    const { client, objects } = fakeR2();
    expect((await runBackupNow(db, deps(client), { now: AT })).photos_sent).toBe(2);
    expect((await runBackupNow(db, deps(client), { now: new Date('2026-12-23T06:00:00.000Z') })).photos_sent).toBe(0);
    fs.writeFileSync(path.join(work, 'alunos', 'carla.jpg'), Buffer.from('foto-da-carla'));
    const third = await runBackupNow(db, deps(client), { now: new Date('2026-12-24T06:00:00.000Z') });
    expect(third.photos_sent).toBe(1);
    const photoKeys = [...objects.keys()].filter((k) => k.startsWith('fotos-alunos/'));
    expect(photoKeys).toHaveLength(3);
  });

  it('retenção: apaga cópias do banco com mais de 30 dias e mantém as recentes e outros arquivos', async () => {
    const { client, objects } = fakeR2();
    const old = 'banco/rosamaria-2026-11-15T06-00-00Z.db.enc';
    const recent = 'banco/rosamaria-2026-12-01T06-00-00Z.db.enc';
    objects.set(old, Buffer.from('x'));
    objects.set(recent, Buffer.from('y'));
    objects.set('banco/anotacao.txt', Buffer.from('z'));
    expect(RETENTION_DAYS).toBe(30);
    await runBackupNow(db, deps(client), { now: AT });
    expect(objects.has(old)).toBe(false);
    expect(objects.has(recent)).toBe(true);
    expect(objects.has('banco/anotacao.txt')).toBe(true);
  });
});

describe('erros BKP-* e aviso na central', () => {
  it('sem chave pública: falha com BKP-202 e aviso na central', async () => {
    const { client } = fakeR2();
    const run = await runBackupNow(db, deps(client, { publicKeyPem: '' }), { now: AT });
    expect(run).toMatchObject({ status: 'failed', error_code: 'BKP-202' });
    expect(notices()).toEqual([expect.objectContaining({ error_code: 'BKP-202', resolved_at: null })]);
  });

  it('sem hospedagem configurada: BKP-101', async () => {
    const run = await runBackupNow(db, deps(null), { now: AT });
    expect(run).toMatchObject({ status: 'failed', error_code: 'BKP-101' });
  });

  it('conexão recusada no envio: BKP-101', async () => {
    const { client } = fakeR2({ failPut: () => new BackupError('BKP-101', 'sem conexão') });
    const run = await runBackupNow(db, deps(client), { now: AT });
    expect(run).toMatchObject({ status: 'failed', error_code: 'BKP-101' });
  });

  it('erro inesperado: BKP-901', async () => {
    const { client } = fakeR2({ failPut: () => new Error('falha qualquer') });
    const run = await runBackupNow(db, deps(client), { now: AT });
    expect(run).toMatchObject({ status: 'failed', error_code: 'BKP-901' });
  });

  it('um backup ok resolve o aviso de falha anterior', async () => {
    await runBackupNow(db, deps(null), { now: AT });
    expect(notices()[0].resolved_at).toBeNull();
    const { client } = fakeR2();
    expect((await runBackupNow(db, deps(client), { now: AT })).status).toBe('ok');
    expect(notices()[0].resolved_at).not.toBeNull();
  });

  it('a falha não derruba o processo: o resultado fica em backup_runs', async () => {
    await runBackupNow(db, deps(null), { now: AT });
    const row = db.prepare('SELECT status, error_code, finished_at FROM backup_runs').get();
    expect(row).toMatchObject({ status: 'failed', error_code: 'BKP-101' });
    expect(row.finished_at).not.toBeNull();
  });

  it('não roda dois backups ao mesmo tempo (409)', async () => {
    let release;
    const gate = new Promise((resolve) => { release = resolve; });
    const { client } = fakeR2({ slowPut: gate });
    const first = runBackupNow(db, deps(client), { now: AT });
    await expect(runBackupNow(db, deps(client), { now: AT })).rejects.toMatchObject({ status: 409 });
    release();
    expect((await first).status).toBe('ok');
  });

  it('na subida, execução que ficou "running" vira failed com BKP-901', () => {
    db.prepare("INSERT INTO backup_runs (started_at, status, trigger) VALUES ('2026-12-22T06:00:00.000Z', 'running', 'schedule')").run();
    expect(recoverInterruptedRuns(db)).toBe(1);
    expect(db.prepare('SELECT status, error_code FROM backup_runs').get()).toEqual({ status: 'failed', error_code: 'BKP-901' });
  });
});

describe('situação para o painel (getBackupStatus)', () => {
  it('sem nenhuma execução: nulos, destino não configurado e sem alerta', () => {
    const status = getBackupStatus(db, {}, AT);
    expect(status).toMatchObject({
      last_run_at: null, last_ok: null, last_size_bytes: null, destination_configured: false, retention_days: 30, alert: null,
    });
    expect(Date.parse(status.next_run_at)).toBeGreaterThan(AT.getTime());
  });

  it('com destino e chave prontos e último backup ok: sem alerta, com tamanho', async () => {
    const { client } = fakeR2();
    const run = await runBackupNow(db, deps(client), { now: AT });
    const status = getBackupStatus(db, deps(client), new Date(AT.getTime() + 60_000));
    expect(status).toMatchObject({ last_ok: true, last_size_bytes: run.size_bytes, destination_configured: true, alert: null });
  });

  it('último backup falhou: alerta com o código e o texto da lista oficial', async () => {
    await runBackupNow(db, deps(null), { now: AT });
    const status = getBackupStatus(db, {}, AT);
    expect(status.last_ok).toBe(false);
    expect(status.alert).toMatchObject({ error_code: 'BKP-101' });
    expect(status.alert.message.length).toBeGreaterThan(10);
  });

  it('mais de 26 h desde o último backup ok: alerta; 25 h: sem alerta', () => {
    const insertOk = (finished) => db.prepare(
      "INSERT INTO backup_runs (started_at, finished_at, status, trigger, size_bytes) VALUES (?, ?, 'ok', 'schedule', 10)",
    ).run(finished, finished);
    const h = (n) => new Date(AT.getTime() - n * 3600_000).toISOString();
    insertOk(h(25));
    expect(getBackupStatus(db, {}, AT).alert).toBeNull();
    db.prepare('DELETE FROM backup_runs').run();
    insertOk(h(27));
    expect(getBackupStatus(db, {}, AT).alert).toMatchObject({ error_code: 'BKP-901' });
  });

  it('próximo horário: 03:00 do dia seguinte quando já passou o horário de hoje', () => {
    const at = new Date(2026, 11, 22, 10, 0);
    expect(nextRunAt(db, at).getTime()).toBe(new Date(2026, 11, 23, 3, 0).getTime());
    setSetting(db, 'backup_time', '21:30');
    expect(nextRunAt(db, at).getTime()).toBe(new Date(2026, 11, 22, 21, 30).getTime());
  });
});

describe('job diário (startBackupScheduler)', () => {
  // Espera a execução disparada pelo job terminar.
  const runAt = async (job, local) => { job.setNow(local); job.tick(); await settle(); };

  function makeJob(client) {
    let current = new Date(2026, 11, 22, 2, 0);
    const job = startBackupScheduler(db, deps(client), { intervalMs: 1e9, now: () => current });
    job.setNow = (value) => { current = value; };
    return job;
  }

  it('não roda antes do horário; roda no horário; não repete no mesmo dia', async () => {
    const { client } = fakeR2();
    const job = makeJob(client);
    await runAt(job, new Date(2026, 11, 22, 2, 59));
    expect(db.prepare('SELECT COUNT(*) AS n FROM backup_runs').get().n).toBe(0);
    await runAt(job, new Date(2026, 11, 22, 3, 2));
    await runAt(job, new Date(2026, 11, 22, 9, 0));
    const rows = db.prepare('SELECT status, trigger FROM backup_runs').all();
    expect(rows).toEqual([{ status: 'ok', trigger: 'schedule' }]);
    job.stop();
  });

  it('se o computador estava desligado no horário, roda ao ligar (catch_up)', async () => {
    const { client } = fakeR2();
    const job = makeJob(client);
    await runAt(job, new Date(2026, 11, 22, 14, 0));
    expect(db.prepare('SELECT trigger FROM backup_runs').get()).toEqual({ trigger: 'catch_up' });
    job.stop();
  });

  it('depois de parar, não dispara mais', async () => {
    const { client } = fakeR2();
    const job = makeJob(client);
    job.stop();
    await runAt(job, new Date(2026, 11, 22, 4, 0));
    expect(db.prepare('SELECT COUNT(*) AS n FROM backup_runs').get().n).toBe(0);
  });
});

describe('papel de acesso das rotas de backup', () => {
  it('GET /backup e POST /backup/run são só do superuser', async () => {
    const { rolesForRoute } = await import('../shared/domain/permissions.js');
    expect(rolesForRoute('GET', '/backup')).toEqual(['superuser']);
    expect(rolesForRoute('POST', '/backup/run')).toEqual(['superuser']);
  });
});
