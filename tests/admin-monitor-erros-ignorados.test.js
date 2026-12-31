// Monitoramento: erros ignorados (24/12/2026). Ignorar tira o código do semáforo e do aviso, mas ele continua
// na lista e no log de Erros. Erro grave nunca pode ser ignorado, nem depois de virar grave.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { openDb } from '../server/db.js';
import { AppError } from '../server/services/errors.js';
import {
  classifyErrors, countErrorCodes, errorCodeList, getAdminMonitor, ignoreErrorCode, restoreErrorCode,
} from '../server/services/admin-monitor.js';
import { isSevereCode } from '../shared/domain/monitor-status.js';
import { SCHEMA_VERSION } from '../server/migrations.js';

const GB = 1024 ** 3;
const HOUR = 3600 * 1000;
const NOW = new Date('2026-12-23T12:00:00.000Z');
const ALLAN = { id: 1, username: 'allan', role_code: 'superuser', ip: '127.0.0.1' };
const statfs = () => ({ bsize: 4096, blocks: 100 * GB / 4096, bavail: 50 * GB / 4096 });

const IGNORED_AT = { ignored_at: '2026-12-22T10:00:00.000Z', ignored_by: 'allan' };

describe('isSevereCode: o que é grave e nunca pode ser ignorado', () => {
  it('erro de servidor (status 500) é grave, mesmo com código comum', () => {
    expect(isSevereCode('AUTH-306', 500)).toBe(true);
    expect(isSevereCode('ERRO-422', 500)).toBe(true);
  });

  it('família 9xx do catálogo, ERRO-5xx e SYNC-101 são graves sem registro de status', () => {
    expect(isSevereCode('BKP-901', null)).toBe(true);
    expect(isSevereCode('AUTH-901', undefined)).toBe(true);
    expect(isSevereCode('ERRO-500', null)).toBe(true);
    expect(isSevereCode('SYNC-101', null)).toBe(true);
  });

  it('erro comum (403, 422, 401) não é grave', () => {
    expect(isSevereCode('AUTH-306', 403)).toBe(false);
    expect(isSevereCode('ERRO-422', 422)).toBe(false);
    expect(isSevereCode('AUTH-302', null)).toBe(false);
    expect(isSevereCode('SYNC-201', 400)).toBe(false);
  });
});

describe('lista de códigos e contagem do semáforo (funções puras)', () => {
  const ignored = new Map([['AUTH-306', IGNORED_AT], ['ERRO-500', IGNORED_AT]]);
  const rows = [
    { code: 'AUTH-306', total: 4, max_status: 403 },
    { code: 'ERRO-500', total: 1, max_status: 500 },
    { code: 'ERRO-422', total: 2, max_status: 422 },
  ];

  it('ignorado comum fica ignorado e ainda pode ser desfeito; grave nunca fica ignorado', () => {
    const list = errorCodeList(rows, ignored);
    const byCode = Object.fromEntries(list.map((entry) => [entry.code, entry]));
    expect(byCode['AUTH-306']).toMatchObject({ ignored: true, can_ignore: true, severe: false, ignored_at: IGNORED_AT.ignored_at });
    expect(byCode['ERRO-500']).toMatchObject({ ignored: false, can_ignore: false, severe: true });
    expect(byCode['ERRO-422']).toMatchObject({ ignored: false, can_ignore: true, severe: false });
  });

  it('a lista vai do código com mais ocorrências para o com menos', () => {
    expect(errorCodeList(rows, ignored).map((entry) => entry.code)).toEqual(['AUTH-306', 'ERRO-422', 'ERRO-500']);
  });

  it('código ignorado sem ocorrência nas últimas 24 h aparece com 0, para dar para voltar a avisar', () => {
    expect(errorCodeList([], new Map([['AUTH-306', IGNORED_AT]]))).toEqual([
      { code: 'AUTH-306', total: 0, severe: false, can_ignore: true, ignored: true, ignored_at: IGNORED_AT.ignored_at },
    ]);
  });

  it('código ignorado que depois deu 500 volta a vermelho e fica sem botão', () => {
    const list = errorCodeList([{ code: 'AUTH-306', total: 1, max_status: 500 }], new Map([['AUTH-306', IGNORED_AT]]));
    expect(list[0]).toMatchObject({ ignored: false, severe: true, can_ignore: false });
    expect(countErrorCodes(list)).toEqual({ total: 1, serverErrors: 1, ignored: 0 });
  });

  it('a contagem do semáforo deixa de fora os ignorados e conta o grave como do servidor', () => {
    const list = errorCodeList(rows, ignored);
    expect(countErrorCodes(list)).toEqual({ total: 3, serverErrors: 1, ignored: 4 });
  });

  it('só ignorados: o card fica verde e diz quantos foram ignorados', () => {
    const out = classifyErrors({ total: 0, serverErrors: 0, ignored: 3 });
    expect(out.status).toBe('verde');
    expect(out.summary).toBe('Nenhum erro que conte nas últimas 24 horas. 3 erros ignorados (continuam no log de Erros).');
    expect(out.action).toBeNull();
  });

  it('erros não ignorados continuam amarelos e, com grave, vermelhos', () => {
    expect(classifyErrors({ total: 2, serverErrors: 0, ignored: 9 }).status).toBe('amarelo');
    expect(classifyErrors({ total: 2, serverErrors: 1, ignored: 0 }).status).toBe('vermelho');
  });
});

