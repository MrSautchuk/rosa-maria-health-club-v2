// Medidor de disco (statfs injetado), limiar de 1 GB (CA-16.2, DISK-301), alerta só na saúde do painel
// (sem aviso na central da Rosa) e campos de GET /system/status e /admin/health. Sem disco real: o statfs é falso.
import { describe, it, expect, beforeEach } from 'vitest';
import { openDb } from '../server/db.js';
import { measureDisk, isDiskLow, diskAlertTexts, checkDiskAlert, DISK_LOW_BYTES } from '../server/services/disk.js';
import { health } from '../server/services/admin-health.js';
import { systemStatus } from '../server/services/system.js';
import { listNotifications } from '../server/services/notifications.js';

const GB = 1024 ** 3;
const MB = 1024 ** 2;

// statfs falso: bavail e blocks em blocos de bsize bytes (como o Node devolve).
const fakeStatfs = (freeBytes, totalBytes, bsize = 4096) => () => ({
  bsize,
  blocks: totalBytes / bsize,
  bavail: freeBytes / bsize,
});

let db;
beforeEach(() => {
  db = openDb(':memory:');
});

describe('medidor de disco (measureDisk)', () => {
  it('multiplica blocos disponíveis pelo tamanho do bloco e calcula o percentual livre', () => {
    const disk = measureDisk('/qualquer', fakeStatfs(25 * GB, 100 * GB));
    expect(disk.free_bytes).toBe(25 * GB);
    expect(disk.total_bytes).toBe(100 * GB);
    expect(disk.free_percent).toBe(25);
  });

  it('usa bavail (espaço do usuário), não bfree', () => {
    const statfs = () => ({ bsize: 4096, blocks: 1000, bfree: 900, bavail: 100 });
    expect(measureDisk('/x', statfs).free_bytes).toBe(100 * 4096);
  });

  it('arredonda o percentual e não divide por zero quando o total é zero', () => {
    expect(measureDisk('/x', fakeStatfs(1, 3)).free_percent).toBe(33);
    expect(measureDisk('/x', () => ({ bsize: 4096, blocks: 0, bavail: 0 })).free_percent).toBe(0);
  });

  it('aceita o statfs como BigInt (o Node devolve assim com a opção bigint)', () => {
    const statfs = () => ({ bsize: 4096n, blocks: 2560n, bavail: 640n });
    const disk = measureDisk('/x', statfs);
    expect(disk.free_bytes).toBe(640 * 4096);
    expect(disk.free_percent).toBe(25);
  });
});

describe('limiar de 1 GB (isDiskLow)', () => {
  it('o limiar é exatamente 1 GB', () => {
    expect(DISK_LOW_BYTES).toBe(GB);
  });

  it('abaixo de 1 GB é baixo; a partir de 1 GB não é', () => {
    expect(isDiskLow(GB - 1)).toBe(true);
    expect(isDiskLow(GB)).toBe(false);
    expect(isDiskLow(GB + 1)).toBe(false);
    expect(isDiskLow(0)).toBe(true);
  });

  it('não usa alerta de 10% do total: 10% de um disco grande ainda é acima de 1 GB', () => {
    // 10% de 500 GB = 50 GB livres: não é baixo mesmo assim.
    expect(isDiskLow(50 * GB)).toBe(false);
  });
});

describe('texto do alerta', () => {
  it('mostra os MB restantes arredondados para baixo, em português simples', () => {
    expect(diskAlertTexts(850 * MB + 900 * 1024).title).toBe('Pouco espaço no computador.');
    expect(diskAlertTexts(850 * MB + 900 * 1024).body).toBe('Restam 850 MB. Avise o Allan para liberar espaço.');
  });
});

describe('alerta do disco (checkDiskAlert)', () => {
  it('abaixo de 1 GB devolve o alerta DISK-301 com o texto da tela de saúde', () => {
    expect(checkDiskAlert({ free_bytes: 500 * MB })).toEqual([{
      code: 'DISK-301',
      title: 'Pouco espaço no computador.',
      body: 'Restam 500 MB. Avise o Allan para liberar espaço.',
    }]);
  });

  it('não cria aviso na central da Rosa, nem abaixo do limite', () => {
    health(db, { statfs: fakeStatfs(500 * MB, 100 * GB) });
    checkDiskAlert({ free_bytes: 400 * MB });
    expect(listNotifications(db, 'open').items.filter((n) => n.kind === 'disk_low')).toHaveLength(0);
  });

  it('acima de 1 GB não devolve alerta', () => {
    expect(checkDiskAlert({ free_bytes: 2 * GB })).toEqual([]);
  });
});

describe('saúde do painel (health)', () => {
  it('devolve livre, total, percentual, status do backup e alerta quando o disco está baixo', () => {
    const info = health(db, { statfs: fakeStatfs(512 * MB, 100 * GB) });
    expect(info.disk_free_bytes).toBe(512 * MB);
    expect(info.disk_total_bytes).toBe(100 * GB);
    expect(info.disk_free_percent).toBe(1);
    expect(info.backup_status).toBe('ainda não configurado');
    expect(info.alerts.map((a) => a.code)).toEqual(['DISK-301']);
    expect(info.last_backup).toBeNull();
    expect(info.last_sync).toBeNull();
  });

  it('sem alerta quando há mais de 1 GB livre', () => {
    const info = health(db, { statfs: fakeStatfs(30 * GB, 100 * GB) });
    expect(info.alerts).toEqual([]);
    expect(info.disk_free_percent).toBe(30);
  });

  it('sem hospedagem e chave do backup: painel mostra "ainda não configurado" e não cria aviso', () => {
    const info = health(db, { statfs: fakeStatfs(30 * GB, 100 * GB) });
    expect(info.backup).toMatchObject({ destination_configured: false, last_run_at: null, alert: null });
    expect(info.backup_status).toBe('ainda não configurado');
    expect(listNotifications(db, 'open').items).toHaveLength(0);
  });
});

describe('GET /system/status (systemStatus)', () => {
  it('traz os campos do contrato SystemStatus, com disco baixo e aparelhos', () => {
    const status = systemStatus(db, { statfs: fakeStatfs(200 * MB, 50 * GB) });
    expect(status).toMatchObject({
      disk_free_bytes: 200 * MB,
      disk_total_bytes: 50 * GB,
      disk_low: true,
      devices: [],
    });
    expect(typeof status.version).toBe('string');
    expect(typeof status.schema_version).toBe('number');
    expect(status.alerts.map((a) => a.code)).toEqual(['DISK-301']);
  });

  it('disco com folga: disk_low falso e sem alerta', () => {
    const status = systemStatus(db, { statfs: fakeStatfs(10 * GB, 50 * GB) });
    expect(status.disk_low).toBe(false);
    expect(status.alerts).toEqual([]);
  });
});

describe('GET /system/status é só do superuser', () => {
  it('tabela de papéis: somente superuser', async () => {
    const { rolesForRoute } = await import('../shared/domain/permissions.js');
    expect(rolesForRoute('GET', '/system/status')).toEqual(['superuser']);
  });
});
