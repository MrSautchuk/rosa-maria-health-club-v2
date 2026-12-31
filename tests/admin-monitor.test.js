// Monitoramento do painel (robô sentinela): regras puras por item, semáforo geral, troca de estado
// (só avisa quando piora) e o serviço lendo um banco em memória. Tela (JSX) não é testada aqui.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { openDb } from '../server/db.js';
import { registerDevice } from '../server/services/devices.js';
import {
  buildMonitor, classifyBackup, classifyDevices, classifyDisk, classifyErrors, classifySync,
  formatDuration, getAdminMonitor,
} from '../server/services/admin-monitor.js';
import { worsenedItems, worstStatus, statusRank } from '../shared/domain/monitor-status.js';

const GB = 1024 ** 3;
const MB = 1024 ** 2;
const NOW = new Date('2026-12-23T12:00:00.000Z');
const HOUR = 3600 * 1000;

describe('semáforo geral e troca de estado', () => {
  it('o pior estado vence; lista vazia é verde', () => {
    expect(worstStatus(['verde', 'amarelo', 'verde'])).toBe('amarelo');
    expect(worstStatus(['verde', 'vermelho', 'amarelo'])).toBe('vermelho');
    expect(worstStatus([])).toBe('verde');
    expect(statusRank('desconhecido')).toBe(-1);
  });

  it('avisa só quando o item piora', () => {
    const before = { disco: 'verde', backup: 'amarelo', erros: 'vermelho' };
    const now = [
      { id: 'disco', status: 'amarelo' },
      { id: 'backup', status: 'amarelo' },
      { id: 'erros', status: 'vermelho' },
    ];
    expect(worsenedItems(before, now).map((i) => i.id)).toEqual(['disco']);
    expect(worsenedItems(before, [{ id: 'backup', status: 'verde' }])).toEqual([]);
  });

  it('primeira leitura e item novo não avisam', () => {
    expect(worsenedItems(null, [{ id: 'disco', status: 'vermelho' }])).toEqual([]);
    expect(worsenedItems({ disco: 'verde' }, [{ id: 'novo', status: 'vermelho' }])).toEqual([]);
  });
});

describe('disco (alerta abaixo de 1 GB ou 10% livre)', () => {
  const disk = (freeBytes, freePercent = 50) => ({ freeBytes, totalBytes: 100 * GB, freePercent });

  it('verde com folga', () => {
    expect(classifyDisk(disk(20 * GB), GB).status).toBe('verde');
  });

  it('amarelo abaixo de 1 GB, mesmo com percentual bom', () => {
    const out = classifyDisk(disk(900 * MB, 40), GB);
    expect(out.status).toBe('amarelo');
    expect(out.summary).toBe('0,9 GB livres de 100,0 GB (40% livre).');
  });

  it('amarelo abaixo de 10% livre, mesmo com mais de 1 GB', () => {
    expect(classifyDisk({ freeBytes: 5 * GB, totalBytes: 100 * GB, freePercent: 5 }, GB).status).toBe('amarelo');
  });

  it('vermelho abaixo de 256 MB', () => {
    const out = classifyDisk(disk(200 * MB, 2), GB);
    expect(out.status).toBe('vermelho');
    expect(out.action).toMatch(/Avise o Allan/);
  });
});

describe('backup', () => {
  const base = {
    destination_configured: true,
    last_run_at: '2026-12-23T06:00:00.000Z',
    last_ok: true,
    last_ok_at: '2026-12-23T06:10:00.000Z',
    alert: null,
  };

  it('verde quando o último deu certo há pouco', () => {
    const out = classifyBackup(base, NOW);
    expect(out.status).toBe('verde');
    expect(out.summary).toBe('Último backup deu certo há 5 horas.');
  });

  it('amarelo sem destino configurado, sem execução ou com sucesso antigo', () => {
    expect(classifyBackup({ ...base, destination_configured: false }, NOW).status).toBe('amarelo');
    expect(classifyBackup({ ...base, last_run_at: null, last_ok: null, last_ok_at: null }, NOW).status).toBe('amarelo');
    const late = classifyBackup({ ...base, last_ok_at: new Date(NOW.getTime() - 40 * HOUR).toISOString() }, NOW);
    expect(late.status).toBe('amarelo');
    expect(late.action).toMatch(/36 horas/);
  });

  it('vermelho quando a última tentativa falhou, com o código do erro', () => {
    const out = classifyBackup({ ...base, last_ok: false, alert: { error_code: 'BKP-101' } }, NOW);
    expect(out.status).toBe('vermelho');
    expect(out.action).toContain('BKP-101');
  });
});

