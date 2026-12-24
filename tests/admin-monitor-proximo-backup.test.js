// Monitoramento: próximo backup (24/12/2026). O cálculo é o mesmo da tela de Saúde do sistema (nextRunAt);
// aqui se confere o horário, a virada do dia e o texto "não configurado" do card. Datas montadas no fuso local.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { openDb, setSetting } from '../server/db.js';
import { nextRunAt } from '../server/services/backup/backup.js';
import { buildMonitor } from '../server/services/admin-monitor.js';

const GB = 1024 ** 3;

describe('próximo backup (nextRunAt, o mesmo da tela de Saúde)', () => {
  let db;
  beforeEach(() => { db = openDb(':memory:'); });
  afterEach(() => db.close());

  it('sem horário gravado, usa 03:00 do dia seguinte quando já passou', () => {
    const now = new Date(2026, 11, 24, 10, 0);
    expect(nextRunAt(db, now)).toEqual(new Date(2026, 11, 25, 3, 0));
  });

  it('horário configurado ainda não chegou hoje: é hoje mesmo', () => {
    setSetting(db, 'backup_time', '21:30');
    expect(nextRunAt(db, new Date(2026, 11, 24, 10, 0))).toEqual(new Date(2026, 11, 24, 21, 30));
  });

  it('horário configurado já passou: vai para o dia seguinte', () => {
    setSetting(db, 'backup_time', '21:30');
    expect(nextRunAt(db, new Date(2026, 11, 24, 22, 0))).toEqual(new Date(2026, 11, 25, 21, 30));
  });

  it('no exato instante do horário, a próxima execução é a do dia seguinte', () => {
    setSetting(db, 'backup_time', '21:30');
    expect(nextRunAt(db, new Date(2026, 11, 24, 21, 30))).toEqual(new Date(2026, 11, 25, 21, 30));
  });

  it('horário inválido gravado cai no padrão 03:00', () => {
    setSetting(db, 'backup_time', '25:99');
    expect(nextRunAt(db, new Date(2026, 11, 24, 1, 0))).toEqual(new Date(2026, 11, 24, 3, 0));
  });
});

describe('card Backup: datas que vão para a tela', () => {
  const NOW = new Date('2026-12-23T12:00:00.000Z');
  const facts = (backup) => ({
    uptimeSeconds: 60,
    version: '1.0.0',
    installed: { at: NOW, from: 'inicio' },
    disk: { freeBytes: 20 * GB, totalBytes: 100 * GB, freePercent: 20 },
    diskLimitBytes: GB,
    backup,
    errors: { total: 0, serverErrors: 0, ignored: 0, codes: [] },
    devices: { total: 0, stale: 0 },
    connections: { personal: 0, alunos: 0, nutritionist: 0 },
    sessions: { active: 0 },
    sync: { failures: 0 },
  });
  const backupItem = (backup) => buildMonitor(facts(backup), NOW).items.find((item) => item.id === 'backup');

  it('com backup configurado, leva o último sucesso e o próximo horário', () => {
    const item = backupItem({
      destination_configured: true,
      last_run_at: '2026-12-23T06:00:00.000Z',
      last_ok: true,
      last_ok_at: '2026-12-23T06:10:00.000Z',
      next_run_at: '2026-12-24T06:00:00.000Z',
      alert: null,
    });
    expect(item.last_ok_at).toBe('2026-12-23T06:10:00.000Z');
    expect(item.next_run_at).toBe('2026-12-24T06:00:00.000Z');
  });

  it('sem backup configurado, o próximo fica nulo (a tela escreve "não configurado")', () => {
    const item = backupItem({
      destination_configured: false,
      last_run_at: null,
      last_ok: null,
      last_ok_at: null,
      next_run_at: '2026-12-24T06:00:00.000Z',
      alert: null,
    });
    expect(item.next_run_at).toBeNull();
    expect(item.last_ok_at).toBeNull();
  });
});