describe('ignorar e voltar a avisar (banco em memória)', () => {
  let db;
  beforeEach(() => { db = openDb(':memory:'); });
  afterEach(() => db.close());

  const logError = (code, status, hoursAgo = 1) => {
    db.prepare('INSERT INTO error_log (at, code, status, detail) VALUES (?, ?, ?, ?)')
      .run(new Date(NOW.getTime() - hoursAgo * HOUR).toISOString(), code, status, 'x');
  };
  const monitor = () => getAdminMonitor(db, { statfs, now: NOW, uptimeSeconds: 60, appRoot: 'C:\\Projetos\\rosa' });
  const auditCount = (action) => db.prepare('SELECT COUNT(*) AS n FROM audit_log WHERE action = ?').get(action).n;

  it('a migração grava a versão 2 do esquema e cria a tabela de códigos ignorados', () => {
    expect(SCHEMA_VERSION).toBeGreaterThanOrEqual(2);
    expect(db.prepare('PRAGMA user_version').get().user_version).toBe(SCHEMA_VERSION);
    expect(db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'monitor_ignored_codes'").get()).toBeTruthy();
  });

  it('ignorar tira o erro do semáforo, mas ele segue no log de Erros', () => {
    for (let i = 0; i < 3; i += 1) logError('AUTH-306', 403, i + 1);
    expect(monitor().items.find((item) => item.id === 'erros').status).toBe('amarelo');

    expect(ignoreErrorCode(db, ALLAN, { code: 'AUTH-306' }, NOW)).toEqual({ code: 'AUTH-306', ignored: true });

    const erros = monitor().items.find((item) => item.id === 'erros');
    expect(erros.status).toBe('verde');
    expect(erros.summary).toBe('Nenhum erro que conte nas últimas 24 horas. 3 erros ignorados (continuam no log de Erros).');
    expect(erros.codes).toEqual([expect.objectContaining({ code: 'AUTH-306', total: 3, ignored: true })]);
    expect(erros.ignored_total).toBe(3);
    expect(db.prepare('SELECT COUNT(*) AS n FROM error_log').get().n).toBe(3);
    // O geral pode ter outros itens em atenção (aqui, o backup ainda não configurado); Erros não entra na lista.
    expect(monitor().overall.summary).not.toContain('Erros (24 h)');
  });

  it('ignorar grava quem fez na tabela e na auditoria, uma vez só', () => {
    ignoreErrorCode(db, ALLAN, { code: 'AUTH-306' }, NOW);
    ignoreErrorCode(db, ALLAN, { code: 'AUTH-306' }, NOW);
    expect(db.prepare('SELECT ignored_by FROM monitor_ignored_codes WHERE code = ?').get('AUTH-306').ignored_by).toBe('allan');
    expect(auditCount('erro_ignorado')).toBe(1);
  });

  it('erro de servidor (500) não pode ser ignorado: 400, e nada é gravado', () => {
    logError('ERRO-500', 500);
    let caught = null;
    try { ignoreErrorCode(db, ALLAN, { code: 'ERRO-500' }, NOW); } catch (err) { caught = err; }
    expect(caught).toBeInstanceOf(AppError);
    expect(caught.status).toBe(400);
    expect(caught.code).toBe('SEVERE_ERROR');
    expect(db.prepare('SELECT COUNT(*) AS n FROM monitor_ignored_codes').get().n).toBe(0);
  });

  it('um 500 de mais de 24 horas não impede ignorar: a janela é a mesma da lista do card', () => {
    logError('AUTH-306', 500, 30);
    expect(ignoreErrorCode(db, ALLAN, { code: 'AUTH-306' }, NOW)).toEqual({ code: 'AUTH-306', ignored: true });
  });

  it('código de negócio (CAPACITY) pode ser ignorado; AUTH-30 e texto livre não', () => {
    logError('CAPACITY', 422, 1);
    expect(ignoreErrorCode(db, ALLAN, { code: 'CAPACITY' }, NOW)).toEqual({ code: 'CAPACITY', ignored: true });
    expect(() => ignoreErrorCode(db, ALLAN, { code: 'AUTH-30' }, NOW)).toThrow(AppError);
    expect(() => ignoreErrorCode(db, ALLAN, { code: 'texto livre' }, NOW)).toThrow(AppError);
  });

  it('código da família 9xx do catálogo também é recusado, mesmo sem registro', () => {
    expect(() => ignoreErrorCode(db, ALLAN, { code: 'BKP-901' }, NOW)).toThrow(AppError);
  });

  it('código fora do formato (AREA-999 ou texto livre) é recusado com 400', () => {
    for (const code of ['', 'lixo', 'AUTH-30', undefined]) {
      expect(() => ignoreErrorCode(db, ALLAN, { code }, NOW)).toThrow(AppError);
    }
  });

  it('um código ignorado que depois dá erro de servidor volta a vermelho no semáforo', () => {
    logError('AUTH-306', 403, 2);
    ignoreErrorCode(db, ALLAN, { code: 'AUTH-306' }, NOW);
    logError('AUTH-306', 500, 0.5);
    const erros = monitor().items.find((item) => item.id === 'erros');
    expect(erros.status).toBe('vermelho');
    expect(erros.codes).toEqual([expect.objectContaining({ code: 'AUTH-306', ignored: false, can_ignore: false, severe: true })]);
  });

  it('voltar a avisar tira o código da lista de ignorados e volta a contar, com auditoria', () => {
    logError('AUTH-306', 403, 1);
    ignoreErrorCode(db, ALLAN, { code: 'AUTH-306' }, NOW);
    expect(restoreErrorCode(db, ALLAN, 'AUTH-306')).toEqual({ code: 'AUTH-306', ignored: false });
    restoreErrorCode(db, ALLAN, 'AUTH-306');
    expect(monitor().items.find((item) => item.id === 'erros').status).toBe('amarelo');
    expect(auditCount('erro_volta_a_avisar')).toBe(1);
  });
});