describe('erros, celulares e sincronização', () => {
  it('erros: verde sem erro, amarelo com erro comum, vermelho com erro do servidor', () => {
    expect(classifyErrors({ total: 0, serverErrors: 0 }).status).toBe('verde');
    expect(classifyErrors({ total: 3, serverErrors: 0 }).status).toBe('amarelo');
    expect(classifyErrors({ total: 4, serverErrors: 1 }).status).toBe('vermelho');
  });

  it('celulares: amarelo se algum está parado; plural correto', () => {
    expect(classifyDevices({ total: 2, stale: 0 })).toEqual({ status: 'verde', summary: '2 celulares registrados.', action: null });
    expect(classifyDevices({ total: 1, stale: 1 }).summary).toBe('1 de 1 celular registrado, sem sincronizar há 3 dias ou mais.');
  });

  it('sincronização: amarelo de 1 a 4 recusas, vermelho a partir de 5', () => {
    expect(classifySync({ failures: 0 }).status).toBe('verde');
    expect(classifySync({ failures: 4 }).status).toBe('amarelo');
    expect(classifySync({ failures: 5 }).status).toBe('vermelho');
  });
});

describe('tempo em português simples', () => {
  it('minutos, horas e dias', () => {
    expect(formatDuration(30 * 1000)).toBe('menos de 1 minuto');
    expect(formatDuration(1 * 60 * 1000)).toBe('1 minuto');
    expect(formatDuration(5 * HOUR)).toBe('5 horas');
    expect(formatDuration(3 * 24 * HOUR)).toBe('3 dias');
  });
});

describe('buildMonitor', () => {
  const facts = (over = {}) => ({
    uptimeSeconds: 7200,
    version: '1.2.3',
    disk: { freeBytes: 20 * GB, totalBytes: 100 * GB, freePercent: 20 },
    diskLimitBytes: GB,
    backup: { destination_configured: true, last_run_at: 'x', last_ok: true, last_ok_at: NOW.toISOString(), alert: null },
    errors: { total: 0, serverErrors: 0 },
    devices: { total: 1, stale: 0 },
    sessions: { active: 2 },
    sync: { failures: 0 },
    ...over,
  });

  it('todos verdes: semáforo geral verde e 7 itens na ordem da tela', () => {
    const out = buildMonitor(facts(), NOW);
    expect(out.overall).toEqual({ status: 'verde', title: 'Tudo certo.', summary: 'Todos os itens estão bem.' });
    expect(out.items.map((i) => i.id)).toEqual(['servidor', 'disco', 'backup', 'erros', 'celulares', 'sessoes', 'sincronizacao']);
    expect(out.checked_at).toBe(NOW.toISOString());
  });

  it('um item amarelo puxa o geral e nomeia o item', () => {
    const out = buildMonitor(facts({ errors: { total: 2, serverErrors: 0 } }), NOW);
    expect(out.overall.status).toBe('amarelo');
    expect(out.overall.summary).toBe('Ver: Erros (24 h).');
  });

  it('vermelho ganha de amarelo no geral', () => {
    const out = buildMonitor(facts({ disk: { freeBytes: 100 * MB, totalBytes: 100 * GB, freePercent: 1 } }), NOW);
    expect(out.overall.status).toBe('vermelho');
    expect(out.overall.title).toBe('Algo urgente.');
  });
});

describe('getAdminMonitor com banco em memória', () => {
  let db;
  beforeEach(() => { db = openDb(':memory:'); });
  afterEach(() => db.close());

  const statfs = () => ({ bsize: 4096, blocks: 100 * GB / 4096, bavail: 50 * GB / 4096 });

  it('conta erros das últimas 24 h, falhas de sincronização e celulares parados', () => {
    const { device_id: deviceId } = registerDevice(db, { platform: 'android' });
    db.prepare("UPDATE devices SET created_at = ? WHERE id = ?").run(new Date(NOW.getTime() - 5 * 24 * HOUR).toISOString(), deviceId);
    const recent = new Date(NOW.getTime() - HOUR).toISOString();
    const old = new Date(NOW.getTime() - 3 * 24 * HOUR).toISOString();
    db.prepare('INSERT INTO error_log (at, code, status, detail) VALUES (?, ?, ?, ?)').run(recent, 'ERRO-500', 500, 'x');
    db.prepare('INSERT INTO error_log (at, code, status, detail) VALUES (?, ?, ?, ?)').run(recent, 'ERRO-422', 422, 'x');
    db.prepare('INSERT INTO error_log (at, code, status, detail) VALUES (?, ?, ?, ?)').run(old, 'ERRO-500', 500, 'x');
    for (let i = 0; i < 2; i += 1) {
      db.prepare("INSERT INTO sync_ops (op_uid, device_id, kind, result, response, received_at) VALUES (?, ?, 'x', 'rejected', '{}', ?)")
        .run(`00000000-0000-4000-8000-00000000000${i}`, deviceId, recent);
    }
    const out = getAdminMonitor(db, { statfs, now: NOW, uptimeSeconds: 60 });
    const byId = Object.fromEntries(out.items.map((i) => [i.id, i]));
    expect(byId.erros.status).toBe('vermelho');
    expect(byId.erros.summary).toBe('2 erros nas últimas 24 horas, 1 do servidor.');
    expect(byId.sincronizacao.summary).toBe('2 operações recusadas nas últimas 24 horas.');
    expect(byId.celulares.status).toBe('amarelo');
    expect(byId.servidor.summary).toMatch(/^No ar há 1 minuto/);
    expect(byId.backup.status).toBe('amarelo');
    expect(out.overall.status).toBe('vermelho');
  });
});
